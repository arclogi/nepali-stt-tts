# ✦ 🌍 Multilingual TTS & Voice Cloning with VoxCPM2

VoxCPM2 is the **second TTS engine** in the Gunj platform, added **alongside** our Nepali VITS model
(`arclogi-vits-v1`). It brings two capabilities VITS cannot: **30-language multilingual synthesis** and
**zero-shot voice cloning / voice design**. Nepali stays on VITS; everything else and all cloning goes to
VoxCPM2. It is integrated as an **isolated sidecar service** so it never destabilises the existing
ASR/TTS stack.

> **Status:** integration complete on branch `NST-124-voxcpm2-tts`. The full workflow is verified
> end-to-end — engine routing, the four modes, the workspace UI, and graceful fallback all work, and the
> Nepali VITS path is unchanged. VITS remains the single active TTS engine; VoxCPM2 is opt-in per request
> (`engine: "voxcpm"`). Remaining: **production hardware** — the 2B model needs a GPU host (see *Server
> Requirements*) to run and validate its output quality; the current CPU VM serves ASR + Nepali VITS only.

---

## 🧠 What is VoxCPM2?

VoxCPM2 (OpenBMB) is a **tokenizer-free, end-to-end diffusion-autoregressive** Text-to-Speech model. Instead
of predicting discrete audio tokens, it directly generates **continuous speech representations**, which gives
it unusually natural prosody and the ability to clone a voice from a few seconds of reference audio.

| Property | Value |
|---|---|
| Parameters | ~2 billion |
| Architecture | Tokenizer-free diffusion-AR (continuous speech generation) |
| Languages | **30** (auto-detected from the text — no language tag needed) |
| Audio quality | **48 kHz** studio-grade |
| Training data | 2M+ hours of multilingual speech |
| License | **Apache-2.0** (free for commercial use) |
| Real-time factor | ~0.30 on an RTX 4090 (faster than real time) |

---

## 🎯 Key Features

- **Multilingual synthesis (30 languages)** — English, Mandarin, Cantonese, Spanish, French, German, Italian,
  Portuguese, Russian, Japanese, Korean, Arabic, Hindi, Turkish, Vietnamese, Thai, and more. Language is
  **auto-detected**; the workspace language picker is only a hint to the user.
- **Zero-shot voice cloning** — clone any voice from a short reference clip:
  - **Voice Clone (controllable):** reference audio + optional style guidance (e.g. *"slightly faster, cheerful tone"*).
  - **Ultimate Clone (max fidelity):** reference audio **+ its transcript** for the most faithful timbre.
- **Voice design from text** — describe a voice in words (*"a young woman, gentle and warm"*) and the model
  designs it — no reference audio required.
- **Fine generation controls** — classifier-free guidance (`cfg_value`), diffusion steps
  (`inference_timesteps`), optional ZipEnhancer denoiser, and per-sentence normalization.
- **48 kHz output** — double the sample rate of VITS (22.05 kHz), noticeably crisper.

---

## 🛠️ Technical Stack

| Layer | VoxCPM2 |
|---|---|
| Model | OpenBMB VoxCPM2 (`openbmb/VoxCPM2`, 2B) |
| Inference lib | `voxcpm` (≥2.0) on **PyTorch ≥ 2.5** |
| Audio I/O | `soundfile`, `numpy` (modern) |
| Sidecar API | FastAPI + Uvicorn (`voxcpm_service/`) |
| Transport | HTTP — main app talks to the sidecar via `httpx` |
| Main-app provider | `api/ml/providers/voxcpm.py` (`VoxCPMProvider`, **no heavy deps**) |
| Orchestration | Celery + Redis (unchanged task/poll path) |

### Why a *sidecar*, not an in-process provider

VoxCPM2 needs **`torch ≥ 2.5` + modern NumPy**, which **directly conflict** with the main app's hard
`numpy==1.23.5` pin and Coqui `TTS`. Installing it into the main environment would break **both** Nepali VITS
and the Wav2Vec2 ASR pipeline. So VoxCPM2 runs in its **own process / venv / container**
(`voxcpm_service/`, Python 3.10–3.12), and the main app reaches it over HTTP. **The two Python
environments never mix** — VoxCPM can never take down the existing engines.

---

## ⚔️ VoxCPM2 vs. our VITS model

VITS and VoxCPM2 are **complementary, not competitors.** VITS stays the best tool for Nepali; VoxCPM2 covers
everything VITS structurally cannot.

