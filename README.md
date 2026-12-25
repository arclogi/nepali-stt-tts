# Gunj — Nepali ASR + TTS

A Nepali Speech-to-Text and Text-to-Speech web platform. The backend bundles a fine-tuned Wav2Vec2 acoustic model with a KenLM language-model rescorer for ASR, and two TTS engines: a default Coqui VITS voice for standard Nepali TTS, and a powerful VoxCPM2 (2B parameters) isolated sidecar for multilingual TTS and voice cloning. The system runs behind a FastAPI gateway and Celery workers. The frontend is a React 19 + Vite single-page app.

This is an internal project — *not* a polished public release. Treat the credentials, defaults, and runbook below as starter values to harden before you deploy anywhere real.

---

## Status snapshot

| Area | What you actually get today |
|---|---|
| ASR model | **Wav2Vec2 MMS-300M (300M params) + KenLM 4-gram unpruned** (v1.4.0). VAD-chunked inference, batched forward, optional dictionary segmenter. Nepali only. |
| TTS model (Nepali) | Coqui **VITS** Nepali multi-speaker checkpoint (`arclogi-vits-v1`, ~86M params). Trained on 6 speakers; the workspace exposes **4 production voices** — Sita & Gita (female), Bibek & Prakash (male). Character-level Devanagari, 22.05 kHz mono output. Provider at `api/ml/providers/vits.py`. RNG is pinned per request so a given (text, voice) renders consistently. This stays the **default** active TTS engine. |
| TTS engine #2 (multilingual + cloning) | **VoxCPM2** (OpenBMB, 2B params, Apache-2.0) — opt-in **multilingual** TTS (30 languages) plus **voice cloning** and **voice design**, 48 kHz. Runs as an **isolated sidecar** (`voxcpm_service/`, its own `torch>=2.5` environment) that the gateway reaches over HTTP — provider `api/ml/providers/voxcpm.py`. Nepali stays on VITS; clients opt in per request with `engine: "voxcpm"`. Needs a **GPU host** (~8 GB VRAM, CUDA 12) for production. Full write-up: `docs/VoxCPM2.md`. |
| API | FastAPI on port `8000`, all routes under `/api/v1/...`. Auto-generated Swagger at `/api/docs`. |
| Auth | Email + password (PBKDF2 via `LaboratorySecurity`). Optional TOTP 2FA per user. Optional Google OAuth (set `GOOGLE_CLIENT_*` envs). |
| Frontend | React 19 + Vite + Tailwind 4. Single SPA: `/`, `/dashboard`, `/admin`, `/profile`, `/login`, `/signup`, `/api-docs`, `/contact`, `/privacy`, `/terms`. |
| MLOps | ASR training is wired end-to-end. **TTS training is not implemented** — `VITSProvider.train` in `api/ml/providers/vits.py` raises `NotImplementedError`, so a TTS training job fails fast rather than silently no-op'ing. The `arclogi-vits-v1` model ships pre-trained; retraining runs offline. MLflow tracking is best-effort. |
| Storage | SQLite (`database/arclogi.db`, WAL mode) + Redis (Celery broker + rate limiter). |
| Telemetry | `/ws/telemetry` WebSocket pushes CPU/RAM/queue metrics; rendered live in the admin dashboard. |
| Docker | `docker-compose.yml` — local Docker dev (builds from source, mounts code, `--reload`). `docker-compose.vm.yml` — production VM (pre-built image, SSL, MLflow, separate worker containers). |

Known caveats:

