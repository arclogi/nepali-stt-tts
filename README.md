# Arclogi ASR-TTS Neural Engine

A high-performance, self-supervised Nepali Automatic Speech Recognition (ASR) and Text-to-Speech (TTS) platform. Engineered for 60FPS visual fluidity and sub-150ms inference cycles.

---

## 🏗 System Architecture

### **Backend (FastAPI & PyTorch)**
- **Neural Engine**: Powered by `Wav2Vec2-XLSR-53` and `VITS` fine-tuned for Nepali linguistic nuances.
- **Telemetry Layer**: A WebSocket-driven broadcast system (`/ws/telemetry`) providing real-time hardware metrics (GPU/CPU/VRAM).
- **Service Governance**: Centralized settings management with persistent audit logging.
- **Inference Pipeline**: Hardware-accelerated using Apple Silicon MPS (Metal Performance Shaders) or NVIDIA CUDA.

### **Frontend (React & Tailwind v4)**
- **High-Fidelity UI**: Cinematic light-themed interface with hardware-accelerated grid and noise textures.
- **Observability Deck**: Real-time telemetry visualization using Recharts.
- **Micro-interactions**: Physics-based magnetic buttons and parallax depth reveals.
- **State Logic**: Advanced log normalization and deduplication engine for precise audit trails.

---

## 🚀 Execution Guide

### **Prerequisites**
1. **Python 3.10+** (Recommended via Conda environment `ASR`).
2. **Node.js 18+** (For the Vite frontend).
3. **FFmpeg**: Required for robust audio decoding (WebM, OGG, etc.).
4. **Hardware**: Apple Silicon (M1/M2/M3) or NVIDIA GPU for optimal inference.
5. **Redis**: Required for task queue and caching.

### **Environment Setup**

#### 1. Clone and Configure environment
```bash
cp .env.example .env
# Edit .env with your production credentials
# CRITICAL: Change SECRET_KEY and ADMIN_PASSWORD!

2. Install Dependencies

# Python dependencies (use conda for best compatibility)
conda create -n ASR python=3.10 -y
conda activate ASR
pip install -r requirements.txt

# Frontend dependencies
cd web && npm install && cd ..

3. Initialize Database

python scripts/migrate_db.py
python scripts/migrate_training.py
python scripts/migrate_mlops.py

Quick Start (One-Click Boot)

chmod +x run.sh
./run.sh

The frontend records in audio/wav to ensure compatibility with backend engine.

⸻

🔐 Authentication & User Management

First Admin Login
	•	Navigate: http://localhost:5173/login
	•	Email: admin@arclogi.com
	•	Password: Value from .env (default: ChangeMeInProduction123!)
	•	Complete 2FA setup using Google/Microsoft Authenticator.

Roles

Role	Permissions
super_admin	Full access, user management
model_trainer	Training jobs, model promotion
researcher	Analytics, logs
staff	Basic ASR/TTS usage
user	Limited access


⸻

🎯 Using ASR (Speech-to-Text)

Web Interface
	1.	Navigate to http://localhost:5173/dashboard
	2.	Select ASR Engine tab
	3.	Upload audio or record
	4.	Click Transcribe Audio

API Example

TOKEN=$(curl -X POST "http://localhost:8000/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@arclogi.com","password":"YourPassword123!"}' \
  | jq -r '.access_token')

curl -X POST "http://localhost:8000/api/v1/asr/transcribe" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@audio.wav"

ASR Dataset for Nepali: OpenSLR 54￼

⸻

🔊 Using TTS (Text-to-Speech)

Web Interface
	1.	Navigate to http://localhost:5173/dashboard
	2.	Select TTS Engine tab
	3.	Enter Nepali text
	4.	Select voice profile
	5.	Click Synthesize Speech

API Example

curl -X POST "http://localhost:8000/api/v1/tts/synthesize" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "नमस्ते, म नेपाली बोल्न सक्छु",
    "voice": "Kriti-Neural-v1"
  }' \
  --output audio.wav

TTS Dataset for Nepali: OpenSLR 43￼

⸻

📂 Codebase Overview

API Layer (/api)
	•	main.py: Entry point, CORS, WebSocket, router registration.
	•	routers/: ASR, TTS, Admin, MLOps.
	•	services/asr_service.py: 300M parameter ASR loader.
	•	services/telemetry_service.py: Real-time hardware telemetry.

Client Layer (/web)
	•	src/components/VisualElements.tsx: High-performance backgrounds.
	•	src/pages/Admin.tsx: Admin Command Deck.
	•	src/utils/logUtils.ts: Deduplication and log normalization.

Model Artifacts
	•	ASR: asr/model/wav2vec2-xlsr-nepali/final
	•	TTS: tts/model/vits_nepali_female_chars

⸻

🛡 Security & Governance
	•	Two-stage authentication (Password + TOTP)
	•	RBAC for fine-grained permissions
	•	Strict CORS, Rate-limiting, and Swagger authentication
	•	TLS-ready WebSocket communication
	•	Immutable audit trail for admin actions
	•	File validation for uploads (magic byte verification)

⸻

🧪 Testing

pip install pytest pytest-asyncio pytest-cov httpx
pytest --cov=api --cov-report=html
pytest -m security
pytest -m unit
pytest -m slow


⸻

🔧 Troubleshooting
	•	Login/2FA Reset: Python scripts with SQLite + pyotp
	•	Redis Issues: redis-cli ping and redis-server --daemonize yes
	•	Celery Worker: Restart with celery -A api.celery_worker.celery worker --loglevel=info
	•	Model Paths: Check asr/model/ and tts/model/

⸻

📊 API Endpoints

Auth
	•	/api/v1/auth/signup, /login, /verify-2fa, /logout, /heartbeat

ASR
	•	/api/v1/asr/transcribe
	•	/api/v1/asr/status/{job_id}

TTS
	•	/api/v1/tts/synthesize
	•	/api/v1/tts/status/{job_id}

Admin
	•	/api/v1/admin/users, /toggle, /role, /settings, /analytics, /audit-logs, /blocked-ips

MLOps
	•	/api/v1/training/start, /jobs, /job/{id}, /mlops/datasets, /versions/{type}, /versions/{id}/action, /logs/{job_id}

Health
	•	/health, /ready, /ws/telemetry

⸻

© 2026 Arclogi Neural Infrastructure. Bold Innovation. Rigorous Engineering.

