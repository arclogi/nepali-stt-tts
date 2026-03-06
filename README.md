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

ASR Dataset for Nepali: https://www.openslr.org/54/￼
TTS Dataset for Nepali: https://www.openslr.org/43/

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

Manual Start (Professional/Debug Mode)

Terminal 1: Neural Backend

conda activate ASR
export REDIS_URL="redis://localhost:6379/0"
uvicorn api.main:app --reload --port 8000

Terminal 2: Celery Worker

conda activate ASR
export REDIS_URL="redis://localhost:6379/0"
celery -A api.celery_worker.celery worker --loglevel=info --concurrency=1

Terminal 3: Pro Workspace (Frontend)

cd web
npm run dev

Docker Deployment

docker-compose up --build

Access Points

Service	URL	Description
Frontend	http://localhost:5173	Main web interface
Backend API	http://localhost:8000	REST API
API Documentation	http://localhost:8000/api/docs	Swagger UI (requires auth)
Health Check	http://localhost:8000/health	System health status
Readiness Probe	http://localhost:8000/ready	Model readiness check


⸻

📂 Codebase Breakdown

1. Management & API Layer (/api)
	•	main.py: Entry point, handles CORS, WebSocket handshakes, and router registration.
	•	routers/: Controller layer for ASR, TTS, and Admin domains.
	•	services/asr_service.py: Loads the 300M parameter model and manages phonetic decoding.
	•	services/telemetry_service.py: Broadcasts hardware stats and captures administrative actions.

2. Client Layer (/web)
	•	src/components/VisualElements.tsx: High-performance background layers and magnetic physics components.
	•	src/pages/Admin.tsx: Command Deck. Consumes the WebSocket stream and renders live AreaCharts.
	•	src/utils/logUtils.ts: Deduplication strategy for clean system logs.

3. Model Artifacts (/asr/model & /tts/model)
	•	wav2vec2-xlsr-nepali/final: Production-ready ASR weights and vocabulary files.
	•	vits_nepali_female_chars: Production-ready TTS voice weights.

⸻

🤝 Sharing the Workspace (For Developers)
	1.	Compress the Project: Exclude node_modules and __pycache__ for size.
	2.	Model Assets: Ensure asr/model and tts/model are included.
	3.	Deployment:

docker-compose up --build


⸻

🔐 Authentication

First Login (Admin)
	•	Navigate: http://localhost:5173/login
	•	Email: admin@arclogi.com
	•	Password: From .env (default: ChangeMeInProduction123!)
	•	Complete 2FA setup.

Password Requirements
	•	Minimum 8 characters
	•	At least one uppercase, one lowercase, one number, one special character
Example: SecurePass123!

User Roles

Role	Permissions
super_admin	Full system access
model_trainer	Training jobs, model promotion
researcher	View models, analytics, logs
staff	Basic access, ASR/TTS usage
user	Limited access


⸻

🎯 Using ASR (Speech-to-Text)

Web Interface
	•	Navigate to dashboard → ASR Engine → Upload/Record → Transcribe Audio

API Example

TOKEN=$(curl -X POST "http://localhost:8000/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@arclogi.com","password":"YourPassword123!"}' \
  | jq -r '.access_token')

curl -X POST "http://localhost:8000/api/v1/asr/transcribe" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@audio.wav"

curl "http://localhost:8000/api/v1/asr/status/JOB_ID" \
  -H "Authorization: Bearer $TOKEN"


⸻

🔊 Using TTS (Text-to-Speech)

Web Interface
	•	Dashboard → TTS Engine → Enter Nepali text → Select voice → Synthesize

API Example

curl -X POST "http://localhost:8000/api/v1/tts/synthesize" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "नमस्ते, म नेपाली बोल्न सक्छु",
    "voice": "Kriti-Neural-v1"
  }' \
  --output audio.wav


⸻

🛡 Security & Governance
	•	2FA and password protection
	•	RBAC: Role-based access control
	•	Strict CORS and Rate Limiting
	•	Encrypted WebSocket tunnels
	•	Immutable audit logs
	•	Magic byte validation for uploads

⸻

🧪 Testing

pip install pytest pytest-asyncio pytest-cov httpx
pytest
pytest --cov=api --cov-report=html
pytest -m security  # Security tests
pytest -m unit      # Unit tests
pytest -m slow      # Slow integration tests


⸻

🔧 Environment Variables

Variable	Description	Default
SECRET_KEY	JWT signing key	arclogi-lab-neural-secret-key-2026-production
ADMIN_PASSWORD	Initial admin password	ChangeMeInProduction123!
ALLOWED_ORIGINS	CORS origins	localhost + *.arclogi.com
REDIS_URL	Redis connection string	redis://localhost:6379/0
DEVICE	ML device (auto/cpu/cuda/mps)	auto
DATABASE_PATH	SQLite path	database/arclogi.db

Feature Flags
	•	asr_enabled, tts_enabled, maintenance_mode, rate_limiting_enabled, ip_blocking_enabled, file_validation_enabled

⸻

📊 API Reference

Authentication

Endpoint	Method	Description
/api/v1/auth/signup	POST	Create user
/api/v1/auth/login	POST	Login + 2FA challenge
/api/v1/auth/verify-2fa	POST	Verify 2FA token
/api/v1/auth/logout	POST	Logout

ASR

Endpoint	Method	Description
/api/v1/asr/transcribe	POST	Transcribe audio
/api/v1/asr/status/{job_id}	GET	Get transcription result

TTS

Endpoint	Method	Description
/api/v1/tts/synthesize	POST	Generate speech
/api/v1/tts/status/{job_id}	GET	Check synthesis

Admin & MLOps

Endpoint	Method	Description
/api/v1/admin/users	GET	List users
/api/v1/admin/users/{id}/toggle	POST	Toggle active status
/api/v1/admin/users/{id}/role	POST	Change role
/api/v1/training/start	POST	Start training job
/api/v1/mlops/datasets	GET	List datasets
/api/v1/mlops/versions/{id}/action	POST	Promote/discard model

Health & Telemetry

Endpoint	Method	Description
/health	GET	Full health check
/ready	GET	Readiness probe
/ws/telemetry	WS	Real-time system metrics


⸻

© 2026 Arclogi Neural Infrastructure. Bold Innovation. Rigorous Engineering.
