# Arclogi ASR-TTS Neural Engine

A high-performance, self-supervised Nepali Automatic Speech Recognition (ASR) and Text-to-Speech (TTS) platform. Engineered for 60FPS visual fluidity and sub-150ms inference cycles.

---

## 🛠 Recent Stability Improvements (March 2026)
- **TTS Text Normalization**: Fixed a critical `ValueError` in the Nepali text processing pipeline where an empty separator was used in string splitting. Now uses `splitlines()` for robust multi-line handling.
- **Worker Resilience**: Enhanced the Celery `tts_synthesize_task` with null-safety checks. The worker no longer crashes if a synthesis job returns an empty result, ensuring continuous service availability.
- **Hot-Swap Reliability**: Improved the model registry's warm-up and activation sequence to handle edge cases during weight transitions.

---

## 🏗 System Architecture

### **Backend (FastAPI & PyTorch)**
- **Neural Engine**: Powered by `Wav2Vec2-XLSR-53` fine-tuned for Nepali CTC.
- **Telemetry Layer**: A WebSocket-driven broadcast system (`/ws/telemetry`) providing real-time hardware metrics (GPU/CPU/VRAM).
- **Service Governance**: Centralized settings management with persistent audit logging.
- **Inference Pipeline**: Hardware-accelerated using Apple Silicon MPS (Metal Performance Shaders).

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

<<<<<<< Updated upstream
### **Quick Start (One-Click Boot)**
The system includes a unified bootstrapper that synchronizes both services:

```bash
=======
### **Environment Setup**

#### 1. Clone and Configure environment
```bash
# Copy environment template
cp .env.example .env

# Edit .env with your production credentials
# CRITICAL: Change SECRET_KEY and ADMIN_PASSWORD!
```

#### 2. Install Dependencies
```bash
# Python dependencies (use conda for best compatibility)
conda create -n ASR python=3.10 -y
conda activate ASR
pip install -r requirements.txt

# Frontend dependencies
cd web && npm install && cd ..
```

#### 3. Initialize Database
```bash
python scripts/migrate_db.py
python scripts/migrate_training.py
python scripts/migrate_mlops.py
```

### **Quick Start (One-Click Boot)**
The system includes a unified bootstrapper that synchronizes both services:

```bash
>>>>>>> Stashed changes
# 1. Grant execution permissions
chmod +x run.sh

# 2. Start the integrated platform
./run.sh
```

> **Note**: The frontend is optimized to record in `audio/wav` to ensure maximum compatibility with the backend engine even in environments without full FFmpeg support.

### **Manual Start (Professional/Debug Mode)**

**Terminal 1: Neural Backend**
```bash
<<<<<<< Updated upstream
# Active environment and run
uvicorn api.main:app --reload --port 8000
```

**Terminal 2: Pro Workspace (Frontend)**
=======
conda activate ASR
export REDIS_URL="redis://localhost:6379/0"
uvicorn api.main:app --reload --port 8000
```

**Terminal 2: Celery Worker**
```bash
conda activate ASR
export REDIS_URL="redis://localhost:6379/0"
celery -A api.celery_worker.celery worker --loglevel=info --concurrency=1
```

**Terminal 3: Pro Workspace (Frontend)**
>>>>>>> Stashed changes
```bash
cd web
npm run dev
```

<<<<<<< Updated upstream
---

## 📂 Codebase Breakdown

### **1. Management & API Layer (`/api`)**
- `main.py`: The entry point. Handles CORS, WebSocket handshakes, and router registration.
- `routers/`: Controller layer for `ASR`, `TTS`, and `Admin` domains.
- `services/asr_service.py`: Loads the 300M parameter model and manages phonetic decoding.
- `services/telemetry_service.py`: The "heartbeat" of the system. Mock-broadcasts hardware stats and captures administrative actions.

### **2. Client Layer (`/web`)**
- `src/components/VisualElements.tsx`: Contains the high-performance background layers and magnetic physics components.
- `src/pages/Admin.tsx`: The Command Deck. Consumes the WebSocket stream and renders live AreaCharts.
- `src/utils/logUtils.ts`: Implements a standard deduplication strategy to keep system logs clean.

