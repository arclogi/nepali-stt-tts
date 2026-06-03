# Arclogi ASR-TTS Neural Infrastructure

A professional-grade Nepali Speech Recognition (ASR) and Text-to-Speech (TTS) platform built for scale and accuracy.

> **Production Ready:** Powered by `Wav2Vec2-XLSR-53` (300M params) for ASR and `VITS` for TTS — both fine-tuned for high-fidelity Nepali language processing.

---

## Prerequisites

- Python 3.10 (Optimized for 3.10.x)
- Node.js 20+ (Required for Vite 5/6)
- Redis 6.2+
- FFmpeg
- SQLite 3
- Apple Silicon (MPS) or NVIDIA GPU (CUDA) recommended for inference

---

## Quick Start

### Option A: Docker (Recommended)
If docker is available:
```bash
docker-compose up --build
```
The system will automatically initialize databases and start all neural workers.
- For viewing the 2FA token during azure deployment use this code in terminal to check the token if necessary.

```bash

sqlite3 /opt/arclogi/app/database/arclogi.db "SELECT totp_secret FROM users WHERE email='admin@arclogi.com';"`

```

### Option B: Local Bootstrap
1. **Configure Environment:**
```bash
cp .env.example .env
# ⚠️ Set SECRET_KEY and ADMIN_PASSWORD in .env
```

2. **Run Bootstrap Script:**
The script checks for Python 3.10, Node 20+, and Redis before launching services.
```bash
bash ./run.sh
```

---

## First Login

Use the credentials below to access the admin panel (`/admin`) for the first time.

| Field | Value |
|-------|-------|
| Admin ID | `admin@arclogi.com` |
| Password | `arclogi123` |
| 2FA / TOTP | **Optional** (Configure in Profile) |

> ⚠️ **Security:** Change the password immediately after first login.

---

## Model Assets

Model weights are required for operation
They are inisde the "quantized models" folder other folders are old weights dont use them.

Download from: https://arclogi-my.sharepoint.com/:f:/p/kritish_dhital/IgDOLyp-HiHKQ5Upj3RIeP31ARFnqr5Ape1uMC6TmDDkLr4?e=x5DQpx

Place them in:
| Model | Directory |
|-------|-----------|
| ASR — Wav2Vec2-XLSR | `asr/model/wav2vec2-xlsr-nepali/final/` |
| TTS — VITS Nepali | `tts/model/vits_nepali_female_chars/` |

---

## Access Points

| Service | URL |
|---------|-----|
| Frontend Dashboard | http://localhost |
| Backend API Docs | http://localhost/api/docs  |
| Health Check | http://localhost/health |
| Readiness Probe | http://localhost/ready |


## User Roles

| Role | Access |
|------|--------|
| `super_admin` | Full access + user management |
| `model_trainer` | Training jobs + model promotion |
| `researcher` | View models, analytics, logs |
| `staff` | ASR/TTS usage (`@arclogi.com` emails) |
| `user` | Public features only |

New signups are auto-assigned `staff` (arclogi emails) or `user` (all others). Roles, profile metadata (name, bio, photo), and 2FA status can be managed from the **User Profile** page.

---

## Features

### ASR — Speech to Text
Upload an audio file or record directly via microphone on the dashboard. Supports WAV natively; FFmpeg handles WebM and OGG. Results are returned as a transcription job you can poll or view inline.

### TTS — Text to Speech
Enter Nepali text (up to 2000 characters), select a voice profile, and synthesize. Output can be played in-browser or downloaded as WAV.

### User Profiles & Security
- **Identity Metadata**: Users can set their full name, professional bio, and upload a profile picture.
- **Optional 2FA**: Multi-factor authentication can be enabled/disabled per user via the Security Vault.
- **Dynamic Session**: Real-time header updates when profile information changes.

### Admin & Observability
- Live telemetry dashboard: CPU, GPU, VRAM usage via WebSocket
- Audit log: every admin action recorded with IP, timestamp, and change diff
- Feature flags: toggle ASR, TTS, rate limiting, IP blocking, and maintenance mode without restarting

### MLOps
Manage training jobs, promote or discard model versions, and browse the dataset registry — all from the dashboard or via API.

---

## API Reference

All endpoints require a Bearer token. Get one by logging in via `/api/v1/auth/login`. If 2FA is enabled, follow with verification at `/api/v1/auth/verify-2fa`. Full interactive docs at **http://localhost:8000/api/docs**.

### Auth — [`api/routers/auth.py`](api/routers/auth.py)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/auth/login` | POST | Login — returns token or 2FA challenge |
| `/api/v1/auth/verify-2fa` | POST | Verify TOTP — returns final access token |
| `/api/v1/auth/me` | GET | Retrieve user profile metadata |
| `/api/v1/auth/me` | PATCH | Update name or bio |
| `/api/v1/auth/me/picture` | POST | Update profile picture |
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
| `ADMIN_PASSWORD` | Initial admin password | `arclogi123` |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379/0` |
| `DEVICE` | ML device: `auto`, `cpu`, `cuda`, or `mps` | `auto` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins | `localhost` + `*.arclogi.com` |
| `DATABASE_PATH` | SQLite database location | `database/arclogi.db` |

---

## Security

- **Optional 2FA**: Multi-factor authentication (TOTP) can be enabled or disabled by users in their profile.
- Role-based access control enforced on all API routes and admin paths
- Audit log captures every admin action with IP, timestamp, and change diff
- File uploads validated via magic byte verification
- Rate limiting and IP blocking configurable live from the Admin Dashboard
- Swagger docs locked behind Bearer token authentication

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| Can't log in | Check `.env` password; verify password meets complexity requirements (8+ chars, upper, lower, digit, special) |
| 2FA issues | Access profile to re-configure or disable TOTP if already logged in; otherwise, use admin script in `MANUAL.md` |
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

*© 2026 ArcLogi Neural Infrastructure*

---

## Maintenance & Future Context

For future developers and AI models maintaining this repository:

- **Project Name**: Gunj (formerly Arclogi Lab)
- **Brand**: ArcLogi (Nepali Voice Intelligence)
- **Primary GitHub**: `https://github.com/arclogi/nepali-stt-tts`

