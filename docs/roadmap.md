# Nepali Speech Prototype – Detailed Road‑map

> **Audience**: AI/ML & core project team
>
> **Goal**: Ship an end‑to‑end *prototype* that proves we can build high‑quality Nepali ASR (speech‑to‑text) **and** TTS (text‑to‑speech) models, served through a small REST backend and a single‑page web demo.

---

## 0 ▪ Project snapshot

|                      |                                                                                                                        |
| -------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| **Code name**        | *गूँज* (“Gũnj” – echo) -- name is not decide yet we will update this soon                                                                                                |
| **Prototype window** | **10 weeks** (start = Week 0 → demo = Week 10) -- maximum timeframe we may continue whole length                                                                       |
| **Success metric**   | • ≥ 85 % WER↓ for held‑out Nepali test set<br>• MOS ≥ 3.8 for TTS<br>• Interactive demo deploys on ArcLogi demo server |
| **Tech stack**       | PyTorch / Torchaudio,  🤗 Transformers                                                                                 |
|                      | Coqui TTS / VITS‑fast<br>FastAPI + Pydantic (v1), PostgreSQL (meta), Docker Compose                                    |
|                      | Vite + ReactTS (Tiny front‑end)                                                                                        |

---

## 1 ▪ High level phases & timeline (Gantt view)

```text
Week ►     0 1 2 3 4 5 6 7 8 9 10
──────────┬────────────────────────
PH‑0 Kick ├─●──────────────────────
PH‑1 Data ├─■■■■■■───────────────
PH‑2 ASR  ├────■■■■■─────────────
PH‑3 TTS  ├───────■■■■-----------
PH‑4 API  ├──────────■■■---------
PH‑5 FE   ├────────────■ ■■------
PH‑6 QA   ├───────────────■■■----
PH‑7 Demo ├─────────────────●────
```

*(● = milestone ■ = active sprint)*

---

## 2 ▪ Detailed task breakdown

### Phase 0 – Kick‑off (Week 0)

1. **Repo bootstrap**

   * Create GitHub org *guj‑proto* with mono‑repo layout: `/asr`, `/tts`, `/api`, `/web`, `/docs`.
   * Enable pre‑commit hooks (black, isort, flake8, mypy).
2. **Environment**

   * Provide M1 / CUDA PC with ≥ 24 GB VRAM or AWS g4dn.xlarge credits.
   * Share ArcLogi S3 bucket for dataset caching.
3. **Reading list** (see docs/reading‑list.md): wav2vec 2.0, XLS‑R, VITS, forced alignment.

### Phase 1 – Data pipeline (Weeks 1‑3)

| # | Task                                                                                                                      | Owner  | Output                                 |
| - | ------------------------------------------------------------------------------------------------------------------------- | ------ | -------------------------------------- |
| 1 | Collect open Nepali corpora: **Mozilla Common Voice v18**, **OpenSLR‑53 Nepali ASR**, **Nepali Vaani**, Radio Nepal clips | Developer | `raw/` mirrors + md5 sums              |
| 2 | Write ETL Python notebook: normalize Unicode (NFC), remove English tokens, trim silence                                   | Developer | `clean/manifest.csv` (path, text, dur) |
| 3 | Automatic forced alignment → word‑level timings (Gentle)                                                                  | Lead   | `align/` JSON                          |
| 4 | Augmentation script (speed ±10 %, volume ±6 dB, room impulse response)                                                    | Developer | `aug/manifest.csv`                     |
| 5 | Train/val/test splits (80/10/10, speaker‑disjoint)                                                                        | Developer | `splits/*.csv`                         |

