#!/bin/bash

<<<<<<< Updated upstream
# Aggressive cleanup of all related processes
echo "Force-terminating all uvicorn, vite, and node processes..."
pkill -9 -f uvicorn
pkill -9 -f vite
pkill -9 -f "npm run dev"
pkill -9 -f "node"

# Specific port cleanup
lsof -ti:8000 | xargs kill -9 2>/dev/null
lsof -ti:5173 | xargs kill -9 2>/dev/null
lsof -ti:5174 | xargs kill -9 2>/dev/null
=======
# ArcLogi Lab - Local Bootstrap Script (Hardened)
>>>>>>> Stashed changes

# --- Pre-Flight Checks ---
echo "🔍 Performing Laboratory Pre-Flight Checks..."

<<<<<<< Updated upstream
# Start Backend
echo "Starting Backend..."
/opt/anaconda3/envs/ASR/bin/python -m uvicorn api.main:app --reload --port 8000 &
BACKEND_PID=$!

# Wait for backend to potentially start
sleep 3

# Start Frontend
echo "Starting Frontend..."
cd web
npm run dev &
FRONTEND_PID=$!

echo "--------------------------------------------------"
echo "Arclogi ASR-TTS System Initialized"
echo "--------------------------------------------------"
echo "MAIN ENTRY (UI):    http://localhost:5173"
echo "API ENDPOINT:       http://localhost:8000"
echo "--------------------------------------------------"
echo "Auto-launching default browser..."
open http://localhost:5173 2>/dev/null || echo "Please open http://localhost:5173 manually."

# Trap SIGINT (Ctrl+C) to kill background processes
trap "kill $BACKEND_PID $FRONTEND_PID; exit" SIGINT

wait $BACKEND_PID $FRONTEND_PID
=======
# Check for Redis
if ! command -v redis-server &> /dev/null; then
    echo "❌ ERROR: 'redis-server' not found. Please install it (e.g., 'brew install redis')."
    exit 1
fi

# Check for Node Modules
if [ ! -d "web/node_modules" ]; then
    echo "📦 Initializing Frontend Dependencies..."
    cd web && npm install && cd ..
fi

# Check for Python Modules (Quick Check)
python3 -c "import celery, redis, pydantic_settings" &> /dev/null
if [ $? -ne 0 ]; then
    echo "❌ ERROR: Missing Python dependencies. Run:"
    echo "pip install celery redis pydantic-settings psutil slowapi python-jose[cryptography] pyotp qrcode"
    exit 1
fi

# --- Initialization ---
echo "🚀 Initializing ArcLogi Lab Local Environment..."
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
echo "🗄️ Verifying Laboratory Database..."
python3 scripts/migrate_db.py > /dev/null 2>&1
python3 scripts/migrate_training.py > /dev/null 2>&1
python3 scripts/migrate_mlops.py > /dev/null 2>&1
python3 scripts/migrate_mlops_v2.py > /dev/null 2>&1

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
python3 -m celery -A api.celery_worker.celery worker -Q asr_queue,tts_queue,training_queue,celery --loglevel=info --concurrency=2 &

echo "🔌 Starting API Gateway..."
python3 -m uvicorn api.main:app --host 127.0.0.1 --port 8000 --log-level info &

echo "🖥️ Starting Command Deck..."
cd web
npm run dev &

echo "✨ Laboratory is ACTIVE."
echo "   - Gateway: http://localhost:8000"
echo "   - Command Deck: http://localhost:5173"
wait
>>>>>>> Stashed changes
