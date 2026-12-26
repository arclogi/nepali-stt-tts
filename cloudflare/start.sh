#!/usr/bin/env bash
# Runs the API, its two inference workers and Redis. If any of them dies the
# container exits, so the next request starts a clean one.
set -euo pipefail

# api/utils/config.py has built-in defaults for these; never fall back to them.
: "${DATABASE_URL:?Set DATABASE_URL}"
: "${SECRET_KEY:?Set SECRET_KEY}"

threads="${INFERENCE_THREADS:-$(nproc)}"
export OMP_NUM_THREADS="$threads" MKL_NUM_THREADS="$threads"

trap 'trap - TERM INT; kill 0; wait' TERM INT

if [[ -z "${REDIS_URL:-}" ]]; then
    export REDIS_URL=redis://127.0.0.1:6379/0
    redis-server --bind 127.0.0.1 --save "" --appendonly no \
        --maxmemory 512mb --maxmemory-policy noeviction --loglevel warning &
    until redis-cli ping >/dev/null 2>&1; do sleep 0.1; done
fi

python cloudflare/preflight.py

uvicorn api.main:app --host 0.0.0.0 --port 8000 --workers "${API_WORKERS:-1}" --no-proxy-headers &

# --pool=solo keeps one copy of each model. The default prefork pool loads it
# in the parent (preload) and again in every child.
celery -A api.celery_worker.celery worker -n asr@%h -Q asr_queue --pool=solo --loglevel=info &
celery -A api.celery_worker.celery worker -n tts@%h -Q tts_queue,celery --pool=solo --loglevel=info &
celery -A api.celery_worker.celery beat --schedule=/tmp/celerybeat-schedule --pidfile= --loglevel=warning &

wait -n || true
echo "A Gunj process exited; stopping the container." >&2
trap - TERM INT
kill 0
