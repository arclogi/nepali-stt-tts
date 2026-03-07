# Senior Project Review - 2026-03-07

## Scope

This review covers:

- The current checked-in repository state.
- The updated `README.md`.
- The public Google Drive folder shared by the developer: `https://drive.google.com/drive/folders/1LGeOXc46l2tROTl9MN_nj6ix8SN7sh1l`
- Runtime verification and quality checks run against the local repository.

This review is written from the perspective of release readiness for a professional Nepali STT/TTS product, not just prototype progress.

## Executive Summary

The project shows real work and some good progress, but it is not yet at a professional release standard.

The strongest issue is that the repository is no longer the source of truth. The updated README describes a much larger platform than what is actually present in Git, and the Drive folder contains not only large model artifacts but also important source code, tests, migration scripts, and environment files that are missing from the repository. That is not an acceptable delivery pattern for a release candidate.

There are also current integration problems inside the checked-in code:

- the frontend and backend TTS contracts no longer match
- health/readiness endpoints documented in the README do not exist
- model directories are still empty locally
- lint/build are not green
- security, auth, RBAC, and MLOps claims in the README are not implemented in the checked-in repo

My overall judgment is:

- The project is a serious prototype with real assets and some improving engineering discipline.
- It is not yet release-ready.
- The developer is doing some useful work, but the delivery standard is still below senior/professional expectations because documentation, repository completeness, and integration correctness are not yet under control.

## High-Level Status

| Area | Status | Assessment |
| --- | --- | --- |
| UI/UX prototype | Good | Strong visual work and component structure |
| Basic FastAPI service shell | Partial | App starts and routes exist, but feature depth is limited |
| ASR pipeline integration | Partial | Service exists, model path wiring still incomplete locally |
| TTS pipeline integration | Partial/Regressed | Backend contract changed, frontend still uses old call pattern |
| Security/auth | Not done in checked-in repo | README claims far exceed implementation |
| Admin/governance | Prototype only | Mostly mock data and in-memory settings |
| Testing | Not done in checked-in repo | Drive contains tests, repo does not |
| Artifact management | Poor | Data is committed, models are external, code is split between Git and Drive |
| Documentation accuracy | Poor | README currently overstates the repository by a large margin |
| Release readiness | Not ready | Do not treat this as release-quality today |

## What Is Done Correctly

- The frontend is thoughtfully componentized. Layout, pages, and visual components are separated in a way that is maintainable.
- The ASR service includes a sensible audio decode strategy: `soundfile` first, then `librosa` fallback. This is pragmatic for browser-recorded audio.
- Recent local fixes improved portability compared with the earlier state:
  - `run.sh` now cleans by port instead of killing every `node` or `uvicorn` process.
  - `docker-compose.yml` now uses relative volume mounts for `./asr/model` and `./tts/model`.
  - `api/main.py` now uses `ALLOWED_ORIGINS` from environment and redirects `/` to a configurable/relative frontend URL.
  - `web/src/pages/Admin.tsx` now uses same-origin `/api` and `/ws/telemetry`, which is the correct direction.
- The repository contains real training-oriented assets:
  - `data/` contains a substantial amount of audio data.
  - `splits/` exists and includes `train.csv`, `val.csv`, and `test.csv`.
  - There are notebooks, training logs, and dataset preparation scripts for both ASR and TTS.
- The shared Drive folder appears to contain actual trained model artifacts:
  - ASR: `asr/model/wav2vec2-xlsr-nepali/final`
  - TTS: `tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000/best_model.pth` and `config.json`
- The shared Drive folder also contains an ASR evaluation file with measurable output:
  - `eval_wer = 0.2004525284477835`
  - `eval_loss = 0.15326125919818878`
  - This is useful as a baseline, even though it is not enough by itself for release approval.

## What Is Partially Done

- Model training work appears real, but model integration into the checked-in repo is still incomplete because local model directories are empty.
- A broader platform seems to exist in the Drive snapshot:
  - `api/celery_worker.py`
  - `api/routers/auth.py`
  - `api/routers/google_auth.py`
  - `api/routers/mlops.py`
  - `api/routers/training.py`
  - `scripts/migrate_db.py`
  - `scripts/migrate_training.py`
  - `scripts/migrate_mlops.py`
  - `tests/test_api.py`
  - `tests/test_security.py`
  - `.env.example`
  - `pytest.ini`
- That means the developer may have implemented more than what is visible locally, but because it is not in Git, it cannot be treated as completed, reviewable, or releasable work yet.

## What Is Not Done In The Checked-In Repository

