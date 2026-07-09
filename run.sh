#!/usr/bin/env bash
# Local dev bootstrap — Gunj Nepali ASR + TTS
# Run from the project root. Stop with Ctrl-C.
# Logs for each service are written to logs/.

set -uo pipefail

# Optional: also launch the VoxCPM2 multilingual + voice-cloning sidecar.
#   bash run.sh --with-voxcpm
WITH_VOXCPM=0
for arg in "$@"; do
    [[ "$arg" == "--with-voxcpm" ]] && WITH_VOXCPM=1
done

die()  { echo "ERROR: $*" >&2; exit 1; }
warn() { echo "WARNING: $*" >&2; }
info() { echo "==> $*"; }

# Always run from the project root regardless of where the caller is.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$SCRIPT_DIR"

# ── 1. Python ─────────────────────────────────────────────────────────────────
info "Checking Python..."

PYTHON_CMD=""
# Resolution order: project .venv → system python3.10 → conda ASR env → active python3
if [[ -x .venv/bin/python ]]; then
    PYTHON_CMD=".venv/bin/python"
elif command -v python3.10 &>/dev/null; then
    PYTHON_CMD="python3.10"
elif [[ -x /opt/anaconda3/envs/ASR/bin/python ]]; then
    PYTHON_CMD="/opt/anaconda3/envs/ASR/bin/python"