> **Milestone M1 (End Week 3)** – Publish cleaned dataset & report (minutes of audio, # speakers, duration histogram).

### Phase 2 – ASR prototype (Weeks 3‑6)

1. **Model choice**: fine‑tune `facebook/wav2vec2‑large‑xsl‑r‑300m` (multilingual) on Nepali splits.
2. Training script (`train_asr.py`) – HuggingFace Trainer; early stopping on val WER.
3. Hyper‑parameter grid (batch 16, lr 3e‑5…1e‑4, 3 seeds).
   *Developer prepares YAML configs.*
4. Evaluation notebook – compute WER, CER, confusion matrix (Indic Unicode mis‑substitutions).
5. Save best checkpoint → `asr/model.ckpt` (PyTorch & ONNX export).

> **Milestone M2 (End Week 6)** – WER ≤ 0.15 on test set.

### Phase 3 – TTS prototype (Weeks 4‑7)

1. **Model choice**: fine‑tune *VITS* via **Coqui TTS** (`TTS/vits‑np‑female‑nep` seed).
2. Curate **2 h** single‑speaker subset (Common Voice female) + 1 h male; record (optional) 30 min custom prompts.
3. Normalize text (IPA + Devanagari mapping).
   Provide custom grapheme‑to‑phoneme (G2P) lexicon YAML.
4. Training configs: 44 kHz, 16‑bit, 220 k steps.
5. Inference wrapper (`synthesize.py`) returns WAV in < 2 s for ≤ 15 words.
6. MOS evaluation – internal survey (10 listeners, five‑scale).

> **Milestone M3 (End Week 7)** – MOS ≥ 3.8 & latency < 2 s.

### Phase 4 – Backend API (Weeks 6‑8)

1. **FastAPI service** (`/api`):

   * `POST /asr` – accepts WAV/FLAC, returns JSON { text, confidence }.
   * `POST /tts` – accepts text, returns signed URL to WAV (async queue).
2. **Workers**: Celery w/ Redis broker for TTS job; ASR runs sync.
3. **Dockerfile** & docker‑compose (GPU + CPU variants).

   * Provide health‑check endpoint (`/ping`).
4. **Unit tests** (pytest + httpx) – 80 % cov.

### Phase 5 – Front‑end SPA (Weeks 7‑9)

1. **Design**: minimal, centered card with two tabs *(Speak → Text)* & *(Text → Voice)*.
2. **Tech**: Vite + React 18 + TypeScript + Tailwind CSS.
3. **Features**:

   * Record microphone (MediaRecorder) → call `/asr`.
   * Text input, style selector (male/female) → fetch `/tts` & play audio.
   * History panel (local‑storage) list of last 10 conversions.
4. **Accessibility**: keyboard nav, screen‑reader labels.

### Phase 6 – QA & Deployment (Weeks 8‑9)

1. **Load test** k6 script – 10 rps, 30 s burst; monitor memory & GPU.
2. **Security**: CORS policy, rate‑limit (slowapi), logging,  TLS via Caddy.
3. Deploy staging on **Azure Container Apps**; push docker image via GitHub Actions.

### Phase 7 – Demo & Handover (Week 10)

1. Record 90‑second demo video (OBS).
2. Write blog‑post walkthrough (Medium) & README badges (build ✔, demo ▶).
3. Internal handover meeting – discuss next‑phase roadmap (multi‑speaker, punctuation model, SSML).

---

## 3 ▪ Directory structure after prototype

```
├── asr/            # wav2vec2 fine‑tuning code
│   ├── configs/
│   └── model.ckpt
├── tts/            # VITS fine‑tuning
│   ├── speaker‑id‑0/
│   └── speaker‑id‑1/
├── api/            # FastAPI service
├── web/            # React SPA
├── data/           # <git‑ignored> dataset cache
├── docs/           # project documentation (this file, etc.)
└── scripts/        # helper bash & notebooks
```

---

## 4 ▪ Guidance

1. **Daily stand‑up** in Teams (#guj‑dev) – blockers, yesterday, today.
2. **Weekly demo** each Friday 15:00 NPT – show notebook or running endpoint.
3. Use GitHub issues – 1 issue = 1 task; link PR with `Closes #NN`.
4. Commit early, push often; enable GitHub Actions CI before first merge.
5. Document everything in `/docs` – every new script needs a markdown note.
6. Ask questions in ≤ 24 h; pair‑programming sessions available Wed/Fri.

---

## 5 ▪ Risks & mitigation

| Risk                               | Impact        | Mitigation                                                          |
| ---------------------------------- | ------------- | ------------------------------------------------------------------- |
| Limited Nepali speech data variety | Medium ↗ WER  | Data augmentation, crowd‑source 2 h extra recordings                |
| GPU quota shortage                 | High ⚠ delays | Prioritize ASR training first; switch to CPU‑friendly distil models |
| TTS voice quality                  | Medium        | Collect high‑quality single‑speaker corpus; tune noise schedules    |
| Front‑end audio permissions        | Low           | Provide clear HTTPS origin & SSL                                    |

---

## 6 ▪ Next steps after prototype

* Multi‑dialect fine‑tuning (Terai, Mountain, Kathmandu).
* Punctuation & capitalization post‑processor for ASR output.
* Expressive TTS with prosody control (emotion tokens).
* Mobile‑first PWA and offline WASM inference.
* Publish models on 🤗 Hub (`arclogi/nepali‑wav2vec2`, `arclogi/nepali‑vits`).

---

> **Let’s start!**
> ‑ Create issues **#1‑#10** for Phase 1 tasks
> ‑ Developer to fork repo & push PR by *Friday EOD Week 1*.