| Capability | VITS (`arclogi-vits-v1`) | **VoxCPM2** |
|---|---|---|
| Nepali quality | ★★★★★ (purpose-trained) | Not supported (Nepali not in its 30 languages) |
| Languages | Nepali only | **30 languages** |
| Voices | 4 fixed trained speakers | **Unlimited — clone or design any voice** |
| Voice cloning | ❌ | ✅ zero-shot from a short clip |
| Voice design from text | ❌ | ✅ |
| Output sample rate | 22.05 kHz | **48 kHz** |
| Model size | ~86M params | ~2B params |
| Hardware | CPU is fine | **GPU required** for usable speed |
| Per-request cost | Very low | Higher (GPU-class) |

**Strengths VoxCPM2 adds to the platform:**

1. **Reach** — one engine unlocks 30 languages instead of one, opening non-Nepali markets.
2. **Personalisation** — voice cloning lets customers bring *their own* voice (brand voice, narrators,
   accessibility) — a feature competitors charge a premium for.
3. **Flexibility** — voice design means new voices without any training/data pipeline.
4. **Fidelity** — 48 kHz + continuous-representation prosody sounds more human than token-based TTS.
5. **Commercial freedom** — Apache-2.0 weights: self-hostable, no per-character licensing.

> **Why keep VITS?** Nepali is **not** in VoxCPM2's language set, and VITS is smaller, CPU-friendly, and
> already tuned per-voice for Nepali prosody. Replacing it would be a downgrade for our core market. The
> dual-engine design keeps Nepali fast and cheap while adding global reach on demand.

---

## 🤔 Why we chose VoxCPM2

- **Exact fit for the gap:** the ask was "voice cloning + 20+ languages" — VoxCPM2 delivers cloning **and**
  30 languages in a single model.
- **Open & commercial-friendly:** Apache-2.0 weights, fully self-hostable (no vendor lock-in, no per-use fees).
- **State-of-the-art quality:** tokenizer-free diffusion-AR is among the most natural open TTS approaches,
  at 48 kHz.
- **Isolation-friendly:** a clean Python API made it straightforward to wrap as a sidecar with **zero risk**
  to the working Nepali/ASR stack.
- **Right architecture for us:** the registry's provider pattern let it slot in as a parallel engine without
  touching the active VITS slot.

### 📈 Market advantages it brings

- **New revenue surface:** multilingual TTS + custom voice cloning are premium, billable features.
- **Differentiation:** few Nepali-market platforms offer self-hosted voice cloning across 30 languages.
- **Stickiness:** a customer's cloned brand voice is a switching cost that retains them.
- **Cost control:** self-hosted on our own GPU vs. paying per-character to ElevenLabs/Azure/Google.

---

## 🖥️ Server Requirements

VoxCPM2 is **GPU-class** (CUDA ≥ 12, ~8 GB VRAM, ~16 GB host RAM just to load). It runs on Apple MPS for local
dev (slow) and on CPU (very slow, not for production). The Nepali ASR + VITS engines remain CPU-only and are
unaffected.

| | Minimum (works) | Recommended (production) |
|---|---|---|
| GPU | NVIDIA T4 / RTX A4000 (16 GB VRAM) | L4 / A10 / RTX 4000 Ada / RTX 4090 (20–24 GB) |
| VRAM | 8 GB usable | 16–24 GB |
| CUDA | 12.0+ | 12.2+ |
| vCPU | 8 | 16 |
| RAM | 24 GB | 48–64 GB |
| Disk | 100 GB NVMe (model is ~8.5 GB) | 200 GB NVMe |
| OS | Ubuntu 22.04 + driver 535+ | + NVIDIA Container Toolkit |
| Precision | float32 (works everywhere) | **fp16/bf16 on CUDA** (≈½ VRAM, faster) |

> ⚠️ **Hardware note:** on a 16 GB Mac, the 2B model in float32 (~8 GB) competes with the OS + Docker and
> thrashes to swap, so local serving is unreliable. fp16 (which would halve it) **hangs on Apple MPS** —
> the library itself upcasts to float32 on MPS. **A CUDA GPU is the correct production home**, where fp16
> works and there is no swap pressure.

---

## ⚡ How to load & run the model efficiently

The sidecar (`voxcpm_service/engine.py`) already applies these:

- **Warm start:** the model loads + runs a validated throwaway synthesis at startup, so the *first* user
  request isn't the cold path. `/health` reports `ready` only after warm-up succeeds.
- **`torch.compile` OFF on MPS/CPU** (`VOXCPM_OPTIMIZE=0`): on non-CUDA devices it inflates memory and
  recompiles per input shape (the slow path). Enable it only on CUDA.
- **Precision (`VOXCPM_DTYPE`):** `auto` → **float32 on MPS/CPU** (the only reliable precision there),
  **bf16 on CUDA**. On a GPU, set `bfloat16`/`float16` to roughly halve VRAM and speed up generation.