elif command -v python3 &>/dev/null; then
    _ver=$(python3 -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')
    [[ "$_ver" == "3.10" ]] && PYTHON_CMD="python3"
fi

if [[ -z "$PYTHON_CMD" ]]; then
    die "Python 3.10 not found. Options:
  1. conda env:  conda activate ASR
  2. venv:       python3.10 -m venv .venv && source .venv/bin/activate && pip install -r requirements.txt"
fi

PY_VER=$($PYTHON_CMD -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')
info "Python $PY_VER via $PYTHON_CMD"
[[ "$PY_VER" != "3.10" ]] && warn "Python 3.10 required (NumPy 1.23.5 / Pandas 1.5.3 pin). $PY_VER may cause build failures."

# Auto-install missing deps instead of aborting.
if ! $PYTHON_CMD -c "import celery, redis, pydantic_settings, uvicorn" &>/dev/null; then
    info "Missing Python dependencies — installing from requirements.txt..."
    $PYTHON_CMD -m pip install -r requirements.txt || die "pip install failed. Check your venv and requirements.txt."
fi

# ── 2. Node ───────────────────────────────────────────────────────────────────
info "Checking Node..."
command -v node &>/dev/null || die "Node.js not found. Install Node 20.19+, 22.12+, or 24+."

NODE_VER=$(node -v | sed 's/v//')
NODE_MAJOR=$(echo "$NODE_VER" | cut -d. -f1)
NODE_MINOR=$(echo "$NODE_VER" | cut -d. -f2)

# Vite 8 engine requirement: 20.19 || 22.12 || >=24
_node_ok=0
[[ "$NODE_MAJOR" -ge 24 ]]                                  && _node_ok=1
[[ "$NODE_MAJOR" -eq 22 && "$NODE_MINOR" -ge 12 ]]          && _node_ok=1
[[ "$NODE_MAJOR" -eq 20 && "$NODE_MINOR" -ge 19 ]]          && _node_ok=1

if [[ "$_node_ok" -eq 0 ]]; then
    die "Node $NODE_VER is too old. Vite 8 requires 20.19+, 22.12+, or 24+.
  Switch with nvm:  nvm install 22 && nvm use 22"
fi
info "Node $NODE_VER OK"

# ── 3. Redis ──────────────────────────────────────────────────────────────────
command -v redis-server &>/dev/null \
    || die "redis-server not found.  Install:  brew install redis   |   apt install redis-server"

# ── 4. Frontend deps ──────────────────────────────────────────────────────────
if [[ ! -d web/node_modules ]]; then
    info "Installing frontend dependencies..."
    (cd web && npm install) || die "npm install failed"
fi

# ── 5. .env ───────────────────────────────────────────────────────────────────
if [[ ! -f .env ]]; then
    warn ".env not found — copying .env.example. Edit SECRET_KEY and ADMIN_PASSWORD before any real use."
    cp .env.example .env
fi
if grep -q "arclogi-lab-neural-secret-key-2026-default-dev\|REPLACE-ME-RUN-python" .env 2>/dev/null; then
    die "SECRET_KEY is the dev placeholder — refusing to start.
  Generate one: python -c \"import secrets; print(secrets.token_urlsafe(32))\"
  Then edit .env and re-run ./run.sh."
fi
if grep -q "ADMIN_PASSWORD=REPLACE-ME\|ADMIN_PASSWORD=arclogi123" .env 2>/dev/null; then
    die "ADMIN_PASSWORD is the default placeholder — refusing to start.
  Edit .env and pick a strong password before first migration."
fi

# ── 6. Redis startup ──────────────────────────────────────────────────────────
if ! pgrep -x "redis-server" >/dev/null 2>&1; then
    info "Starting Redis..."
    redis-server --daemonize yes >/dev/null 2>&1
    sleep 1
fi

# ── 7. Migrations ─────────────────────────────────────────────────────────────
info "Running database migrations..."
$PYTHON_CMD scripts/migrate_db.py           || die "migrate_db.py failed"
$PYTHON_CMD scripts/migrate_training.py     || die "migrate_training.py failed"
$PYTHON_CMD scripts/migrate_mlops.py        || die "migrate_mlops.py failed"
$PYTHON_CMD scripts/migrate_mlops_v2.py     || die "migrate_mlops_v2.py failed"
$PYTHON_CMD scripts/migrate_user_history.py || die "migrate_user_history.py failed"
$PYTHON_CMD scripts/migrate_tts_multispeaker.py || die "migrate_tts_multispeaker.py failed"
$PYTHON_CMD scripts/migrate_voxcpm.py       || die "migrate_voxcpm.py failed"
$PYTHON_CMD scripts/migrate_api_tokens.py   || die "migrate_api_tokens.py failed"
$PYTHON_CMD scripts/migrate_user_tier.py    || die "migrate_user_tier.py failed"
$PYTHON_CMD scripts/migrate_user_credits.py || die "migrate_user_credits.py failed"
# Billing tier-upgrade requests table — the billing router INSERTs into this
# on the first upgrade submission; without it a fresh deploy 500s (audit H7).
$PYTHON_CMD scripts/migrate_upgrade_requests.py || die "migrate_upgrade_requests.py failed"

info "Seeding model registry..."
if ! $PYTHON_CMD scripts/seed_models.py; then
    warn "seed_models.py failed — /ready will return 503 until weights are placed. See 'Model assets' in README."
fi

# ── 8. Launch services ────────────────────────────────────────────────────────
mkdir -p logs

# On exit (Ctrl-C or SIGTERM) kill all background jobs this shell owns.
cleanup() {
    echo ""
    info "Stopping services..."
    jobs -p | xargs kill 2>/dev/null || true
    wait 2>/dev/null || true
    exit 0
}
trap cleanup SIGINT SIGTERM

# Auto-detect MPS (Apple Silicon GPU). Fall back to 'auto' on other platforms.
DEVICE_SETTING="auto"
if [[ "$(uname)" == "Darwin" ]]; then
    if $PYTHON_CMD -c "import torch; exit(0 if torch.backends.mps.is_available() else 1)" 2>/dev/null; then
        DEVICE_SETTING="mps"
    fi
fi

export REDIS_URL="redis://localhost:6379/0"
export DEVICE="$DEVICE_SETTING"
# Prevents SIGSEGV when Celery forks with ObjC runtime loaded (macOS only).
[[ "$(uname)" == "Darwin" ]] && export OBJC_DISABLE_INITIALIZE_FORK_SAFETY=YES

info "Starting Celery worker    → logs/worker.log"
# -B embeds the beat scheduler in this single local worker so the asr/tts
# worker-ready heartbeats fire and /ready stays green (audit H13). Without it
# the 180s readiness flags expire ~3 min after boot and /ready flips to 503.
$PYTHON_CMD -m celery -A api.celery_worker.celery worker \
    -Q asr_queue,tts_queue,training_queue,celery \
    --loglevel=info --pool=solo -B \
    >logs/worker.log 2>&1 &

info "Starting API (port 8000)  → logs/api.log"
$PYTHON_CMD -m uvicorn api.main:app --host 127.0.0.1 --port 8000 \
    >logs/api.log 2>&1 &

info "Starting frontend (5173)  → logs/frontend.log"
(cd web && npm run dev) >logs/frontend.log 2>&1 &

# ── VoxCPM2 sidecar (optional) ────────────────────────────────────────────────
# Runs in its OWN venv (torch>=2.5) so it never collides with the main app's
# numpy 1.23.5 / Coqui TTS pins. Needs Python 3.10-3.12 (NOT 3.13).
if [[ "$WITH_VOXCPM" -eq 1 ]]; then
    VOX_PY=""
    if [[ -x .venv-voxcpm/bin/python ]]; then VOX_PY=".venv-voxcpm/bin/python"; fi
    if [[ -z "$VOX_PY" ]]; then
        VOX_BOOT=""
        for c in python3.12 python3.11 python3.10; do command -v "$c" &>/dev/null && { VOX_BOOT="$c"; break; }; done
        if [[ -z "$VOX_BOOT" ]]; then
            warn "VoxCPM needs Python 3.10-3.12 (not 3.13). Skipping sidecar."
        else
            info "Creating .venv-voxcpm via $VOX_BOOT (first run downloads torch + ~5GB weights)..."
            "$VOX_BOOT" -m venv .venv-voxcpm && \
                .venv-voxcpm/bin/python -m pip install -q --upgrade pip && \
                .venv-voxcpm/bin/python -m pip install -q -r voxcpm_service/backend-requirements.txt \
                && VOX_PY=".venv-voxcpm/bin/python" \
                || warn "VoxCPM venv setup failed — see the error above. Sidecar skipped."
        fi
    fi
    if [[ -n "$VOX_PY" ]]; then
        # Guard against a second 2B model in memory (two copies ≈ 16GB → OOM):
        # kill any sidecar already bound to 8200 before starting a fresh one.
        pkill -f "voxcpm_service.server:app" 2>/dev/null && sleep 2 || true
        info "Starting VoxCPM sidecar (8200) → logs/voxcpm.log"
        # float16 halves the model's memory (~8GB→~4GB); torch.compile off on MPS/CPU.
        VOXCPM_DTYPE="${VOXCPM_DTYPE:-auto}" VOXCPM_OPTIMIZE=0 PYTORCH_ENABLE_MPS_FALLBACK=1 \
            "$VOX_PY" -m uvicorn voxcpm_service.server:app --host 127.0.0.1 --port 8200 \
            >logs/voxcpm.log 2>&1 &
    fi
fi

echo ""
echo "Services running. Logs in logs/"
echo "  API:      http://localhost:8000"
echo "  Swagger:  http://localhost:8000/api/docs"
echo "  Frontend: http://localhost:5173"
echo "  Ready?    curl -s http://localhost:8000/ready | python3 -m json.tool"
[[ "$WITH_VOXCPM" -eq 1 ]] && echo "  VoxCPM:   http://localhost:8200/health  (warms up the 2B model in background)"
echo ""
echo "Press Ctrl-C to stop all services."
wait
