#!/bin/bash
echo "Initializing Arclogi High-Performance Environment..."

# --- Safer cleanup: only kill processes started by previous runs using specific ports ---
echo "Cleaning up any existing processes on ports 8000, 5173, 5174..."
lsof -ti:8000 2>/dev/null | xargs -r kill 2>/dev/null
lsof -ti:5173 2>/dev/null | xargs -r kill 2>/dev/null
lsof -ti:5174 2>/dev/null | xargs -r kill 2>/dev/null

echo "Starting Arclogi ASR-TTS System..."

# --- Start Backend ---
echo "Starting Backend..."
/opt/anaconda3/envs/ASR/bin/python -m uvicorn api.main:app --reload --port 8000 &
BACKEND_PID=$!

# Give backend time to start
sleep 3

# --- Start Frontend ---
echo "Starting Frontend..."
cd web
npm run dev &
FRONTEND_PID=$!
cd ..

echo "--------------------------------------------------"
echo "Arclogi ASR-TTS System Initialized"
echo "--------------------------------------------------"
echo "MAIN ENTRY (UI):    http://localhost:5173"
echo "API ENDPOINT:       http://localhost:8000"
echo "--------------------------------------------------"

# Auto-launch browser if possible
open http://localhost:5173 2>/dev/null || echo "Please open http://localhost:5173 manually."

# --- Trap SIGINT (Ctrl+C) to gracefully kill only these processes ---
trap "echo 'Shutting down...'; kill $BACKEND_PID $FRONTEND_PID 2>/dev/null; exit" SIGINT

# Wait for background processes
wait $BACKEND_PID $FRONTEND_PID