- **Allocator cache released** after every request and after warm-up (keeps resident memory flat).
- **Single instance only:** never run two sidecars — two copies of the 2B model is ~16 GB. `run.sh` kills any
  existing sidecar before starting a new one.
- **Denoiser off by default** (`VOXCPM_LOAD_DENOISER=0`) — ZipEnhancer is heavy and runs on CPU.
- **Short utterances are cheap; long paragraphs cost more** — generation time scales with output length.

### Run it

```bash
# Local (Apple Silicon / MPS) — auto-creates the isolated venv
bash run.sh --with-voxcpm

# Or the sidecar directly
VOXCPM_DTYPE=auto VOXCPM_OPTIMIZE=0 \
  .venv-voxcpm/bin/python -m uvicorn voxcpm_service.server:app --port 8200

# Production GPU (Docker)
docker compose -f docker-compose.vm.yml up -d --build voxcpm
```

Key env vars: `VOXCPM_MODEL_REPO` (default `openbmb/VoxCPM2`), `VOXCPM_DTYPE`, `VOXCPM_OPTIMIZE`,
`VOXCPM_LOAD_DENOISER`, `VOXCPM_SERVICE_URL` (where the main app finds the sidecar).

---

## 🔌 How it's implemented in the TTS workspace

### Backend flow (unchanged from the user's perspective)

```
Browser → POST /api/v1/tts/synthesize { engine: "voxcpm", mode, ... }
        → Celery tts_synthesize_task
        → tts_service.synthesize(engine="voxcpm")
        → ModelRegistry.get_aux("voxcpm")        # parallel lane, never evicts VITS
        → VoxCPMProvider.infer()  --HTTP-->  voxcpm_service  (GPU)
        → { audio_content, sample_rate, latency_ms }  → poll /tts/status/{job_id}
```

- **`ModelRegistry.get_aux()`** runs VoxCPM in a parallel `aux_models` lane, so the single active TTS slot
  (VITS) is never touched. `_get_provider_class` dispatches on the `provider` column
  (`voxcpm → VoxCPMProvider`).
- **`tts_service.synthesize(engine=, options=)`** branches to `_synthesize_voxcpm` for VoxCPM requests; the
  Nepali path is byte-for-byte unchanged.
- **Router** validates the four modes (`standard / design / clone / ultimate`) and threads `options` (mode,
  voice_design, style, reference audio, transcript, cfg, steps) through the task. New endpoints:
  `GET /tts/engines` and `GET /tts/voxcpm/health` drive the picker.
- **Migration** `scripts/migrate_voxcpm.py` registers `voxcpm2-v1` (`provider=voxcpm`, **inactive**).

### Frontend (`web/src/pages/Dashboard.tsx`)

- **Step 1 · Engine** picker: **Nepali Voices** (VITS) vs **Multilingual & Cloning** (VoxCPM2).
- **Mode tabs:** Standard / Voice Design / Voice Clone / Ultimate Clone.
- **Language picker** — driven by the engine's reported languages; switching it **loads a matching
  native-language sample** into the script box, and the *Sample* button shuffles within that language.
- **Cloning reference:** upload a clip **or record from the mic** (Record/Stop), with a *Clear reference*
  control. Ultimate Clone adds a transcript field.
- **Clear field guidance:** every input is marked **Required** or **Optional**; the voice-design and style
  fields note they **describe/steer the voice and are not spoken** (only the script is voiced). Ultimate
  Clone enforces its transcript before submitting.
- **Advanced controls:** expressiveness (cfg) and quality (diffusion steps) sliders.
- **Graceful state:** if the sidecar is down/warming, the engine shows a clear banner — **Nepali TTS keeps
  working throughout.**

---

## 🗺️ Rollout plan

1. **Done — built & integration-verified:** the engine, workspace UI, migration, Docker, and docs are
   complete and on the branch; the full pipeline (routing + all four modes + fallback) is confirmed working
   behind the engine picker.
2. **Production (next):** provision a GPU host (T4 16 GB minimum; L4/A10 recommended), point
   `VOXCPM_SERVICE_URL` at it, enable `bfloat16`, **run the 2B model and validate output quality**, then QA.
   ASR + Nepali VITS stay on the existing CPU VM, untouched.
3. **Future:** per-user saved cloned voices, batch synthesis, and concurrency scaling (multiple sidecar
   replicas behind the same lane).

---

*Engine: `openbmb/VoxCPM2` · Provider: `api/ml/providers/voxcpm.py` · Sidecar: `voxcpm_service/` · Ticket: NST-124*