- No local model files under `asr/model/` beyond a readme and metadata.
- No local model files under `tts/model/` beyond a readme and metadata.
- No local `.env.example`.
- No local `tests/` directory.
- No local top-level `scripts/` directory containing the migration scripts referenced in the README.
- No local `database/` directory despite README instructions referring to database migrations and `DATABASE_PATH`.
- No checked-in auth router, 2FA flow, or `/api/v1/auth/*` API.
- No checked-in health endpoint at `/health`.
- No checked-in readiness endpoint at `/ready`.
- No checked-in Celery or Redis worker path matching the README run instructions.
- No checked-in MLOps/training routes matching the README API reference.
- No evidence of CI configuration or release automation.
- No documented TTS evaluation package in the repo. There is no MOS report, no intelligibility benchmark, and no release-quality synthesis validation package.

## What Is Currently Wrong Or Below Professional Standard

### 1. The README is materially inaccurate

The updated README documents a platform that is not actually present in the repository.

Examples of claims that are not true for the checked-in repo:

- Redis is required.
- Celery worker is part of the runtime.
- `.env.example` exists.
- `scripts/migrate_db.py`, `scripts/migrate_training.py`, and `scripts/migrate_mlops.py` exist.
- `/health` and `/ready` exist.
- `/api/v1/auth/*`, `/api/v1/asr/*`, `/api/v1/tts/*`, `/api/v1/mlops/*`, and training endpoints exist.
- 2FA, RBAC, rate limiting, strict CORS, immutable audit logs, and magic-byte validation are implemented.

This is the single biggest governance issue in the project right now. A release README must describe what is in the repository and what is actually deployable, not what exists somewhere else or what is planned.

### 2. The repository is not the source of truth

The Drive folder is not just holding large model files. It also contains source code, tests, migration scripts, environment files, and other release-critical assets.

That is not acceptable for professional delivery.

Large model weights being stored externally is normal.
Critical source code and test coverage being stored externally is not normal.

If a reviewer cannot clone the repository and review the actual product from Git, the work is not in a releasable state.

### 3. Frontend and backend are currently out of contract for TTS

The local frontend still sends:

- `POST /api/tts/synthesize?text=...&voice=...`
- empty body

But the backend now expects a JSON body with:

- `text`
- `voice`

This means current local frontend and backend do not work together.

I verified this with runtime checks:

- frontend-style TTS request returned `422 Unprocessable Entity`

This is a direct integration regression and should be treated as a blocker.

### 4. Models are still not available locally, so core functionality is not operational from the repo alone

Local model directories are effectively empty:

- `asr/model`: 8 KB
- `tts/model`: 8 KB

Runtime verification shows:

- `POST /api/asr/transcribe` returns `200` with `Error: ASR Model not loaded.`
- `POST /api/tts/synthesize` returns failure unless the request shape is fixed and the models are present

The code still hardcodes `/app/...` model paths during startup. That is suitable for a container image with mounted artifacts, but the local repo and README do not deliver a complete runnable model package.

### 5. Health and readiness are documented but not implemented

The README documents:

- `/health`
- `/ready`

But runtime verification returned:

- `GET /health` -> `404`
- `GET /ready` -> `404`

This is a release-readiness problem because health and readiness checks are part of standard deployment and monitoring practice.

### 6. Security and governance remain mostly prototype-level in the checked-in repo

The checked-in admin layer still uses:

- in-memory settings
- mock/random system stats
- hardcoded users
- no visible auth protection in the local code path

This is not consistent with the README's claims about:

- RBAC
- 2FA
- rate limiting
- immutable audit logs
- strict governance

### 7. Frontend quality gates are still failing

Verified locally:

- `npm run lint` fails with 35 errors
- `npm run build` fails because current toolchain requires newer Node than the README states

Key issues include:

- `Math.random()` calls during render in `web/src/components/VisualElements.tsx`
- widespread `any` usage
- unsupported current Node version for the selected Vite stack

This means the frontend is not currently in a CI-green state.

### 8. Artifact management is not following a professional standard

The repo currently contains:

- about `569M` of data under `data/`
- about `487M` in `.git`
- `9935` tracked files under `data/**`

At the same time:

- model files are not present locally
- source code and tests are split into Drive

This is not a coherent artifact strategy.

A professional release path should choose one of these models and apply it consistently:

- source-only repo + external datasets/models with strict manifests
- Git LFS for large tracked artifacts
- DVC or equivalent dataset/artifact management

Current state mixes all three styles in an unstable way.

### 9. Model evaluation evidence is still incomplete for release approval

Positive:

- The Drive folder contains an ASR `test_results.json`.
- It reports `eval_wer = 0.2004525284477835`.

Concerns:

- The evaluation protocol is not documented in the checked-in repo.
- There is no benchmark comparison, no CER, and no release threshold definition.
- There is no comparable TTS quality package in the repo: no MOS study, no speaker consistency report, no intelligibility benchmark, no inference quality checklist.

