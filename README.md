# Arclogi ASR-TTS Neural Engine

Nepali Speech Recognition (ASR) and Text-to-Speech (TTS) platform built with FastAPI, PyTorch, React, and Celery.

> Powered by `Wav2Vec2-XLSR-53` (300M params) for ASR and `VITS` for TTS — both fine-tuned for Nepali.

---

## Prerequisites

- Python 3.10+ (Conda recommended)
- Node.js 18+
- Redis
- FFmpeg
- SQ Lite
- Apple Silicon (MPS) or NVIDIA GPU (CUDA) for best performance

---

## Quick Start
First copy the unavailable folders from onedrive

## Model Assets

Model weights are too large for git. Download and place them in the correct directories before starting.

| Model | Directory |
|-------|-----------|
| ASR — Wav2Vec2-XLSR Nepali | `asr/model/wav2vec2-xlsr-nepali/final/` |
| TTS — VITS Nepali Female | `tts/model/vits_nepali_female_chars/` |

> 📦 **Download:** *(https://arclogi-my.sharepoint.com/:f:/p/kritish_dhital/IgDOLyp-HiHKQ5Upj3RIeP31ARFnqr5Ape1uMC6TmDDkLr4?e=sQ5bBr)*

Use the training datasets if further training is required.
The files are too large for onedrive as well as git so manual download and extraction is preffered

### Training Datasets

| Engine | Dataset | Link |
|--------|---------|------|
| ASR | OpenSLR — Nepali Speech (Resource #54) | https://www.openslr.org/54/ |
| TTS | OpenSLR — Nepali TTS Data (Resource #43) | https://www.openslr.org/43/ |

---

If docker is available then with Docker: `docker-compose up --build` in 

```bash
# Configure environment (for first time this step can be skipped and used the already set admin password later change in production)
cp .env.example .env
# ⚠️ Set SECRET_KEY and ADMIN_PASSWORD in .env before running

---

## First Login

Use the credentials below to access the admin panel for the first time.

| Field | Value |
|-------|-------|
| Admin ID | `admin@arclogi.com` |
| Password | `ChangeMeInProduction123!` |
| 2FA / TOTP Secret | `JBSWY3DPEHPK3PXP` |

**Setting up 2FA:**
1. Open Google Authenticator → Add account → Enter setup key
2. Enter the TOTP Secret above as the key
3. Use the generated 6-digit code to complete login

> ⚠️ Change the password immediately after first login. Update `ADMIN_PASSWORD` in `.env` to match.

---

# 1. Install Python deps
conda create -n ASR python=3.10 -y && conda activate ASR
pip install -r requirements.txt

# 2. Install frontend deps
cd web && npm install && cd ..

# 3. Run database migrations as needed
python scripts/migrate_db.py
python scripts/migrate_training.py
python scripts/migrate_mlops.py

# 4. Start everything at once for debugging without composing
./run.sh
```


### Manual Start (Debug Mode)

If you need to run services individually — useful when debugging a specific layer:

```
Terminal 1 → conda activate ASR && uvicorn api.main:app --reload --port 8000
Terminal 2 → conda activate ASR && celery -A api.celery_worker.celery worker --loglevel=info --concurrency=1
Terminal 3 → cd web && npm run dev
```

---

## Access Points

| Service | URL |
|---------|-----|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:8000 |
| API Docs (Swagger) | http://localhost:8000/api/docs *(requires login)* |
| Health Check | http://localhost:8000/health |
| Readiness Probe | http://localhost:8000/ready |


## User Roles

| Role | Access |
|------|--------|
| `super_admin` | Full access + user management |
| `model_trainer` | Training jobs + model promotion |
| `researcher` | View models, analytics, logs |
| `staff` | ASR/TTS usage (`@arclogi.com` emails) |
| `user` | Public features only |

New signups are auto-assigned `staff` (arclogi emails) or `user` (all others). Roles and activation status can be changed anytime from **Admin Dashboard → Personnel**.

---

## Features

### ASR — Speech to Text
Upload an audio file or record directly via microphone on the dashboard. Supports WAV natively; FFmpeg handles WebM and OGG. Results are returned as a transcription job you can poll or view inline.

### TTS — Text to Speech
Enter Nepali text (up to 2000 characters), select a voice profile, and synthesize. Output can be played in-browser or downloaded as WAV.

### Admin & Observability
- Live telemetry dashboard: CPU, GPU, VRAM usage via WebSocket
- Audit log: every admin action recorded with IP, timestamp, and change diff
- Feature flags: toggle ASR, TTS, rate limiting, IP blocking, and maintenance mode without restarting

### MLOps
Manage training jobs, promote or discard model versions, and browse the dataset registry — all from the dashboard or via API.

---

## API Reference

All endpoints require a Bearer token. Get one by logging in via `/api/v1/auth/login` and verifying 2FA at `/api/v1/auth/verify-2fa`. Full interactive docs at **http://localhost:8000/api/docs**.

### Auth — [`api/routers/auth.py`](api/routers/auth.py)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/auth/login` | POST | Login — returns 2FA challenge |
| `/api/v1/auth/verify-2fa` | POST | Verify TOTP — returns access token |
| `/api/v1/auth/logout` | POST | Revoke token |
| `/api/v1/auth/heartbeat` | POST | Session keepalive |

### ASR — [`api/routers/asr.py`](api/routers/asr.py) · [`api/services/asr_service.py`](api/services/asr_service.py)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/asr/transcribe` | POST | Submit audio file for transcription |
| `/api/v1/asr/status/{job_id}` | GET | Poll transcription result |

### TTS — [`api/routers/tts.py`](api/routers/tts.py)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/tts/synthesize` | POST | Submit Nepali text for synthesis |
| `/api/v1/tts/status/{job_id}` | GET | Poll and download synthesized audio |

### Admin — [`api/routers/admin.py`](api/routers/admin.py)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/admin/users` | GET | List all users |
| `/api/v1/admin/users/{id}/toggle` | POST | Activate or deactivate a user |
| `/api/v1/admin/users/{id}/role` | POST | Change a user's role |
| `/api/v1/admin/settings` | GET | View system settings |
| `/api/v1/admin/settings/update` | POST | Update a setting or feature flag |
| `/api/v1/admin/analytics` | GET | System usage analytics |
| `/api/v1/admin/audit-logs` | GET | Admin action audit trail |
| `/api/v1/admin/blocked-ips` | GET/POST | View or manage blocked IPs |

### MLOps — [`api/routers/training.py`](api/routers/training.py) · [`api/routers/mlops.py`](api/routers/mlops.py)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/training/start` | POST | Start a training job |
| `/api/v1/training/jobs` | GET | List all training jobs |
| `/api/v1/training/job/{id}` | GET | Get job details |
| `/api/v1/mlops/datasets` | GET | List available datasets |
| `/api/v1/mlops/versions/{type}` | GET | List model versions |
| `/api/v1/mlops/versions/{id}/action` | POST | Promote or discard a model version |
| `/api/v1/mlops/logs/{job_id}` | GET | Stream training logs |

### Health & Telemetry — [`api/services/telemetry_service.py`](api/services/telemetry_service.py)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Full health check (DB, Redis, models) |
| `/ready` | GET | Model readiness probe |
| `/ws/telemetry` | WebSocket | Real-time CPU/GPU/VRAM metrics stream |

---

## Codebase Overview

```
api/
  main.py                          # Entry point — CORS, WebSocket, router setup
  routers/                         # Route handlers per domain (auth, asr, tts, admin, mlops)
  services/asr_service.py          # Model loading and phonetic decoding
  services/telemetry_service.py    # Hardware metrics broadcast and audit logging
  celery_worker.py                 # Async task queue for ASR/TTS jobs

web/
  src/pages/Admin.tsx              # Admin dashboard — live charts, telemetry
  src/components/VisualElements.tsx # UI components and animations
  src/utils/logUtils.ts            # Log deduplication and normalization

asr/model/wav2vec2-xlsr-nepali/final/   # ASR weights + vocabulary
tts/model/vits_nepali_female_chars/     # TTS voice weights

scripts/
  migrate_db.py                    # Core database migration
  migrate_training.py              # Training schema migration
  migrate_mlops.py                 # MLOps schema migration
```

---

## Configuration

| Variable | Description | Default |
|----------|-------------|---------|
| `SECRET_KEY` | JWT signing key — **change in production** | `arclogi-lab-...` |
| `ADMIN_PASSWORD` | Initial admin password | `ChangeMeInProduction123!` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379/0` |
| `DEVICE` | ML device: `auto`, `cpu`, `cuda`, or `mps` | `auto` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins | `localhost` + `*.arclogi.com` |
| `DATABASE_PATH` | SQLite database location | `database/arclogi.db` |

---

## Security

- Two-factor authentication (Password + TOTP) is mandatory for all users
- Role-based access control enforced on all API routes and admin paths
- Audit log captures every admin action with IP, timestamp, and change diff
- File uploads validated via magic byte verification
- Rate limiting and IP blocking configurable live from the Admin Dashboard
- Swagger docs locked behind Bearer token authentication

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Can't log in | Check `.env` password; see `MANUAL.md` for reset steps |
| 2FA not working | Reset TOTP secret via admin script in `MANUAL.md` |
| Redis error | Run `redis-cli ping` — should return `PONG`; start with `redis-server --daemonize yes` |
| Celery not processing | Restart the Celery worker (Terminal 2 in manual start above) |
| Model not loading | Verify files exist in `asr/model/` and `tts/model/` — check the download link |

For detailed reset scripts and advanced debugging, see [`MANUAL.md`](MANUAL.md).

---

## Running Tests

```bash
pip install pytest pytest-asyncio pytest-cov httpx
pytest                  # run all tests
pytest -m security      # security tests only
pytest --cov=api        # with coverage report
```

---

## Sharing with Other Developers

1. Zip the project — exclude `node_modules` and `__pycache__`
2. Share model weights via the download link above (too large for git)
3. Recipient runs `docker-compose up --build`

---

## Recent Fixes (March 2026)

- **TTS Text Normalization**: Fixed `ValueError` in Nepali text pipeline — now uses `splitlines()` instead of empty-separator split
- **Worker Resilience**: Celery worker no longer crashes on empty synthesis results
- **Hot-Swap Reliability**: Model registry warm-up handles edge cases during weight transitions

---

*© 2026 Arclogi Neural Infrastructure*
