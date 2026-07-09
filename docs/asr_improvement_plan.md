# ASR Improvement Plan — Concatenation, Accuracy, Tone Coverage

Generated 2026-04-27. Author: review of `asr/`, `api/services/asr_service.py`, `api/ml/providers/wav2vec2.py`, and the in-prod metrics in `model_versions`.

This file is the action plan for fixing the symptoms reported by the user:
*"concatenation issues, wrong prediction, low accuracy"* and the request to *"use real Nepali tones with transcripts"*.

It is **not** an in-process fix — retraining a 300 M-parameter Wav2Vec2-XLSR model needs hours-to-days on a GPU and a curated dataset. This file is the recipe; the work itself runs offline and ships back through the existing model registry hot-swap.

---

## 1. Diagnose what "concatenation issues" actually look like

Before touching the model, capture **20–50 clips** that reproduce the issue and the expected reference text. Drop them into `datasets/regression/`. For each clip log:

| Audio | Reference text | Model output | Issue type |
|-------|----------------|--------------|------------|
| `news_clip_001.wav` | … | … | merged words |
| `phone_call_004.wav` | … | … | dropped syllables |

Categorise into:
- **Word concatenation** — model joins adjacent words ("रामले गर्यो" → "रामलेगर्यो"). Usually a tokenizer/CTC blank-collapsing artefact.
- **Substitution** — wrong phoneme group, esp. retroflex vs. dental (त/ट, द/ड), nasal vs. plosive.
- **Truncation** — last 0.5–1s of audio cut. Often a VAD or framing bug, not a model bug.

This step alone usually surfaces a fix that does not require retraining (post-processor change, decoder beam-width, language-model rescoring).

## 2. Quick wins before retraining

These can ship in days, not weeks:

### 2a. Tighten the language-model decoder
The repo already mentions a "corpus-built LM (49K words) and linguistic post-processor" (commit `dd91471`). Tunable knobs in CTC + KenLM pipelines:
- `alpha` (LM weight) — lower if model overconfident on rare words; raise if produces non-Nepali tokens.
- `beta` (word-insertion bonus) — **lower this if you see concatenation** (model preferring fewer, longer words).
- `beam_width` — 100–512 typical. Concatenation often resolves at beam ≥ 256.

Search for these in `asr/scripts/` and try a sweep (`alpha ∈ {0.4, 0.6, 0.8}`, `beta ∈ {0.5, 1.0, 1.5}`, `beam ∈ {128, 256}`) against the regression set — pick the WER-minimising trio.

### 2b. Run a forced-aligner on the regression set
If concatenation is real (not just LM rescoring), forced alignment (Montreal Forced Aligner or `torchaudio.functional.forced_align`) on the audio + reference exposes whether the *acoustic* model is actually emitting blanks between the words. If it isn't, that's a training-data problem and needs §3.

### 2c. Audio frontend
- Ensure all inference is sample-rate-normalised to **16 000 Hz mono PCM 16-bit** before tokenising. The Celery worker at `api/celery_worker.py` decodes via FFmpeg; verify the output rate.
- Add **VAD trim** with `silero-vad` or `webrtcvad` only on the *training* side (not on inference, which can clip endings).

## 3. Real-Nepali-tone dataset expansion

The training corpus that produced the current model is `utt_spk_text.tsv` + `filtered.tsv` (Common Voice + OpenSLR-style). Augment it with:

| Source | Why it helps | License |
|--------|-------------|---------|
| **OpenSLR-43 Large Nepali ASR Corpus** | 157 k utterances, 503 speakers, conversational tone | CC-BY-SA 4.0 |
| **OpenSLR-54 IIIT-H Indic** | Dialectal coverage incl. Nepali | CC-BY 4.0 |
| **Mozilla Common Voice nepali (latest)** | Read speech, broad demographics | CC-0 |
| **Madan Puraskar Pustakalaya audio archive** | Literary/classical pronunciation | request access |
| **In-house field recordings** | Phone-call quality, code-mixed Nepali-English | self-license |

