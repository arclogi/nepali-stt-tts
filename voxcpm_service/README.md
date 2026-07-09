# VoxCPM2 sidecar — multilingual TTS + voice cloning

This is an **isolated microservice**. It runs VoxCPM2 (2B params, 30 languages,
voice cloning + voice design) in its **own Python environment**, separate from the
main Gunj backend, because VoxCPM needs `torch>=2.5` + modern numpy which conflict
with the main app's `numpy==1.23.5` / Coqui TTS pins.

The Nepali VITS model is unaffected — it stays the default TTS engine. The main
app reaches this sidecar over HTTP (`api/ml/providers/voxcpm.py`).

## Run locally on macOS (Apple Silicon, MPS)

VoxCPM requires Python **3.10–3.12** (NOT 3.13).

```bash
# one-time setup
python3.12 -m venv .venv-voxcpm
source .venv-voxcpm/bin/activate
pip install -r voxcpm_service/backend-requirements.txt
deactivate

# start the sidecar (downloads ~5 GB of weights on first run)
source .venv-voxcpm/bin/activate
python -m uvicorn voxcpm_service.server:app --host 127.0.0.1 --port 8200
```

Or let `run.sh` manage it:

```bash
bash run.sh --with-voxcpm
```

## Run via Docker

```bash
docker compose -f docker-compose.vm.yml up -d --build voxcpm
```

(On macOS Docker has no GPU passthrough, so the container runs on CPU — fine for
UI/integration testing, slow for real use. Native `.venv-voxcpm` uses MPS.)

## Health

```bash
curl localhost:8200/health
# {"ready": true, "device": "mps", "model": "openbmb/VoxCPM2", "sample_rate": 48000, ...}
```

`/health` reports `ready:false` with an `error` until the weights have loaded and
a warm-up synthesis has been validated. The main app surfaces this as an
"engine warming up" state; Nepali TTS keeps working throughout.

## Abilities (POST `/generate`)

| mode | what it does | required fields |
|---|---|---|
| `standard` | plain multilingual TTS (30 langs, auto-detected) | `text` |
| `design` | voice design from a text description | `text`, `voice_design` |
| `clone` | controllable cloning + optional style | `text`, `reference_audio_b64`, opt. `style` |
| `ultimate` | maximum-fidelity cloning | `text`, `reference_audio_b64`, `reference_text` |

Controls: `cfg_value` (1–4), `inference_timesteps` (4–50), `normalize`, `denoise`.

## Env vars

| var | default | meaning |
|---|---|---|
| `VOXCPM_MODEL_REPO` | `openbmb/VoxCPM2` | HF checkpoint |
| `VOXCPM_LOAD_DENOISER` | `0` | load ZipEnhancer denoiser |
| `VOXCPM_EAGER_LOAD` | `1` | warm the model at startup |
| `VOXCPM_DTYPE` | `float16` | weight precision. `float16` halves resident memory (~8GB→~4GB); `float32` for max fidelity; `bfloat16` on CUDA. Auto-falls back to float32 if a half-precision warm-up fails. |
| `VOXCPM_OPTIMIZE` | `0` | `torch.compile`. Only honoured on CUDA — on MPS/CPU it inflates memory and recompiles per shape (slow), so it stays off. |

## Memory & performance notes

The model is **2B parameters**. In float32 that's ~8 GB of weights, which can OOM a
16 GB Mac — especially alongside other services. To keep it safe:

- **`VOXCPM_DTYPE=float16` (default)** halves the weights to ~4 GB.
- **`torch.compile` is disabled on MPS/CPU** (`optimize=False`). Leaving it on caused
  per-request recompilation (~50 s/step) and extra memory; CUDA hosts can re-enable it.
- The MPS allocator cache is freed after every request and after warm-up.
- **Never run two sidecar instances at once** — two copies of the 2B model is ~16 GB.
  Stop the old one before starting a new one (the port is the guard; don't bypass it).
- On Apple MPS this is still a large model: short utterances synthesize in seconds,
  long paragraphs take longer. For production throughput, use a CUDA GPU.
