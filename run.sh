#!/bin/bash

# Gunj Neural Engine - Local Bootstrap Script (Hardened)

# --- Pre-Flight Checks ---
echo "🔍 Performing Laboratory Pre-Flight Checks..."

# 1. Check Python Version (Target 3.10)
PYTHON_CMD="python3"
if command -v python3.10 &> /dev/null; then
    PYTHON_CMD="python3.10"
fi

PY_VER=$($PYTHON_CMD -c 'import sys; print(f"{sys.version_info.major}.{sys.version_info.minor}")')
echo "🐍 Detected Python: $PY_VER (using $PYTHON_CMD)"

if [[ "$PY_VER" != "3.10" ]]; then
    echo "⚠️  WARNING: Project is optimized for Python 3.10. Current version $PY_VER may have dependency conflicts."
    # We proceed but warn, as some 3.11/3.12 environments might work if dependencies are built
fi

# 2. Check Node Version
if command -v node &> /dev/null; then
    NODE_VER=$(node -v | cut -d'v' -f2)
    NODE_MAJOR=$(echo $NODE_VER | cut -d'.' -f1)
    echo "📦 Detected Node: $NODE_VER"
    if [ "$NODE_MAJOR" -lt 20 ]; then
        echo "❌ ERROR: Node.js 20 or higher is required for the Vite frontend stack."
        exit 1
    fi
else
    echo "❌ ERROR: Node.js not found. Please install Node 20+."
    exit 1
fi

# 3. Check for Redis
if ! command -v redis-server &> /dev/null; then
    echo "❌ ERROR: 'redis-server' not found. Please install it (e.g., 'brew install redis')."
    exit 1
fi

# 4. Check for Node Modules
if [ ! -d "web/node_modules" ]; then
    echo "📦 Initializing Frontend Dependencies..."
    cd web && npm install && cd ..
fi

# 5. Check for Python Modules
$PYTHON_CMD -c "import celery, redis, pydantic_settings, uvicorn" &> /dev/null
if [ $? -ne 0 ]; then
    echo "❌ ERROR: Missing critical Python dependencies. Run:"
    echo "$PYTHON_CMD -m pip install -r requirements.txt"
    exit 1
fi

# --- Initialization ---
echo "🚀 Initializing Gunj Neural Engine Local Environment..."
mkdir -p logs

# 1. Start Redis
if ! pgrep -x "redis-server" > /dev/null; then
    echo "📦 Starting Local Redis Server..."
    redis-server --daemonize yes > /dev/null 2>&1
    sleep 2
else
    echo "✅ Redis Server is operational."
fi

# 2. Database Migration
echo "🗄️ Verifying Gunj Database..."
$PYTHON_CMD scripts/migrate_db.py > /dev/null 2>&1
$PYTHON_CMD scripts/migrate_training.py > /dev/null 2>&1
$PYTHON_CMD scripts/migrate_mlops.py > /dev/null 2>&1
$PYTHON_CMD scripts/migrate_mlops_v2.py > /dev/null 2>&1
$PYTHON_CMD scripts/migrate_user_history.py > /dev/null 2>&1

# --- Launch Services ---

cleanup() {
    echo -e "\n🛑 Terminating Laboratory Services..."
    # Kill all background jobs started by this script
    PIDS=$(jobs -p)
    if [ -n "$PIDS" ]; then
        kill $PIDS > /dev/null 2>&1
    fi
    exit
}

trap cleanup SIGINT SIGTERM

echo "🧠 Launching Neural Workers (ASR, TTS, Training)..."
export REDIS_URL="redis://localhost:6379/0"
export DEVICE="mps" # Force MPS for local MacBook speed
# CRITICAL: Fix for macOS Segmentation Faults (SIGSEGV)
export OBJC_DISABLE_INITIALIZE_FORK_SAFETY=YES

$PYTHON_CMD -m celery -A api.celery_worker.celery worker -Q asr_queue,tts_queue,training_queue,celery --loglevel=info --pool=solo &

echo "🔌 Starting API Gateway..."
$PYTHON_CMD -m uvicorn api.main:app --host 127.0.0.1 --port 8000 &

echo "🖥️ Starting Command Deck..."
cd web
npm run dev &


echo "✨ Laboratory is ACTIVE."
echo "   - Gateway: http://localhost:8000"
echo "   - Command Deck: http://localhost:5173"
wait
