#!/bin/bash
echo "Initializing Arclogi High-Performance Environment..."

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

echo "Starting Arclogi ASR-TTS System..."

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