---

## Azure VPS Deployment

Follow these steps to deploy the neural gateway to the production Azure Virtual Machine (`48.217.84.155`):

### 1. Build and Prepare (Local Machine)
Ensure all frontend assets are compiled and local changes are committed:
```bash
# Build frontend
cd web && npm run build && cd ..

# Update requirements if necessary
pip freeze > requirements.txt
```

### 2. Transfer Files to VPS
Use `rsync` or `scp` to transfer the updated codebase (excluding heavy models and node_modules if already present, to save time):
```bash
# Sync your local directory to the VM
rsync -avz --exclude 'node_modules' --exclude '.git' --exclude 'web/dist' -e "ssh -i ~/.ssh/id_ed25519" ./ azureuser@48.217.84.155:/opt/arclogi/app/
```

### 3. Server-Side Execution (SSH into VM)
Connect to the server and rebuild the containers:
```bash
ssh -i ~/.ssh/id_ed25519 azureuser@48.217.84.155

# Navigate to project directory
cd /opt/arclogi/app

# Pull down old containers
docker-compose down

# Rebuild and start in detached mode
docker-compose up -d --build

# Run database migrations / updates if any schema changed
# e.g., sqlite3 database/arclogi.db "CREATE TABLE IF NOT EXISTS user_history (id INTEGER PRIMARY KEY...);"
```

### 4. Verify External Access
- Navigate to `http://48.217.84.155` to verify the frontend is live and the backend API is reachable.
- Test the `/admin` panel route to ensure routing is properly handled by Nginx.