**Real Nepali tones** specifically requires recordings *with prosody*: news anchors (slow, formal), call-centre conversations (fast, colloquial), folk poetry (lyrical). A 50/30/20 split across formal/conversational/spontaneous gives the best generalisation.

### Build the manifest

```bash
# Append new corpus to the existing manifest
cat new_clips.tsv >> datasets/manifests/train.tsv

# Validate every row with sample-rate + duration checks
python scripts/validate_manifest.py datasets/manifests/train.tsv \
    --min-sec 0.5 --max-sec 18 --required-rate 16000
```

## 4. Targeted fine-tuning

Use the existing `api/ml/training_manager.py` pipeline, but:

- **Freeze the feature extractor** (`model.freeze_feature_encoder()`) for the first 2 epochs. The encoder is the most data-hungry component; freezing it reduces forgetting on a small augmentation corpus.
- **Lower learning rate**: `5e-5` for fine-tune, not the `2e-4` used for the original training.
- **Mixed precision** (`fp16`/`bf16`): cuts VRAM footprint ~40%.
- **Specaugment**: `freq_mask=2, time_mask=2, time_mask_param=80` — well-known to help Nepali ASR robustness.

Suggested run on a single A100 (40 GB):

```bash
python -m asr.scripts.finetune \
    --base-model asr/model/wav2vec2-xlsr-nepali/final \
    --manifest datasets/manifests/train.tsv \
    --eval-manifest datasets/manifests/dev.tsv \
    --epochs 5 \
    --batch-size 16 \
    --grad-accum 4 \
    --lr 5e-5 \
    --warmup-ratio 0.1 \
    --freeze-feature-encoder \
    --specaugment \
    --output-dir asr/model/wav2vec2-xlsr-nepali/v2-tonal
```

Expect 8–14 hours/epoch on this corpus size.

## 5. Promotion path (already supported by the platform)

1. After fine-tune, register the new artefact:
   ```bash
   curl -X POST $API/api/v1/admin/models/register \
     -H "Authorization: Bearer $TOKEN" \
     -d '{"model_type":"asr","version_tag":"v2.0.0-tonal","file_path":"asr/model/wav2vec2-xlsr-nepali/v2-tonal","provider":"default"}'
   ```
2. Send 5 % live traffic to it as a shadow:
   ```bash
   curl -X POST $API/api/v1/admin/models/$ID/shadow -d '{"percentage":5}'
   ```
3. Watch `model_metrics` for 48 hours. If shadow latency and WER look good, activate:
   ```bash
   curl -X POST $API/api/v1/admin/models/$ID/activate
   ```
4. If the new model regresses for any cohort, `POST /admin/models/rollback`.

## 6. Acceptance criteria for "improved"

Define these *before* training starts so success is unambiguous:

- WER ≤ **0.15** on the regression set (current production reports `0.0987` per `model_versions.metrics_json`, but the regression set should be harder than the dev set).
- Word-concatenation rate (custom metric: % of reference word-boundaries the model preserves) ≥ **0.95**.
- p99 inference latency for ≤ 10 s audio: ≤ **2× current production** on the same VM.
- No regression > 0.02 WER on the existing dev set.

## 7. What this repo cannot do alone

- Train on a CPU-only VM. The 8 vCPU / 31 GB box runs inference fine but a single epoch on the augmented corpus would be measured in days. Use Azure ML / Lambda Labs / paperspace for the GPU run, then sync the artefact back via the model registry.
- Collect copyrighted broadcast audio at scale. Plan around licensed sources or your own field recordings.

## 8. Owners & rough schedule

| Step | Owner | Wall time |
|------|-------|-----------|
| §1 — diagnose | ASR engineer | 1 day |
| §2 — decoder sweep | ASR engineer | 1 day |
| §3 — dataset expansion | data team + ASR | 1–2 weeks (depends on field collection) |
| §4 — fine-tune | ASR engineer + GPU | 3–5 days wall, 2 days compute |
| §5–6 — shadow & promote | platform owner | 2 days observation |

Total realistic timeline to a measurable accuracy bump: **3–4 weeks**, mostly bottlenecked on §3.