### **3. Model Artifacts (`/asr/model`)**
- `wav2vec2-xlsr-nepali/final`: The production-ready weights and vocabulary files.

---

## 🤝 Sharing the Workspace (For Developers)

If you want to share this project with other developers to run on their machines:

1.  **Compress the Project**: Send the project folder, but ensure you **exclude** the `node_modules` folders to keep the size manageable.
2.  **Model Assets**: Ensure the recipient has the `asr/model` and `tts/model` files. These are the core neural weights and are too large for standard git repositories.
3.  **Deployment**: Instruct the developer to run the following command from the root directory:
    ```bash
    docker-compose up --build
    ```

---

## 🛡 Security & Governance
- **RBAC**: Restricted `/admin` paths for infrastructure management.
- **Audit Trail**: Every toggle (ASR Enable/Disable) is logged with an Admin ID and IP signature.
- **Encrypted Tunnels**: WebSocket communication is designed for TLS wrap in production.

## The folder/file size is too large copy from onedrive all the empty folders content are too large please use onedrive to copy files

---

=======
### **Docker Deployment**
```bash
docker-compose up --build
```

### Access Points

| Service | URL | Description |
|---------|-----|-------------|
| **Frontend** | http://localhost:5173 | Main web interface |
| **Backend API** | http://localhost:8000 | REST API |
| **API Documentation** | http://localhost:8000/api/docs | Swagger UI (requires auth) |
| **Health Check** | http://localhost:8000/health | System health status |
| **Readiness Probe** | http://localhost:8000/ready | Model readiness check |

---

## 📂 Codebase Breakdown

### **1. Management & API Layer (`/api`)**
- `main.py`: The entry point. Handles CORS, WebSocket handshakes, and router registration.
- `routers/`: Controller layer for `ASR`, `TTS`, `Admin`, and `MLOps` domains.
- `services/asr_service.py`: Loads the 300M parameter model and manages phonetic decoding.
- `services/telemetry_service.py`: The "heartbeat" of the system. Broadcasts hardware stats and captures administrative actions.

### **2. Client Layer (`/web`)**
- `src/components/VisualElements.tsx`: Contains the high-performance background layers and magnetic physics components.
- `src/pages/Admin.tsx`: The Command Deck. Consumes the WebSocket stream and renders live AreaCharts.
- `src/utils/logUtils.ts`: Implements a standard deduplication strategy to keep system logs clean.

### **3. Model Artifacts (`/asr/model` & `/tts/model`)**
- `wav2vec2-xlsr-nepali/final`: The production-ready ASR weights and vocabulary files.
- `vits_nepali_female_chars`: The production-ready TTS voice weights.

---

## 🤝 Sharing the Workspace (For Developers)

If you want to share this project with other developers to run on their machines:

1.  **Compress the Project**: Send the project folder, but ensure you **exclude** the `node_modules` and `__pycache__` folders to keep the size manageable.
2.  **Model Assets**: 
    - ⚠️ **CRITICAL**: The folder/file size for model weights is too large for standard git or email. 
    - **OneDrive**: Please use the provided OneDrive link to copy the model files into `asr/model/` and `tts/model/`.
3.  **Deployment**: Instruct the developer to run the following command from the root directory:
    ```bash
    docker-compose up --build
    ```

---

## 🔐 Quick Start: Authentication

### First Login (Admin)

1. **Navigate to:** http://localhost:5173/login

2. **Enter credentials:**
   - Email: `admin@arclogi.com`
   - Password: Value from `.env` (default: `ChangeMeInProduction123!`)

3. **Complete 2FA setup:**
   - Scan QR code with Google Authenticator / Microsoft Authenticator
   - Save the manual secret in a secure location
   - Enter the 6-digit code from your authenticator app
   - Click "Secure Handshake"

4. **Access Admin Dashboard:** http://localhost:5173/admin

### Password Requirements