- ASR is Nepali-only. Inputs are resampled to 16 kHz mono; very long audio is split via energy VAD into ≤18 s chunks.
- TTS supports up to 2000 chars and is biased toward formal Nepali. Numerals (Devanagari and ASCII) are spelled out; a small acronym map covers `API`, `SMS`, `AI`, `ASR`, `TTS`, `Lab`, `App`, `Web`.
- The default admin password (`arclogi123`) is for first-login only — change it before exposing the service.
- The `/transcribe` and `/synthesize` endpoints accept unauthenticated requests (25 per IP per 2 h guest limit). This is intentional for demo access but is not commercial-API grade. Job-status polling (`/asr/status/{id}`, `/tts/status/{id}`) is locked to the submitter: every job records a `job_owner:{id}` row in Redis at submission (the user's email if authenticated, `guest:{ip}` otherwise). Polling without a matching owner returns 403; missing rows return 404; an `Authorization: Bearer …` header that is invalid or expired returns 401 (no silent fallback to anonymous). super_admin can poll any job.
- Logout revocation is enforced via a `jti` claim in every issued JWT. Tokens issued before this was added (pre-`jti` era) cannot be revoked by the blacklist — rotate keys or wait for them to expire naturally.

---

## Prerequisites

- **Python 3.10** (the project pins NumPy 1.23.5 / Pandas 1.5.3; newer Pythons may not build). The conda `ASR` env (`conda activate ASR`) satisfies this; so does a project `.venv` created with `python3.10 -m venv .venv`.
- **Node.js 20.19+, 22.12+, or 24+** (Vite 8 engine requirement; 20.0–20.18 will fail at build time).
- **Redis 6.2+** running locally (`redis-server --daemonize yes` is fine for dev).
- **FFmpeg** + **libsndfile** (audio decoding for non-WAV uploads).
- A GPU is optional. Apple Silicon (`DEVICE=mps`), CUDA, or CPU all work.

---

## One-shot setup

```bash
git clone git@github.com:arclogi/nepali-stt-tts.git
cd nepali-stt-tts

# 1. Python deps (use a venv or conda env on Python 3.10)
python3.10 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt

# 2. Frontend deps
(cd web && npm install)

# 3. Environment (see "Environment and secrets" below for what must change)
cp .env.example .env
# Set SECRET_KEY: python -c "import secrets; print(secrets.token_urlsafe(32))"
# Set ADMIN_PASSWORD before the next step — it's only read during migration.

# 4. Place model weights (see "Model assets" below for exact file list)
#    asr/model/wav2vec2-mms300m-nepali/final/   ← model.safetensors + vocab.json + tokenizer files
#    asr/model/wav2vec2-mms300m-nepali/lm/      ← nepali_4gram_unpruned.bin (or .arpa)
#    tts/model/vits_nepali_multispeaker/      ← model.pth + config.json + speakers.json + speaker_names.json + nepali_characters.json

# 5. Run all migrations
python scripts/migrate_db.py
python scripts/migrate_training.py
python scripts/migrate_mlops.py
python scripts/migrate_mlops_v2.py
python scripts/migrate_user_history.py
python scripts/migrate_tts_multispeaker.py

# 6. Register model weights in the database (requires step 4 weights to be on disk)
python scripts/seed_models.py

# 7. Start everything (Redis, Celery, Uvicorn, Vite)
bash run.sh
```

`run.sh` handles everything from here: installs missing Python deps, copies `.env.example` if `.env` is absent (warns about the dev `SECRET_KEY`), starts Redis, runs all six migrations, runs `seed_models.py`, and launches Celery + Uvicorn + Vite. Each service logs to `logs/`. Stop with `Ctrl-C`.

Once it's up:

| URL | Purpose |
|---|---|
| `http://localhost:5173` | Frontend (Vite dev server) |
| `http://localhost:8000/api/docs` | Swagger UI |
| `http://localhost:8000/health` | Liveness probe |
| `http://localhost:8000/ready` | Readiness probe — returns 503 until DB rows, weight files, Redis, and an inference worker that has *successfully preloaded* each model are all present (the worker writes a TTL'd `gunj:worker_ready:{asr,tts}` flag in Redis on a clean preload and a beat heartbeat refreshes it). |

Default admin: `admin@arclogi.com` / value of `ADMIN_PASSWORD` in `.env`. 2FA is **off by default** — enable it from the user profile if you need it.

---

## Manual run (without `run.sh`)

Three terminals:

```bash
# Terminal 1 — API gateway
python -m uvicorn api.main:app --host 127.0.0.1 --port 8000

# Terminal 2 — Celery worker (must subscribe to all four queues)
python -m celery -A api.celery_worker.celery worker \
  -Q asr_queue,tts_queue,training_queue,celery --loglevel=info --pool=solo

# Terminal 3 — Frontend
cd web && npm run dev
```

On macOS, export `OBJC_DISABLE_INITIALIZE_FORK_SAFETY=YES` before starting the worker; without it, the `fork` + Objective-C runtime will sigsegv when Celery boots ML libraries.

---

## Environment and secrets

Copy the template and edit the three values that must change before the app does anything useful:

```bash
cp .env.example .env
```

**Required before first run:**

| Variable | What to do |
|---|---|
| `SECRET_KEY` | Generate a real key: `python -c "import secrets; print(secrets.token_urlsafe(32))"`. The dev placeholder is in the public repo — any JWT signed with it is trivially forged. |
| `ADMIN_PASSWORD` | Set this **before** running `migrate_db.py`. The seeded hash goes straight into SQLite during migration; changing this env var later has no effect on an existing database. Default `arclogi123` must not be used for anything beyond a local throwaway. |
| `REDIS_URL` | Default `redis://localhost:6379/0` works for local dev. Verify Redis is reachable: `redis-cli ping` → `PONG`. On the VM use `redis://redis:6379/0` (Docker-internal hostname). |

Everything else (Google OAuth, SMTP, MLflow) is optional and can be left unset initially. SMTP being absent causes the API to log password-reset OTPs locally instead of emailing them.

For a production VM, copy `.env.vm.example` instead of `.env.example` — it pre-sets the Docker-internal `REDIS_URL`, the `gunj.arclogi.com` CORS origins, and the HTTPS redirect target.

Full variable reference:

| Variable | Purpose | Default |
|---|---|---|
| `SECRET_KEY` | JWT signing key | dev placeholder — **must change** |
| `ADMIN_EMAIL` / `ADMIN_PASSWORD` | First super-admin seed (`migrate_db.py` only) | `admin@arclogi.com` / `arclogi123` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Session lifetime | `480` (8 h) |
| `REDIS_URL` | Celery broker + rate-limiter store | `redis://localhost:6379/0` |
| `DATABASE_PATH` | SQLite file path | `database/arclogi.db` |
| `DB_POOL_SIZE` | Connections per process pool | `10` (production: `10`–`15`) |
| `DEVICE` | `auto`, `cpu`, `cuda`, or `mps` | `auto` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins | `localhost:5173`, `*.arclogi.com` |
| `FRONTEND_URL` | Used by `/` to redirect to the SPA | `http://localhost:80` |
| `ASR_LM_BINARY` | Override path to the KenLM `.bin` artifact | unset |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` / `GOOGLE_REDIRECT_URI` | Google OAuth (optional) | unset |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASSWORD` / `SMTP_FROM` / `SMTP_FROM_NAME` | Password-reset OTP email; logs OTP locally if unset | unset |
| `MLFLOW_TRACKING_URI` | Best-effort MLflow tracker | `http://mlflow:5000` |

---

## Model assets

**The app starts but `/ready` returns `503` until the real weights are on disk and registered. ASR and TTS features will not function.**

Weights are not in git. Download from:

The current link contains old model files with concatenation issue the new model files will be uploaded soon.

> https://arclogi-my.sharepoint.com/:f:/p/kritish_dhital/IgDOLyp-HiHKQ5Upj3RIeP31ARFnqr5Ape1uMC6TmDDkLr4

Place them so the layout matches exactly:

```
asr/model/
  wav2vec2-mms300m-nepali/
    final/                             ← acoustic model directory
      model.safetensors                ← required
      vocab.json                       ← required
      config.json
      tokenizer_config.json
      preprocessor_config.json
      special_tokens_map.json
      added_tokens.json
    lm/
      nepali_4gram_unpruned.bin        ← preferred (faster startup)
      nepali_4gram_unpruned.arpa       ← fallback if .bin is absent
tts/model/
  vits_nepali_multispeaker/
    model.pth                          ← required (multi-speaker VITS weights, ~990 MB)
    config.json                        ← required (VITS architecture + audio config)
    speakers.json                      ← required (speaker-embedding id order — do not reorder)
    speaker_names.json                 ← required (voice-picker manifest: Sita, Gita, Bibek, Prakash)
    nepali_characters.json             ← required (83-token Devanagari character set)
```

After placing the weights, register them in the database:

```bash
python scripts/seed_models.py
```

This inserts `model_versions` rows pointing at the paths above and marks both as `is_active = 1`. It is idempotent — safe to re-run.

Verify the app is ready:

```bash
curl -s http://localhost:8000/ready
# {"status":"ready"}   ← both models active
# HTTP 503             ← weights missing or not seeded
```

If `nepali_4gram_unpruned.bin` is absent the provider falls back to the `.arpa` (slower load, same accuracy). Override the path with `ASR_LM_BINARY`.

---

## API surface

All endpoints are versioned under `/api/v1/`. The legacy `/api/{service}/...` form is rewritten to `/api/v1/{service}/...` in-process for back-compat — new clients should target `/api/v1/...` directly. Full interactive reference: `/api/docs`.

| Group | Sample endpoints |
|---|---|
| Auth | `POST /auth/signup`, `POST /auth/login`, `POST /auth/verify-2fa`, `GET/PATCH /auth/me`, `POST /auth/me/picture`, `POST /auth/logout`, `POST /auth/heartbeat` |
| Google OAuth | `GET /auth/google/login`, `GET /auth/google/callback` |
| ASR | `POST /asr/transcribe` (multipart audio), `GET /asr/status/{job_id}`, `POST /asr/export-srt` |
| TTS | `POST /tts/synthesize` (`{text, voice, tempo, pitch}`; opt into VoxCPM2 with `engine:"voxcpm"` + `mode`/cloning options), `GET /tts/status/{job_id}`, `GET /tts/engines`, `GET /tts/voxcpm/health` |
| Admin | `GET /admin/users`, `POST /admin/users/{id}/toggle`, `POST /admin/users/{id}/role`, `GET/POST /admin/settings*`, `GET /admin/analytics`, `GET /admin/audit-logs`, `GET/POST /admin/blocked-ips` |
| Training | `POST /training/start`, `GET /training/jobs`, `GET /training/job/{id}` |
| MLOps | `GET /mlops/datasets`, `GET /mlops/versions/{type}`, `POST /mlops/versions/{id}/action`, `GET /mlops/logs/{job_id}` |
| Health | `GET /health`, `GET /ready`, `WS /ws/telemetry` |

Roles: `super_admin`, `model_trainer`, `researcher`, `staff`, `user`. Self-signups get `staff` for `@arclogi.com` emails and `user` otherwise.

---

## Tests

Install test dependencies once (use the same Python that runs the app — conda `ASR` env or `.venv`):

```bash
pip install pytest pytest-asyncio pytest-cov httpx
```

```bash
pytest -m "not slow"          # fast suite — no weights required (21 tests)
pytest                        # everything, with coverage report in htmlcov/
pytest -m security            # security-marked tests only
pytest tests/test_api.py::TestHealthEndpoints::test_health_endpoint_exists  # single test
```

The smoke tests (`test_api.py`, `test_security.py`) run against an in-process `TestClient` and **do not** need model weights, a Redis server, or a separately running uvicorn. They are also self-bootstrapping: `tests/conftest.py` provisions a tmpdir SQLite, runs all five migrations against it, and points `DATABASE_PATH` at the tmpdir before any `api.*` import. So a fresh checkout can run `pytest` without any manual setup beyond `pip install -r requirements.txt`.

The API gateway no longer drags `torch` in at import time — `api/services/telemetry_service.py` imports it lazily inside `_get_gpu_metrics`, so a torch-less environment can still serve telemetry (the GPU panel just renders zeros, which matches a CPU-only deployment).

Coverage is configured in `pytest.ini` and enabled by default.

---

## Release / demo checklist

Run through these before a demo or production deploy. Each item maps to a real failure mode.

- [ ] **Backend starts cleanly** — `uvicorn` output has no import errors; `curl http://localhost:8000/health` returns `{"status":"healthy", ...}` (the response also includes `timestamp`, `version`, and a `checks` map)
- [ ] **Celery worker starts** — worker log shows all four queues registered (`asr_queue`, `tts_queue`, `training_queue`, `celery`); no `ModuleNotFoundError`
- [ ] **Frontend builds** — `cd web && npm run build` exits 0 with no TypeScript errors
- [ ] **Lint passes** — `cd web && npm run lint` exits 0
- [ ] **Tests pass** — `pytest -m "not slow"` exits 0 (smoke + security suite; does not require model weights)
- [ ] **`/ready` is honest** — returns `503` before `python scripts/seed_models.py`; returns `{"status":"ready"}` after
- [ ] **ASR smoke test** — submit a short (≤10 s) Nepali WAV via the Dashboard; job completes and returns non-empty Nepali text
- [ ] **TTS smoke test** — submit a short Nepali sentence via the Dashboard; audio plays back in the selected voice (Sita, Gita, Bibek, or Prakash) — not garbled, and switching voices audibly changes the speaker

---

## Deployment (Azure VM)

Two compose manifests exist:

| File | Purpose |
|---|---|
| `docker-compose.yml` | Local Docker dev — builds from `Dockerfile.backend`, mounts source, `--reload` on port 8000. No SSL. `docker compose up --build` |
| `docker-compose.vm.yml` | Production VM — requires pre-built `nepali-stt-tts-backend:latest` image, SSL via Let's Encrypt, separate worker containers. `docker compose -f docker-compose.vm.yml up -d --build` |

Both files validate that `SECRET_KEY` and `ADMIN_PASSWORD` are non-empty in `.env` before starting any container (using compose variable interpolation `${VAR:?message}`). The production backend and workers additionally set `DOCKER_ENV=production`, which makes the app hard-fail at startup if `SECRET_KEY` is still the dev placeholder.

Production runs on an Azure VM at `/opt/arclogi/app/`. Use the SSH alias `nepali-api` (configured locally) and `docker-compose.vm.yml`.

Sync code without overwriting the heavy model directories on the box:

```bash
rsync -avz \
  --exclude 'node_modules' --exclude '.git' --exclude 'web/dist' \
  --exclude 'asr/model' --exclude 'tts/model' \
  ./ nepali-api:/opt/arclogi/app/
```

Then on the VM:

```bash
ssh nepali-api
cd /opt/arclogi/app
docker compose -f docker-compose.vm.yml up -d --build
```

The `frontend` container binds **both** `80:80` and `443:443` and mounts `/etc/letsencrypt:/etc/letsencrypt:ro`. Removing either causes Cloudflare to return 521 because nginx panics on the missing certificate bundle.

If you need the TOTP secret of the seeded admin from the running container:

```bash
sqlite3 /opt/arclogi/app/database/arclogi.db \
  "SELECT totp_secret FROM users WHERE email='admin@arclogi.com';"
```

---

## Project layout

```
api/
  main.py                              # FastAPI app, CORS, middleware, router wiring
  celery_worker.py                     # Celery app + asr/tts/train tasks + cleanup beat
  routers/                             # auth, asr, tts, admin, training, mlops, google_auth
  services/{asr,tts,telemetry}_service.py
  ml/
    base.py                            # ASRProvider / TTSProvider interfaces, device helpers
    registry.py                        # ModelRegistry singleton — DB-backed hot-swap + shadow
    storage.py                         # ArtifactStorage — Docker/local path resolution
    training_manager.py                # Celery-driven training loop, MLflow hand-off
    providers/{wav2vec2,vits}.py       # Concrete inference providers
  utils/
    db.py                              # PID-aware SQLite connection pool (WAL)
    config.py                          # Pydantic settings
    redis_client.py                    # Retrying Redis wrapper
    security.py, logger.py, mailer.py, srt_generator.py, model_utils.py
asr/
  inference/                           # Standalone ASR library: ASR.load(...).transcribe(...)
  scripts/                             # build_lm.py (KenLM corpus build), nepali_postprocessor.py
  model/                               # weights (gitignored)
tts/
  model/                               # weights (gitignored)
web/
  src/
    App.tsx, layouts/Layout.tsx
    pages/                             # Home, Dashboard, Admin, Profile, Login, Signup, ...
    components/VisualElements.tsx      # Shared design tokens (NeuralGrid, ScrollReveal, ...)
    utils/config.ts, utils/logUtils.ts
  nginx.conf                           # Production reverse proxy config
scripts/
  migrate_*.py                         # Idempotent schema migrations (run all five on first boot)
  seed_models.py                       # Seeds default model_versions rows
  stress_test.py                       # Local load test
tests/
  test_api.py, test_security.py
docs/                                  # Internal design notes (VITS, XLS-R, roadmaps, runbooks)
docker-compose.yml                     # Local Docker dev (builds from source, port 8000, --reload)
docker-compose.vm.yml                  # Production VM manifest (pre-built image, SSL, MLflow)
Dockerfile.backend / Dockerfile.frontend
run.sh                                 # Local dev bootstrap
```

---

## Troubleshooting

| Symptom | Likely cause / fix |
|---|---|
| `database disk image is malformed` after worker boot | A SQLite connection survived a `fork()`. Always go through `with get_db_connection() as conn:` (`api/utils/db.py` is PID-aware); never module-level globals. |
| `Redis GET failed` / Celery jobs stuck `PENDING` | Redis isn't running. `redis-cli ping` should answer `PONG`. Restart with `redis-server --daemonize yes`. |
| `/ready` returns `503` | No row with `is_active = 1` in `model_versions`. Run `scripts/seed_models.py` after migrations. |
| Vite dev server can't reach backend | CORS. Add the dev origin to `ALLOWED_ORIGINS` (`http://localhost:5173`). |
| TTS returns the wrong speaker | Check the `voice` field — valid values are `Sita`, `Gita`, `Bibek`, `Prakash`. Unknown values fall back to `Sita`. Speaker ids in `tts/model/vits_nepali_multispeaker/speakers.json` must not be reordered — the order maps to trained embedding rows. |
| Lost 2FA | Reset the user's `totp_secret` directly in SQLite, or disable the field. See profile flow in `api/routers/auth.py`. |
| Model weights missing | Download from the SharePoint link above and place them at the paths under "Model assets". `/ready` will go green once `is_active` rows match the on-disk paths. |

---

## License & ownership

Copyright 2026 Arclogi Pvt. Ltd. The source code is available under the [PolyForm Noncommercial License 1.0.0](LICENSE.md).

- **Noncommercial use is free.** You may use, change and share the code for any noncommercial purpose, under the license terms.
- **Commercial use needs a separate license.** Contact info@arclogi.com.
- **Some material has its own terms.** The speech dataset, fonts and base models are not covered by this license. See [NOTICE.md](NOTICE.md).

This is a source-available license, not an OSI-approved open source license, because it restricts commercial use.


---

## RunPod Deployment

For deploying on RunPod, a pre-configured Supervisor configuration is provided.
1. Run `apt-get update && apt-get install -y supervisor redis-server python3.10-venv`
2. Sync this repository to `/workspace/nepali-stt-tts`.
3. Use the `runpod_supervisord.conf` file to start all services simultaneously:
   `supervisord -c runpod_supervisord.conf`
4. The API gateway will bind to port `8000` (accessible via RunPod's HTTP proxy) and the VoxCPM sidecar will bind to port `8200`.

Make sure to configure the frontend `API_HOST` in `web/src/utils/config.ts` to point to the RunPod Proxy URL (e.g. `your-pod-id-8000.proxy.runpod.net`).