For a professional Nepali STT/TTS release, model evaluation must be part of the repository and part of the release gate.

## Drive Folder Assessment

### What the Drive folder helps with

- It appears to contain the missing large model artifacts.
- It appears to contain a broader version of the platform than the local repository currently shows.
- It contains:
  - ASR model export folders
  - TTS model export folder with `best_model.pth` and `config.json`
  - tests
  - migration scripts
  - environment template
  - a larger API surface

### What is wrong about relying on it in the current form

- It is not versioned together with the reviewed repository state.
- It is not part of the normal clone/build/test path.
- It introduces ambiguity about what exactly is approved, current, or releaseable.
- It allows the README to drift away from the actual repository.

Professional conclusion:

- The Drive link is acceptable for large model artifacts.
- The Drive link is not acceptable as a substitute for checked-in source code, tests, migration scripts, and environment templates.

## Verification Performed

| Check | Result | Notes |
| --- | --- | --- |
| `python3 -m py_compile $(rg --files -g '*.py')` | Pass | Python syntax compiles locally |
| `.venv/bin/python verify_env.py` | Pass | Librosa pitch shift works locally |
| `GET /` | `307` | Redirects to `/` now, which is better than hardcoded localhost |
| `GET /api/admin/settings` | `200` | Local admin settings endpoint works |
| `GET /health` | `404` | README claims it, local app does not provide it |
| `GET /ready` | `404` | README claims it, local app does not provide it |
| `POST /api/asr/transcribe` | `200` with error payload | Returns `Error: ASR Model not loaded.` |
| `POST /api/tts/synthesize` using frontend-style request | `422` | Frontend/backend contract mismatch |
| `npm run lint` | Fail | 35 errors |
| `npm run build` | Fail | Node `20.11.1` too old for current Vite stack |
| Local model directories | Empty for practical purposes | `asr/model` and `tts/model` are both 8 KB |
| Drive ASR evaluation | Present | `eval_wer = 0.2004525284477835` |
| Repo data footprint | Heavy | `.git` about `487M`, `data` about `569M`, `9935` tracked data files |

## Assessment Of Developer Performance

The developer is doing some meaningful work, and I would not classify this as fake or empty progress.

Positive signs:

- real training assets exist
- real models appear to exist externally
- there are recent improvements to portability and environment handling
- the frontend work is substantial

However, from a senior-lead / professional-delivery perspective, the current standard is not good enough yet.

Main concerns about execution discipline:

- README was updated faster than the repository reality
- important code is still living in Drive instead of Git
- the latest local integration introduced a frontend/backend TTS regression
- quality gates are still red
- release claims are ahead of evidence

So my evaluation of the developer is:

- effort: real
- progress: real but uneven
- professional delivery standard: not yet acceptable
- release discipline: currently weak

This work should be treated as "in active development, not yet accepted as complete."

## What Must Happen Next

### Priority 0: restore repository truth

1. Bring all non-large source code from Drive into Git.
2. Bring all tests from Drive into Git.
3. Bring `.env.example`, `pytest.ini`, migration scripts, and DB bootstrap code into Git.
4. Rewrite the README so it only documents what is actually merged and runnable.

### Priority 1: restore working runtime integration

1. Fix the TTS frontend/backend request mismatch immediately.
2. Make model paths configurable and documented.
3. Add actual `/health` and `/ready` endpoints if they are going to be documented.
4. Decide whether the app should fail fast on missing models or degrade with explicit health state.

### Priority 2: get engineering quality to minimum release standard

1. Make `npm run lint` pass.
2. Make `npm run build` pass on a documented Node version.
3. Add local tests and make them runnable from the repo.
4. Add CI for Python + frontend checks.

### Priority 3: get platform claims in line with implementation

1. If auth/2FA/RBAC exist, merge them into the repo.
2. If they do not exist in releasable form, remove them from the README for now.
3. Do the same for MLOps, training orchestration, Redis, Celery, and API versioning.

### Priority 4: establish a real model-release path

1. Define ASR acceptance targets:
   - WER
   - CER
   - latency
   - memory profile
   - failure cases
2. Define TTS acceptance targets:
   - MOS or structured listening test
   - pronunciation accuracy
   - prosody consistency
   - inference latency
   - sample set for release review
3. Store evaluation artifacts in a reproducible way linked to the exact model version.

## Final Release Verdict

This project should **not** be considered release-ready today.

It is promising, and it contains real work, but it still needs:

- repo consolidation
- contract fixes
- truthful documentation
- green quality gates
- merged tests
- integrated model assets
- real release metrics

Until those are complete, the correct status is:

**Serious prototype / pre-release development, not production-ready Nepali STT/TTS.**