- ✅ Minimum 8 characters
- ✅ At least one uppercase letter (A-Z)
- ✅ At least one lowercase letter (a-z)
- ✅ At least one number (0-9)
- ✅ At least one special character (!@#$%^&*(),.?":{}|<>)

**Example valid password:** `SecurePass123!`

---

## 👥 User Management

### Creating New Users

**Option 1: Self-Service Signup**
1. Navigate to http://localhost:5173/signup
2. Enter email and password (must meet requirements)
3. Scan QR code and verify with authenticator app
4. Automatic role assignment:
   - `@arclogi.com` emails → `staff` role
   - Other emails → `user` role

**Option 2: Admin Database Creation**
```bash
python -c "
import sqlite3
from api.utils.security import LaboratorySecurity
import pyotp

conn = sqlite3.connect('database/arclogi.db')
email = 'newuser@arclogi.com'
password = 'SecurePassword123!'
role = 'researcher'  # super_admin, model_trainer, researcher, staff

hashed_pw = LaboratorySecurity.hash_password(password)
totp_secret = pyotp.random_base32()

conn.execute('''
    INSERT INTO users (email, password_hash, role, totp_secret, is_active)
    VALUES (?, ?, ?, ?, 1)
''', (email, hashed_pw, role, totp_secret))

conn.commit()
conn.close()

print(f'User created: {email}')
print(f'Role: {role}')
print(f'2FA Secret (give to user): {totp_secret}')
"
```

### Understanding Roles

| Role | Permissions | Use Case |
|------|-------------|----------|
| **super_admin** | Full system access, user management, settings | System administrators |
| **model_trainer** | Training jobs, model promotion, datasets | ML engineers |
| **researcher** | View models, analytics, logs | Researchers, analysts |
| **staff** | Basic access, ASR/TTS usage | Regular staff (@arclogi.com) |
| **user** | Limited access (public features only) | External users |

### Changing User Roles (Admin Dashboard)

1. Navigate to **Admin Dashboard** → **Personnel**
2. Find the user in the table
3. Click the role dropdown and select new role
4. Change is applied immediately

### Activating/Deactivating Users

1. Navigate to **Admin Dashboard** → **Personnel**
2. Click the **Toggle** button next to the user
3. Active → Inactive prevents login
4. Inactive → Active restores access

---

## 🎯 Using ASR (Speech-to-Text)

### Web Interface

1. Navigate to http://localhost:5173/dashboard
2. Select **ASR Engine** tab
3. Upload audio file or record via microphone
4. Click **Transcribe Audio**
5. View and copy transcription result

### API Example

```bash
# Get auth token
TOKEN=$(curl -X POST "http://localhost:8000/api/v1/auth/login" \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@arclogi.com","password":"YourPassword123!"}' \
  | jq -r '.access_token')

# Transcribe audio
curl -X POST "http://localhost:8000/api/v1/asr/transcribe" \
  -H "Authorization: Bearer $TOKEN" \
  -F "file=@audio.wav"

# Check status
curl "http://localhost:8000/api/v1/asr/status/JOB_ID" \
  -H "Authorization: Bearer $TOKEN"
```

---

## 🔊 Using TTS (Text-to-Speech)

### Web Interface

1. Navigate to http://localhost:5173/dashboard
2. Select **TTS Engine** tab
3. Enter Nepali text (max 2000 characters)
4. Select voice profile
5. Click **Synthesize Speech**
6. Play, download, or export audio

### API Example

```bash
# Synthesize speech
curl -X POST "http://localhost:8000/api/v1/tts/synthesize" \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "नमस्ते, म नेपाली बोल्न सक्छु",
    "voice": "Kriti-Neural-v1"
  }' \
  --output audio.wav
```

---

## 📂 Codebase Breakdown

### **1. Management & API Layer (`/api`)**
- `main.py`: The entry point. Handles CORS, WebSocket handshakes, and router registration.
- `routers/`: Controller layer for `ASR`, `TTS`, and `Admin` domains.
- `services/asr_service.py`: Loads the 300M parameter model and manages phonetic decoding.
- `services/telemetry_service.py`: The "heartbeat" of the system. Mock-broadcasts hardware stats and captures administrative actions.

### **2. Client Layer (`/web`)**
- `src/components/VisualElements.tsx`: Contains the high-performance background layers and magnetic physics components.
- `src/pages/Admin.tsx`: The Command Deck. Consumes the WebSocket stream and renders live AreaCharts.
- `src/utils/logUtils.ts`: Implements a standard deduplication strategy to keep system logs clean.

### **3. Model Artifacts (`/asr/model`)**
- `wav2vec2-xlsr-nepali/final`: The production-ready weights and vocabulary files.

---

## 🤝 Sharing the Workspace (For Developers)

If you want to share this project with other developers to run on their machines:

1.  **Compress the Project**: Send the project folder, but ensure you **exclude** the `node_modules` folders to keep the size manageable.
2.  **Model Assets**: Ensure the recipient has the `asr/model` and `tts/model` files. These are the core neural weights and are too large for standard git repositories.
3.  **Deployment**: Instruct the developer to run the following command from the root directory:
    ```bash
    docker-compose up --build
    ```

---

## 🛡 Security & Governance
- **Identity Lockdown**: Mandatory two-stage authentication (Password + TOTP).
- **RBAC (Role-Based Access Control)**: 
  - Restricted `/admin` paths and API endpoints for infrastructure management.
  - Granular permissions for `super_admin`, `model_trainer`, `researcher`, `staff`, and `user`.
- **API Fortress**:
  - **Strict CORS**: Origins configurable via `ALLOWED_ORIGINS` environment variable.
  - **Documentation Lock**: Swagger UI (`/api/docs`) requires Bearer Token authorization.
  - **Rate Limiting**: Configurable per-endpoint rate limits via SlowAPI.
- **Encrypted Tunnels**: 
  - WebSocket communication is designed for TLS wrap in production.
  - Secure heartbeat synchronization for active sessions.
- **Audit Trail**: 
  - Immutable logging of all administrative actions (IP, Timestamp, Diff).
  - Every toggle (ASR Enable/Disable) is logged with an Admin ID and IP signature.
- **File Validation**: Magic byte verification for uploaded audio files.

---

## 🧪 Testing

### Run Test Suite
```bash
# Install test dependencies
pip install pytest pytest-asyncio pytest-cov httpx

# Run all tests
pytest

# Run with coverage
pytest --cov=api --cov-report=html

# Run specific test category
pytest -m security  # Security tests
pytest -m unit      # Unit tests
pytest -m slow      # Slow integration tests
```

### Test Categories
- **Security Tests**: Password hashing, validation, authentication
- **API Tests**: Endpoint functionality, validation, rate limiting
- **Integration Tests**: Full workflow testing (requires Redis + database)

---

## 🔧 Configuration Reference

### Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `SECRET_KEY` | JWT signing key (CHANGE IN PRODUCTION) | `arclogi-lab-neural-secret-key-2026-production` |
| `ADMIN_PASSWORD` | Initial admin password | `ChangeMeInProduction123!` |
| `ALLOWED_ORIGINS` | Comma-separated CORS origins | localhost + *.arclogi.com |
| `REDIS_URL` | Redis connection string | `redis://localhost:6379/0` |
| `DEVICE` | ML device (auto/cpu/cuda/mps) | `auto` |
| `DATABASE_PATH` | SQLite database path | `database/arclogi.db` |

### Feature Flags (via database)
- `asr_enabled` - Enable/disable ASR engine
- `tts_enabled` - Enable/disable TTS engine
- `maintenance_mode` - Global maintenance mode
- `rate_limiting_enabled` - Rate limiting on/off
- `ip_blocking_enabled` - IP blocking on/off
- `file_validation_enabled` - File upload validation

---

## 📊 API Reference

### Authentication

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/auth/signup` | POST | Create new user account |
| `/api/v1/auth/login` | POST | Login (returns 2FA challenge) |
| `/api/v1/auth/verify-2fa` | POST | Verify 2FA token, get access token |
| `/api/v1/auth/logout` | POST | Logout and revoke token |
| `/api/v1/auth/heartbeat` | POST | Session heartbeat sync |

### ASR (Speech-to-Text)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/asr/transcribe` | POST | Transcribe audio file |
| `/api/v1/asr/status/{job_id}` | GET | Get transcription result |

### TTS (Text-to-Speech)

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/tts/synthesize` | POST | Synthesize speech from text |
| `/api/v1/tts/status/{job_id}` | GET | Get synthesized audio |

### Admin

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/admin/users` | GET | List all users |
| `/api/v1/admin/users/{id}/toggle` | POST | Toggle user active status |
| `/api/v1/admin/users/{id}/role` | POST | Change user role |
| `/api/v1/admin/settings` | GET | Get system settings |
| `/api/v1/admin/settings/update` | POST | Update system setting |
| `/api/v1/admin/analytics` | GET | Get system analytics |
| `/api/v1/admin/audit-logs` | GET | Get audit logs |
| `/api/v1/admin/blocked-ips` | GET/POST | Manage blocked IPs |

### MLOps & Training

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/api/v1/training/start` | POST | Start training job |
| `/api/v1/training/jobs` | GET | List training jobs |
| `/api/v1/training/job/{id}` | GET | Get job details |
| `/api/v1/mlops/datasets` | GET | List datasets |
| `/api/v1/mlops/versions/{type}` | GET | List model versions |
| `/api/v1/mlops/versions/{id}/action` | POST | Promote/discard model |
| `/api/v1/mlops/logs/{job_id}` | GET | Get training logs |

### Health & Monitoring

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/health` | GET | Full health check |
| `/ready` | GET | Readiness probe |
| `/ws/telemetry` | WS | Real-time telemetry stream |

---

## 📊 Monitoring & Observability

### Health Endpoints
- `GET /health` - Full health check (database, Redis, models)
- `GET /ready` - Readiness probe (models loaded)

### Telemetry
- WebSocket: `/ws/telemetry` - Real-time system metrics
- Metrics: CPU, memory, GPU, queue depth, request rate, latency

### Logs
- Access logs: `logs/api.log`
- Worker logs: `logs/worker.log`
- Frontend logs: `logs/frontend.log`

---

## 🔧 Troubleshooting

### Cannot Login

**Issue:** "Invalid laboratory credentials"

**Solution:**
```bash
# Reset admin password
python -c "
import sqlite3
from api.utils.security import LaboratorySecurity
conn = sqlite3.connect('database/arclogi.db')
hashed = LaboratorySecurity.hash_password('NewPassword123!')
conn.execute('UPDATE users SET password_hash = ? WHERE email = ?', (hashed, 'admin@arclogi.com'))
conn.commit()
conn.close()
print('Password reset')
"
```

### 2FA Not Working

**Issue:** "Invalid 2FA token"

**Solution:**
```bash
# Reset 2FA secret
python -c "
import sqlite3, pyotp
conn = sqlite3.connect('database/arclogi.db')
new_secret = pyotp.random_base32()
conn.execute('UPDATE users SET totp_secret = ? WHERE email = ?', (new_secret, 'admin@arclogi.com'))
conn.commit()
conn.close()
print(f'New 2FA secret: {new_secret}')
"
```

### Redis Connection Failed

**Solution:**
```bash
# Check Redis
redis-cli ping  # Should return "PONG"

# Start Redis
redis-server --daemonize yes
```

### Celery Worker Not Processing

**Solution:**
```bash
# Restart worker
celery -A api.celery_worker.celery worker --loglevel=info --concurrency=1

# Check queue
celery -A api.celery_worker.celery inspect stats
```

### Model Not Loaded

**Solution:**
```bash
# Check model paths
ls -la asr/model/wav2vec2-xlsr-nepali/final/
ls -la tts/model/vits_nepali_female_chars-*/

# Restart backend
```

---

## 📚 Additional Resources

- **[📘 Complete User Manual](MANUAL.md)** - Detailed guide for all features
- **[🧪 Running Tests](#-testing)** - Test suite documentation
- **[🔧 Configuration Reference](#-configuration-reference)** - Environment variables

---

>>>>>>> Stashed changes
© 2026 Arclogi Neural Infrastructure. *Bold Innovation. Rigorous Engineering.*
