# Senior Project Review - 2026-03-24

## Scope

This review covers:

- The current checked-in repository state as of March 24, 2026.
- The current `README.md` and launch instructions.
- Local runtime verification performed on this machine.

## Executive Summary

The project has improved since the March 7 review, but it is still not release-ready.

The strongest improvements are:

- the backend can now start locally under the intended Python 3.10 runtime even when models are missing
- the telemetry WebSocket is functional
- ASR/TTS endpoints degrade with explicit model-not-loaded responses instead of crashing
- the admin page is now wired to same-origin `/api` and `/ws/telemetry`

The main remaining blockers are:

1. the shipped startup path is still broken on a realistic local machine
2. the dashboard and backend are still out of contract for TTS
3. the dashboard still bypasses the reverse proxy and falls into a CORS mismatch in the current Docker/Nginx design
4. the README still materially overstates what is actually implemented and runnable
5. the admin/governance layer is still a prototype with mock state and random stats
6. the environment verification script still fails the `librosa` pitch-shift check used by the `Deep-Voice-v2` path

My current judgment:

- serious prototype: yes
- improving from the previous review: yes
- professional/release-ready: no

## What Improved Since The Previous Review

- `python3.10 -m uvicorn api.main:app` now starts the API successfully when the web dependencies are installed.
- `ws://127.0.0.1:8000/ws/telemetry` returns live telemetry JSON.
- `POST /api/asr/export-srt` works.
- `POST /api/asr/transcribe` accepts valid audio uploads and returns a structured fallback response when the ASR model is absent.
- `POST /api/tts/synthesize` accepts the intended JSON contract and returns a structured error when the TTS model is absent.
- [`web/src/pages/Admin.tsx`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/src/pages/Admin.tsx#L9) now uses same-origin API and WebSocket URLs, which is the right deployment direction.

## Runtime Verification

These are the checks I ran and the observed results.

- `python3.10 verify_env.py`
  - Result: script runs, but `librosa.effects.pitch_shift(...)` fails with:
  - `Pitch shift FAILED: ufunc '_phasor_angles' did not contain a loop with signature matching types <class 'numpy.dtype[float32]'> -> None`
- `python3.10 -m uvicorn api.main:app --host 127.0.0.1 --port 8000`
  - Result: backend starts successfully
  - Startup warnings: missing ASR and TTS model paths under `/app/...`
- `GET /api/admin/settings`
  - Result: `200 OK`
- WebSocket connect to `/ws/telemetry`
  - Result: live JSON telemetry message received
- `POST /api/asr/export-srt`
  - Result: working SRT output returned
- `POST /api/asr/transcribe` with a checked-in `.flac` sample
  - Result: `200 OK` with `{"transcription":"Error: ASR Model not loaded.","latency_ms":0}`
- `POST /api/tts/synthesize` with JSON body
  - Result: `500` with `{"detail":"TTS Model not loaded."}`
- Frontend-style TTS request shape currently used by the dashboard
  - Result: `422 Unprocessable Entity` because body field `text` is missing
- `GET /health`
  - Result: `404 Not Found`
- `GET /ready`
  - Result: `404 Not Found`
- `npm run lint`
  - Result: fails with 35 ESLint errors
- `npm run dev`
  - Result: fails on installed Node `20.11.1`; current Vite stack requires `20.19+` or `22.12+`
- `npm run build`
  - Result: same Node-version failure
- `bash ./run.sh`
  - Result: backend fails immediately because the script uses `python`, which resolves to Python 3.13 on this machine and does not have `uvicorn`
  - Result: frontend then fails on the same Node version problem above
- `docker build`
  - Not verified because the Docker daemon was not running on this machine

## Findings

### 1. P1: The dashboard still cannot synthesize speech with the current backend contract

The backend TTS route now requires a JSON body with `text` and `voice`, but the dashboard still sends `POST /api/tts/synthesize?text=...&voice=...` with an empty object body. I verified the live result: the dashboard-style request still returns `422 Unprocessable Entity`.

References:

- [`web/src/pages/Dashboard.tsx`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/src/pages/Dashboard.tsx#L175)
- [`api/routers/tts.py`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/api/routers/tts.py#L9)

### 2. P1: The dashboard still bypasses the reverse proxy and is incompatible with the current default CORS policy

The admin page uses same-origin `/api`, but the dashboard still hardcodes `http://localhost:8000/api`. In the shipped Docker/Nginx layout that bypasses the frontend proxy and turns the browser into a cross-origin client. The backend default CORS only allows `http://localhost:5173`, so requests coming from `http://localhost` are disallowed. I verified the preflight behavior: `OPTIONS /api/tts/synthesize` from origin `http://localhost` returns `400 Disallowed CORS origin`.

References:

- [`web/src/pages/Dashboard.tsx`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/src/pages/Dashboard.tsx#L9)
- [`api/main.py`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/api/main.py#L56)
- [`docker-compose.yml`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/docker-compose.yml)

### 3. P1: The advertised one-click startup path is still broken

`run.sh` still launches the backend with plain `python`, not the project's intended Python 3.10 interpreter. On this machine that resolves to Python 3.13, where `uvicorn` is not installed, so the backend dies immediately. The frontend then dies because the installed Node version (`20.11.1`) is below the Vite requirement of `20.19+` or `22.12+`. This means the repo's advertised quick-start path is still not dependable.

References:

- [`run.sh`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/run.sh#L14)
- [`README.md`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/README.md#L25)
- [`web/package.json`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/package.json#L24)

### 4. P2: The backend default root route is still misconfigured and the documented health endpoints still do not exist

The backend root route still defaults `FRONTEND_URL` to `/`, so `GET /` responds with `307 Temporary Redirect` to `/`, which is a self-redirect and not a useful default. At the same time, the README still documents `/health` and `/ready`, but both endpoints are absent and return `404`.

References:

- [`api/main.py`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/api/main.py#L73)
- [`README.md`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/README.md#L89)

### 5. P2: The admin/governance layer is still mock-only and should not be presented as operational governance

The admin API still uses in-memory settings, random system stats, hardcoded users, and an in-memory audit log. It looks polished in the UI, but it is not a real governance layer yet. I also confirmed that updating settings is not wired into route enforcement; for example, setting `asr_enabled` to `false` does not disable the ASR route.

References:

- [`api/routers/admin.py`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/api/routers/admin.py#L8)
- [`web/src/pages/Admin.tsx`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/src/pages/Admin.tsx#L60)

### 6. P2: The TTS "Deep-Voice-v2" path is not environment-safe today

The environment verification script still fails its `librosa` pitch-shift test, and the TTS service still uses that exact operation when `voice == "Deep-Voice-v2"`. That means the alternate voice effect is likely to fail at runtime even after model files are added, unless the audio dependency versions are stabilized.

References:

- [`verify_env.py`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/verify_env.py#L13)
- [`api/services/tts_service.py`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/api/services/tts_service.py#L55)

### 7. P2: The frontend quality gate is still red

`npm run lint` still fails with 35 errors. The largest cluster is in the visual layer where `Math.random()` is called during render, which React's current lint rules now flag as impure render behavior. There are also many unresolved `any` types across the app. This is not just cosmetic; it means the frontend is not CI-green and has unstable render-time behavior in key animated components.

References:

- [`web/src/components/VisualElements.tsx`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/src/components/VisualElements.tsx#L45)
- [`web/src/App.tsx`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/src/App.tsx#L24)
- [`web/src/pages/Admin.tsx`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/src/pages/Admin.tsx#L13)
- [`web/src/pages/Dashboard.tsx`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/src/pages/Dashboard.tsx#L57)
- [`web/src/utils/logUtils.ts`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/web/src/utils/logUtils.ts#L6)

### 8. P2: The README still materially overstates the checked-in product

The README still describes Redis, Celery workers, `.env.example`, migration scripts, auth flows, role systems, health/readiness probes, and test suites that are not actually present in the checked-in repo. That makes the repository hard to review honestly because the documentation still describes a broader platform than what Git actually contains.

References:

- [`README.md`](/Users/sujildevkota/Documents/Projects/Projects- ArcLogi/nepali-stt tts/README.md#L25)

## Known External Dependency That I Did Not Count As A Blocker

- The ASR and TTS model files are still expected to be downloaded manually.
- The backend now degrades clearly when those files are absent, which is acceptable as an intermediate state.
- What is still needed is a cleaner manifest/runbook for where those files go and how readiness should be reported after download.

## Overall Judgment

Compared with the March 7 review, the project is in a better technical state:

- the backend boots
- telemetry is functional
- failure modes are more explicit
- some frontend/backend wiring has moved in the right direction

But the project is still below professional release quality because the shipped startup path, the dashboard integration path, the deployment path, and the documentation path are still not aligned.

Current rating:

- engineering progress: meaningful
- prototype maturity: solid
- release readiness: not yet approved

## Recommended Next Steps

1. Fix the dashboard integration properly:
   - send JSON to `/api/tts/synthesize`
   - switch dashboard API access to same-origin `/api`
2. Make startup deterministic:
   - either force Python 3.10 in `run.sh` or make the script honor a configured interpreter
   - raise the documented Node minimum to the actual supported version
3. Bring the README back to reality:
   - document only checked-in features and actual setup steps
4. Add real health/readiness behavior:
   - health for process alive
   - readiness for model presence/load state
5. Either wire the admin toggles into route enforcement or label them clearly as demo-only
6. Stabilize the TTS audio dependency stack so the pitch-shift verification passes consistently
