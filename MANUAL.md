# ArclogiLab Detailed User Manual

## Complete Guide to Using the Arclogi ASR-TTS Platform

---

## Table of Contents

1. [Getting Started](#getting-started)
2. [Installation & Setup](#installation--setup)
3. [Authentication Guide](#authentication-guide)
4. [Admin Dashboard Guide](#admin-dashboard-guide)
5. [User Management](#user-management)
6. [ASR (Speech-to-Text) Usage](#asr-speech-to-text-usage)
7. [TTS (Text-to-Speech) Usage](#tts-text-to-speech-usage)
8. [MLOps & Model Training](#mlops--model-training)
9. [API Reference](#api-reference)
10. [Troubleshooting](#troubleshooting)
11. [Security Best Practices](#security-best-practices)

---

## Getting Started

### What is ArclogiLab?

ArclogiLab is a production-grade Nepali Automatic Speech Recognition (ASR) and Text-to-Speech (TTS) platform built with:

- **Backend**: FastAPI + Celery + Redis + PyTorch
- **Frontend**: React 19 + TypeScript + Vite + TailwindCSS
- **ML Models**: Wav2Vec2-XLSR (ASR) + VITS (TTS)
- **Database**: SQLite + Redis

### System Requirements

| Component | Minimum | Recommended |
|-----------|---------|-------------|
| **CPU** | 4 cores | 8+ cores |
| **RAM** | 8 GB | 16+ GB |
| **Storage** | 10 GB | 20+ GB SSD |
| **GPU** | Optional | NVIDIA (8GB+) or Apple Silicon |
| **Python** | 3.10 | 3.10+ |
| **Node.js** | 18 | 20+ |

---

## Installation & Setup

### Step 1: Clone and Configure

```bash
# Navigate to project directory
cd /path/to/ArclogiLab

# Copy environment template
cp .env.example .env
```

### Step 2: Configure Environment

Edit `.env` file with your production credentials:

```bash
# CRITICAL: Change these values!
SECRET_KEY=your-super-secret-key-generate-with-python
ADMIN_PASSWORD=YourSecurePassword123!

# Optional: Configure for production domain
ALLOWED_ORIGINS=https://your-domain.com
```

**Generate a secure SECRET_KEY:**
```bash
python -c "import secrets; print(secrets.token_urlsafe(32))"
```

### Step 3: Install Dependencies

#### Using Conda (Recommended)

```bash
# Create and activate conda environment
conda create -n ASR python=3.10 -y
conda activate ASR

# Install Python dependencies
pip install -r requirements.txt
```

#### Install Frontend Dependencies

```bash
cd web
npm install
cd ..
```

### Step 4: Initialize Database

```bash
# Run all database migrations
python scripts/migrate_db.py
python scripts/migrate_training.py
python scripts/migrate_mlops.py
```

### Step 5: Start Redis

```bash
# macOS (with Homebrew)
brew install redis
redis-server --daemonize yes

# Linux
sudo systemctl start redis

# Docker
docker run -d -p 6379:6379 redis:alpine
```

### Step 6: Start the Application

#### Option A: Quick Start (All-in-One)

```bash
chmod +x run.sh
./run.sh
```

#### Option B: Manual Start (Separate Terminals)

**Terminal 1 - Backend API:**
```bash
conda activate ASR
export REDIS_URL="redis://localhost:6379/0"
uvicorn api.main:app --host 0.0.0.0 --port 8000
```

**Terminal 2 - Celery Worker:**
```bash
conda activate ASR
export REDIS_URL="redis://localhost:6379/0"
celery -A api.celery_worker.celery worker --loglevel=info --concurrency=1
```

**Terminal 3 - Frontend:**
```bash
cd web
npm run dev
```

#### Option C: Docker Deployment

```bash
docker-compose up --build
```

### Step 7: Access the Application

In a **Docker** environment, all services are proxied through port 80. In **Manual** mode, the services run on their respective ports.

| Service | Docker/Production | Manual Development |
|---------|-------------------|--------------------|
| **Frontend** | http://localhost | http://localhost:5173 |
| **Backend API** | http://localhost/api/v1 | http://localhost:8000/api/v1 |
| **API Docs** | http://localhost/api/docs | http://localhost:8000/api/docs |
| **Health Check** | http://localhost/health | http://localhost:8000/health |
| **Telemetry** | ws://localhost/ws/telemetry | ws://localhost:8000/ws/telemetry |

---

## Authentication Guide

### First-Time Admin Login

1. **Navigate to the login page:**
   - Open browser: http://localhost (or localhost:5173 in dev)
   - Click "Sign In" or navigate to `/login`

2. **Enter default credentials:**
   - **Email:** `admin@arclogi.com`
   - **Password:** The value you set in `.env` (default: `arclogi123`)

3. **Complete 2FA Setup (First Login Only):**

   After entering credentials, you'll see a QR code:
   
   a. **Scan QR Code:**
      - Open Google Authenticator, Microsoft Authenticator, or any TOTP app
      - Scan the QR code displayed on screen
   
   b. **Save Manual Secret:**
      - Copy the manual secret shown below the QR code
      - Store it in a secure location (password manager)
      - This is your backup if you lose your device
   
   c. **Enter Verification Code:**
      - Open your authenticator app
      - Enter the 6-digit code for "ArcLogi Lab"
      - Click "Secure Handshake"

4. **Access Admin Dashboard:**
   - After successful 2FA verification, you'll be redirected to `/admin`
   - Your session token is stored in browser localStorage

### Password Requirements

When creating new passwords, ensure they meet these requirements:

- ✅ Minimum 8 characters
- ✅ At least one uppercase letter (A-Z)
- ✅ At least one lowercase letter (a-z)
- ✅ At least one number (0-9)
- ✅ At least one special character (!@#$%^&*(),.?":{}|<>)

**Valid Examples:**
- `SecurePass123!`
- `MyP@ssw0rd2026`
- `ArclogiLab#1`

**Invalid Examples:**
- `password` (no uppercase, digit, special)
- `ALLUPPERCASE1!` (no lowercase)
- `Short1!` (less than 8 characters)

### Session Management

- **Session Duration:** 8 hours (480 minutes)
- **Heartbeat:** Automatic sync every 30 seconds
- **Logout:** Click "Terminate Session" in admin sidebar
- **Token Revocation:** Logout immediately invalidates your token

### Recovering Lost 2FA

If you lose access to your authenticator app:

1. **Database Reset (Admin Only):**
   ```bash
   python -c "
   import sqlite3
   import pyotp
   
   conn = sqlite3.connect('database/arclogi.db')
   email = 'your-email@arclogi.com'
   
   # Generate new secret
   new_secret = pyotp.random_base32()
   
   # Update database
   conn.execute('UPDATE users SET totp_secret = ? WHERE email = ?', (new_secret, email))
   conn.commit()
   conn.close()
   
   print(f'New 2FA secret: {new_secret}')
   "
   ```

2. **Re-scan QR Code:**
   - Log in with your credentials
   - You'll be prompted to set up 2FA again
   - Scan the new QR code

---

## Admin Dashboard Guide

### Accessing the Admin Dashboard

1. **Login** with your credentials at http://localhost:5173/login
2. **Navigate** to http://localhost:5173/admin
3. **Verify role** - Only `super_admin`, `model_trainer`, `researcher`, and `staff` can access

### Dashboard Sections

#### 1. Telemetry (Default View)

Real-time system monitoring:

| Metric | Description |
|--------|-------------|
| **Process Load** | CPU usage percentage |
| **VRAM Usage** | GPU memory usage (if available) |
| **Memory Usage** | System RAM usage |
| **Inference Queue** | Pending tasks in Celery |
| **Requests/sec** | Current request throughput |
| **Avg Latency** | Average response time (ms) |

**Visual Components:**
- **Area Chart:** Historical telemetry data (last 30 data points)
- **Status Indicator:** "Neural Link Active" (green) or "Offline" (orange)

#### 2. Personnel (User Management)

View and manage all registered users:

**Actions Available:**
- **Toggle User Status:** Activate/deactivate user accounts
- **Change Role:** Modify user permissions
- **View Details:** Email, role, creation date, last login

**User Table Columns:**
| Column | Description |
|--------|-------------|
| Email | User's email address |
| Role | Current permission level |
| Status | Active (green) / Inactive (red) |
| Created | Account creation date |
| Actions | Toggle / Role change buttons |

#### 3. Neural Training (MLOps)

Start and monitor model training jobs:

**Training Configuration:**
1. **Target Architecture:** Select `ASR` or `TTS`
2. **Dataset Path:** Server path to training data
3. **Training Epochs:** 10-200 (slider control)
4. **Start Training:** Click "Initialize Training Sequence"

**Live Training Telemetry:**
- Real-time log stream from training process
- Epoch progress with loss values
- Learning rate information

**Model Registry:**
- View candidate models from completed training
- **Promote:** Set model as production (hot-swap)
- **Discard:** Remove candidate model

**Active Training Jobs:**
- Progress bar showing epoch completion
- Current loss value
- Job status (training/completed/failed)
- Click to view live logs

#### 4. ASR Engine

View registered ASR models:

| Column | Description |
|--------|-------------|
| Name | Model name (e.g., "XLSR-53 Nepali") |
| Version | Model version |
| WER | Word Error Rate |
| CER | Character Error Rate |
| Dataset | Training data source |
| Parameters | Model size (e.g., "300M") |
| Status | Active/Inactive |

#### 5. TTS Engine

View registered TTS models:

| Column | Description |
|--------|-------------|
| Name | Model name (e.g., "Kriti-Neural-v1") |
| Type | Architecture (e.g., "VITS") |
| Parameters | Model size |
| Status | Active/Inactive |

#### 6. Analytics

System-wide metrics and statistics:

**Key Metrics:**
- **Requests Today:** Total API requests
- **Avg WER:** Average Word Error Rate (ASR models)
- **Avg Latency:** Mean response time (ms)
- **Success Rate:** Percentage of successful requests
- **Active Users:** Current active sessions

**Traffic Data:**
- Hourly request distribution (last 24 hours)
- Bar chart visualization

#### 7. System Logs

View application logs:

**Log Levels:**
- INFO (blue)
- WARNING (orange)
- ERROR (red)

**Log Information:**
- Timestamp
- Module/Component
- Message
- Metadata (JSON)

#### 8. Security

Security configuration and audit:

**Governance Toggles:**
- ASR Engine Enabled/Disabled
- TTS Engine Enabled/Disabled
- Maintenance Mode
- Rate Limiting
- IP Blocking
- File Validation

**Audit Logs:**
- Admin actions (who changed what)
- Old value → New value
- IP address
- Timestamp

**IP Blocking:**
- View blocked IPs
- Block new IP (with reason)
- Unblock IP

#### 9. System

Global system settings:

Same as Security section but focused on operational settings rather than security policies.

---

## User Management

### Understanding Roles

ArclogiLab uses role-based access control (RBAC):

| Role | Permissions | Use Case |
|------|-------------|----------|
| **super_admin** | Full system access, user management, settings | System administrators |
| **model_trainer** | Training jobs, model promotion, datasets | ML engineers |
| **researcher** | View models, analytics, logs | Researchers, analysts |
| **staff** | Basic access, ASR/TTS usage | Regular staff (@arclogi.com) |
| **user** | Limited access (public features only) | External users |

### Creating New Users

#### Method 1: Self-Service Signup

1. **Navigate to Signup:**
   - Go to http://localhost:5173/signup

2. **Enter Details:**
   - **Email:** User's email address
   - **Password:** Must meet complexity requirements

3. **Complete 2FA Setup:**
   - Scan QR code with authenticator app
   - Enter verification code

4. **Automatic Role Assignment:**
   - `@arclogi.com` emails → `staff` role
   - Other emails → `user` role

#### Method 2: Admin Creation (Database)

```bash
python -c "
import sqlite3
from api.utils.security import LaboratorySecurity
import pyotp

conn = sqlite3.connect('database/arclogi.db')

# User details
email = 'newuser@arclogi.com'
password = 'SecurePassword123!'
role = 'researcher'  # super_admin, model_trainer, researcher, staff

# Hash password
hashed_pw = LaboratorySecurity.hash_password(password)

# Generate 2FA secret
totp_secret = pyotp.random_base32()

# Insert user
conn.execute('''
    INSERT INTO users (email, password_hash, role, totp_secret, is_active)
    VALUES (?, ?, ?, ?, 1)
''', (email, hashed_pw, role, totp_secret))

conn.commit()

# Get the secret for user setup
print(f'User created: {email}')
print(f'Role: {role}')
print(f'2FA Secret: {totp_secret}')
print('Provide this secret to the user for 2FA setup')

conn.close()
"
```

### Changing User Roles

#### Via Admin Dashboard

1. **Navigate to Personnel:**
   - Click "Personnel" in admin sidebar

2. **Find User:**
   - Locate user in the table

3. **Change Role:**
   - Click role dropdown
   - Select new role: `super_admin`, `model_trainer`, `researcher`, `staff`
   - Change is applied immediately

#### Via Database

```bash
python -c "
import sqlite3

conn = sqlite3.connect('database/arclogi.db')

email = 'user@arclogi.com'
new_role = 'model_trainer'

conn.execute('UPDATE users SET role = ? WHERE email = ?', (new_role, email))
conn.commit()
conn.close()

print(f'Role updated: {email} → {new_role}')
"
```

### Activating/Deactivating Users

#### Via Admin Dashboard

1. **Navigate to Personnel**
2. **Click Toggle Button** next to user
3. **Status Changes:**
   - Active → Inactive (user cannot login)
   - Inactive → Active (user can login)

#### Via Database

```bash
python -c "
import sqlite3

conn = sqlite3.connect('database/arclogi.db')

email = 'user@arclogi.com'
is_active = 0  # 1 = active, 0 = inactive

conn.execute('UPDATE users SET is_active = ? WHERE email = ?', (is_active, email))
conn.commit()
conn.close()

status = 'activated' if is_active else 'deactivated'
print(f'User {status}: {email}')
"
```

### Blocking Users

To completely block a user:

1. **Deactivate Account:**
   - Set `is_active = 0` in users table

2. **Block IP (Optional):**
   - Navigate to Security → IP Blocking
   - Click "Block IP"
   - Enter user's IP address
   - Provide reason

3. **Revoke Active Sessions:**
   - User sessions will expire naturally (8 hours)
   - Or manually clear `user_sessions` table:
   ```bash
   python -c "
   import sqlite3
   conn = sqlite3.connect('database/arclogi.db')
   email = 'blocked@arclogi.com'
   conn.execute('UPDATE user_sessions SET is_active = 0 WHERE user_email = ?', (email,))
   conn.commit()
   conn.close()
   "
   ```

---

## ASR (Speech-to-Text) Usage

### Using the Web Interface

1. **Navigate to Dashboard:**
   - Go to http://localhost:5173/dashboard

2. **Select ASR Engine Tab**

3. **Upload Audio:**
   - **File Upload:** Click "Choose file" and select audio file
   - **Microphone:** Click "Use Microphone" to record directly

4. **Supported Formats:**
   - WAV (recommended)
   - MP3
   - FLAC
   - OGG
   - M4A

5. **File Limits:**
   - Maximum size: 10 MB
   - Guest limit: 5 requests per IP (2 hour window)
   - Authenticated users: Unlimited

6. **Transcribe:**
   - Click "Transcribe Audio"
   - Wait for processing (typically 100-500ms)
   - View transcription result

7. **Export Results:**
   - **Copy:** Click copy icon to copy transcription
   - **Download:** (If available) Download as text file

### Using the API

#### Endpoint: `POST /api/v1/asr/transcribe`

**Request:**
```bash
curl -X POST "http://localhost:8000/api/v1/asr/transcribe" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -F "file=@audio.wav"
```

**Response:**
```json
{
  "status": "enqueued",
  "job_id": "abc123-def456"
}
```

#### Check Status: `GET /api/v1/asr/status/{job_id}`

```bash
curl "http://localhost:8000/api/v1/asr/status/abc123-def456"
```

**Response (Processing):**
```json
{
  "job_id": "abc123-def456",
  "status": "PENDING"
}
```

**Response (Complete):**
```json
{
  "job_id": "abc123-def456",
  "status": "SUCCESS",
  "result": {
    "transcription": "नेपाल दक्षिण एशियामा अवस्थित एक सुन्दर देश हो",
    "confidence": 0.95,
    "latency_ms": 234
  }
}
```

### Python Client Example

```python
import requests
import base64

# Authentication
login_response = requests.post("http://localhost:8000/api/v1/auth/login", json={
    "email": "admin@arclogi.com",
    "password": "YourPassword123!"
})
token = login_response.json()["access_token"]

headers = {"Authorization": f"Bearer {token}"}

# Transcribe file
with open("audio.wav", "rb") as f:
    files = {"file": f}
    response = requests.post(
        "http://localhost:8000/api/v1/asr/transcribe",
        headers=headers,
        files=files
    )

job_id = response.json()["job_id"]

# Poll for result
import time
while True:
    status_response = requests.get(
        f"http://localhost:8000/api/v1/asr/status/{job_id}",
        headers=headers
    )
    result = status_response.json()
    
    if result["status"] == "SUCCESS":
        print(f"Transcription: {result['result']['transcription']}")
        print(f"Confidence: {result['result']['confidence']}")
        break
    elif result["status"] == "FAILURE":
        print(f"Error: {result.get('error', 'Unknown')}")
        break
    
    time.sleep(1)
```

---

## TTS (Text-to-Speech) Usage

### Using the Web Interface

1. **Navigate to Dashboard:**
   - Go to http://localhost:5173/dashboard

2. **Select TTS Engine Tab**

3. **Enter Text:**
   - Type or paste Nepali text in the input box
   - Maximum length: 2000 characters
   - Default sample text provided

4. **Select Voice:**
   - **Kriti-Neural-v1:** Female voice (default)
   - **Deep-Voice-v2:** Male voice (if available)

5. **Synthesize:**
   - Click "Synthesize Speech"
   - Wait for processing (typically 200-800ms)

6. **Playback & Export:**
   - **Play:** Audio plays automatically
   - **Play/Pause:** Control playback
   - **Download:** Download as WAV file
   - **Seek:** Scrub through audio timeline

### Using the API

#### Endpoint: `POST /api/v1/tts/synthesize`

**Request:**
```bash
curl -X POST "http://localhost:8000/api/v1/tts/synthesize" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "text": "नेपाल दक्षिण एशियामा अवस्थित एक सुन्दर देश हो",
    "voice": "Kriti-Neural-v1",
    "tempo": 1.0,
    "pitch": 0.0
  }'
```

**Response:**
```json
{
  "status": "enqueued",
  "job_id": "xyz789-abc123"
}
```

#### Check Status: `GET /api/v1/tts/status/{job_id}`

```bash
curl "http://localhost:8000/api/v1/tts/status/xyz789-abc123" \
  --output audio.wav
```

**Response Headers:**
- `X-Latency-MS`: Processing time in milliseconds
- `X-Sample-Rate`: Audio sample rate (e.g., 22050)
- `Content-Type`: audio/wav

### Python Client Example

```python
import requests
import base64

# Authentication
login_response = requests.post("http://localhost:8000/api/v1/auth/login", json={
    "email": "admin@arclogi.com",
    "password": "YourPassword123!"
})
token = login_response.json()["access_token"]

headers = {"Authorization": f"Bearer {token}"}

# Synthesize speech
response = requests.post(
    "http://localhost:8000/api/v1/tts/synthesize",
    headers=headers,
    json={
        "text": "नमस्ते, म नेपाली बोल्न सक्छु",
        "voice": "Kriti-Neural-v1",
        "tempo": 1.0,
        "pitch": 0.0
    }
)

job_id = response.json()["job_id"]

# Poll for result
import time
while True:
    status_response = requests.get(
        f"http://localhost:8000/api/v1/tts/status/{job_id}",
        headers=headers
    )
    
    if status_response.status_code == 200:
        # Audio data returned
        with open("output.wav", "wb") as f:
            f.write(status_response.content)
        print("Audio saved to output.wav")
        break
    elif status_response.json()["status"] == "FAILURE":
        print(f"Error: {status_response.json().get('error', 'Unknown')}")
        break
    
    time.sleep(1)
```

### Text Normalization

The TTS engine automatically normalizes Nepali text:

**Digit Conversion:**
- `१` → `एक`
- `२` → `दुई`
- `1` → `एक`
- `2` → `दुई`

**Acronym Expansion:**
- `API` → `एपिआई`
- `TTS` → `टीटीएस`
- `Lab` → `ल्याब`

**Pause Handling:**
- Newlines automatically converted to pauses (।)
- Missing punctuation added for natural speech

---

## MLOps & Model Training

### Starting a Training Job

#### Via Admin Dashboard

1. **Navigate to Neural Training:**
   - Click "Neural Training" in admin sidebar
   - Requires `model_trainer` or `super_admin` role

2. **Configure Training:**
   - **Target Architecture:** Select ASR or TTS
   - **Dataset Path:** Server path (e.g., `/data/datasets/nepali_common_voice`)
   - **Epochs:** Adjust slider (10-200)

3. **Start Training:**
   - Click "Initialize Training Sequence"
   - Job is queued in Celery
   - Job appears in "Active Training Jobs"

#### Via API

**Endpoint: `POST /api/v1/training/start`**

```bash
curl -X POST "http://localhost:8000/api/v1/training/start" \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "model_type": "asr",
    "dataset_path": "/data/datasets/nepali_common_voice",
    "epochs": 50
  }'
```

**Response:**
```json
{
  "status": "queued",
  "job_id": "train-abc123",
  "message": "Initializing ASR training sequence."
}
```

### Monitoring Training

#### Live Logs

1. **Select Job:**
   - Click on any active training job
   - Log stream appears in "Live Training Telemetry"

2. **Log Output:**
   ```
   [10:30:45] TRAIN: Starting Job train-abc123 [ASR]
   [10:30:46] Epoch 1/50 | Loss: 2.3456 | LR: 0.0002
   [10:30:47] Epoch 2/50 | Loss: 2.1234 | LR: 0.0002
   ...
   [10:35:00] TRAIN: Sequence Complete. Candidate v1.2.3-candidate registered
   ```

#### Job Status

**Endpoint: `GET /api/v1/training/job/{job_id}`**

```bash
curl "http://localhost:8000/api/v1/training/job/train-abc123" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
{
  "id": "train-abc123",
  "model_type": "asr",
  "status": "training",
  "current_epoch": 25,
  "total_epochs": 50,
  "current_loss": 1.2345,
  "created_by": "admin@arclogi.com"
}
```

### Model Promotion

After training completes, a candidate model is registered:

1. **View Candidates:**
   - Navigate to Neural Training
   - Scroll to "Model Registry (Candidates)"

2. **Promote to Production:**
   - Click "Promote" on desired candidate
   - Current production model is archived
   - New model becomes active (hot-swap)
   - No service restart required

3. **Discard Candidate:**
   - Click "Discard" to remove candidate
   - Model marked as discarded in registry

### Model Versioning

**Endpoint: `GET /api/v1/mlops/versions/{model_type}`**

```bash
curl "http://localhost:8000/api/v1/mlops/versions/asr" \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
[
  {
    "id": "model-uuid-123",
    "model_type": "asr",
    "version_tag": "v1.2.3-candidate",
    "metrics": {
      "wer": 0.0987,
      "loss": 0.8765
    },
    "is_active": true,
    "status": "production"
  }
]
```

---

## API Reference

### Authentication Endpoints

#### POST `/api/v1/auth/signup`
Create new user account

**Request:**
```json
{
  "email": "user@example.com",
  "password": "SecurePass123!"
}
```

**Response:**
```json
{
  "status": "success",
  "qr_code": "data:image/png;base64,...",
  "manual_secret": "ABCDEF234567"
}
```

#### POST `/api/v1/auth/login`
Login (Step 1 of 2)

**Request:**
```json
{
  "email": "admin@arclogi.com",
  "password": "YourPassword123!"
}
```

**Response:**
```json
{
  "status": "pending_2fa",
  "message": "Step 1 verified. Provide 2FA token."
}
```

#### POST `/api/v1/auth/verify-2fa`
Complete 2FA verification

**Request:**
```json
{
  "email": "admin@arclogi.com",
  "token": "123456"
}
```

**Response:**
```json
{
  "status": "success",
  "access_token": "eyJhbGciOiJIUzI1NiIs...",
  "role": "super_admin"
}
```

#### POST `/api/v1/auth/logout`
Logout and revoke token

**Request:**
```
Authorization: Bearer YOUR_TOKEN
```

**Response:**
```json
{
  "status": "success",
  "message": "Session terminated"
}
```

### ASR Endpoints

#### POST `/api/v1/asr/transcribe`
Transcribe audio file

**Request:** `multipart/form-data`
- `file`: Audio file (WAV, MP3, FLAC, OGG, M4A)

**Response:**
```json
{
  "status": "enqueued",
  "job_id": "asr-job-123"
}
```

#### GET `/api/v1/asr/status/{job_id}`
Get transcription result

**Response:**
```json
{
  "job_id": "asr-job-123",
  "status": "SUCCESS",
  "result": {
    "transcription": "नेपाली पाठ",
    "confidence": 0.95,
    "latency_ms": 234
  }
}
```

#### POST `/api/v1/asr/export-srt`
Export Transcription to SRT format

**Request:**
```json
{
  "transcription": "नेपाली पाठ",
  "duration": 5.0
}
```

**Response:** `text/plain` (SRT file download)

### TTS Endpoints

#### POST `/api/v1/tts/synthesize`
Synthesize speech

**Request:**
```json
{
  "text": "नेपाली पाठ",
  "voice": "Kriti-Neural-v1",
  "tempo": 1.0,
  "pitch": 0.0
}
```

**Response:** `audio/wav` (binary)

### Admin Endpoints

#### GET `/api/v1/admin/users`
List all users (super_admin only)

#### POST `/api/v1/admin/users/{user_id}/toggle`
Toggle user active status

#### POST `/api/v1/admin/users/{user_id}/role?role={role}`
Change user role

#### GET `/api/v1/admin/settings`
Get system settings

#### POST `/api/v1/admin/settings/update`
Update system setting

**Request:**
```json
{
  "key": "asr_enabled",
  "value": true
}
```

#### GET `/api/v1/admin/analytics`
Get system analytics

#### GET `/api/v1/admin/audit-logs`
Get audit logs (super_admin, model_trainer)

### Health Endpoints

#### GET `/health`
Full health check

**Response:**
```json
{
  "status": "healthy",
  "timestamp": 1708707600,
  "checks": {
    "database": "ok",
    "redis": "ok",
    "asr_model": "loaded",
    "tts_model": "loaded"
  }
}
```

#### GET `/ready`
Readiness probe

**Response:**
```json
{
  "status": "ready"
}
```

---

## Troubleshooting

### Common Issues

#### 1. Cannot Login - "Invalid laboratory credentials"

**Causes:**
- Incorrect password
- User doesn't exist
- Account inactive

**Solutions:**
```bash
# Check if user exists
python -c "
import sqlite3
conn = sqlite3.connect('database/arclogi.db')
user = conn.execute('SELECT * FROM users WHERE email = ?', ('admin@arclogi.com',)).fetchone()
print('User exists:', user is not None)
print('Active:', user['is_active'] if user else 'N/A')
conn.close()
"

# Reset password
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

#### 2. 2FA Not Working - "Invalid 2FA token"

**Causes:**
- Time sync issue between device and server
- Wrong secret used
- Token expired (30-second window)

**Solutions:**
```bash
# Check server time
date

# Reset 2FA secret (see User Management section)
# Ensure device time is synchronized
```

#### 3. Redis Connection Failed

**Symptoms:**
- "Redis GET failed" errors
- Rate limiting not working
- Celery tasks not processing

**Solutions:**
```bash
# Check Redis status
redis-cli ping  # Should return "PONG"

# Start Redis
redis-server --daemonize yes

# Check Redis logs
tail -f /var/log/redis/redis.log
```

#### 4. Model Not Loaded

**Symptoms:**
- "ASR Model not loaded" errors
- TTS synthesis fails

**Solutions:**
```bash
# Check model paths exist
ls -la asr/model/wav2vec2-xlsr-nepali/final/
ls -la tts/model/vits_nepali_female_chars-*/

# Restart backend to reload models
# Check logs for loading errors
tail -f logs/api.log
```

#### 5. Celery Worker Not Processing Tasks

**Symptoms:**
- Tasks stay in "PENDING" status
- No worker logs appearing

**Solutions:**
```bash
# Check worker is running
ps aux | grep celery

# Restart worker
celery -A api.celery_worker.celery worker --loglevel=info --concurrency=1

# Check Redis connection
celery -A api.celery_worker.celery inspect ping

# View worker queue
celery -A api.celery_worker.celery inspect stats
```

#### 6. Frontend Cannot Connect to Backend

**Symptoms:**
- "Network Error" in browser console
- CORS errors

**Solutions:**
```bash
# Check backend is running
curl http://localhost:8000/health

# Check CORS configuration
# Ensure ALLOWED_ORIGINS includes frontend URL
# For development: http://localhost:5173

# Check frontend API config
cat web/src/utils/config.ts
```

#### 7. Database Locked

**Symptoms:**
- "database is locked" errors
- Slow queries

**Solutions:**
```bash
# Check WAL mode
sqlite3 database/arclogi.db "PRAGMA journal_mode;"

# Should return "wal"
# If not, the connection pool should handle it

# Kill any stuck processes
pkill -f "python.*api.main"
pkill -f "celery"

# Restart services
```

#### 8. Out of Memory

**Symptoms:**
- Worker crashes during model loading
- OOM killer terminates processes

**Solutions:**
```bash
# Reduce model concurrency
# Edit celery_worker.py: --concurrency=1

# Add swap space (Linux)
sudo fallocate -l 4G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile

# Monitor memory usage
htop
```

### Log Locations

| Log Type | Location |
|----------|----------|
| API Logs | `logs/api.log` |
| Worker Logs | `logs/worker.log` |
| Frontend Logs | `logs/frontend.log` |
| System Logs | Database table `system_logs` |
| Audit Logs | Database table `audit_logs` |

### Getting Help

1. **Check Logs:**
   ```bash
   tail -f logs/api.log
   tail -f logs/worker.log
   ```

2. **Enable Debug Mode:**
   ```bash
   # Edit api/utils/logger.py
   logging.basicConfig(level=logging.DEBUG)
   ```

3. **Health Check:**
   ```bash
   curl http://localhost:8000/health
   ```

4. **Test Database:**
   ```bash
   sqlite3 database/arclogi.db "SELECT COUNT(*) FROM users;"
   ```

---

## Security Best Practices

### Production Deployment

#### 1. Environment Variables

```bash
# NEVER commit .env to git
# Use secrets management in production

# Generate strong SECRET_KEY
python -c "import secrets; print(secrets.token_urlsafe(32))"

# Use strong ADMIN_PASSWORD
# Minimum 16 characters, mix of all character types
```

#### 2. HTTPS Configuration

```bash
# Use reverse proxy (nginx) with SSL
# Update ALLOWED_ORIGINS to HTTPS URLs
ALLOWED_ORIGINS=https://your-domain.com

# Update frontend config
VITE_API_PROTOCOL=https
VITE_WS_PROTOCOL=wss
```

#### 3. Database Security

```bash
# Set proper file permissions
chmod 640 database/arclogi.db
chown www-data:www-data database/arclogi.db

# Regular backups
sqlite3 database/arclogi.db ".backup 'backups/arclogi-$(date +%Y%m%d).db'"
```

#### 4. Network Security

```bash
# Firewall rules (ufw example)
ufw allow 80/tcp    # HTTP (redirect to HTTPS)
ufw allow 443/tcp   # HTTPS
ufw allow 22/tcp    # SSH (restrict to known IPs)
ufw enable

# Block direct access to backend
# Only allow nginx → backend communication
```

#### 5. Rate Limiting

Default rate limits are configured. Adjust in code if needed:

```python
# api/routers/auth.py
@limiter.limit("5/minute")  # Login attempts
@limiter.limit("3/minute")  # Signup

# api/main.py
@limiter.limit("10/minute")  # WebSocket connections
```

#### 6. Monitoring

```bash
# Set up log aggregation
# Forward logs to centralized system

# Monitor health endpoint
curl -f http://localhost:8000/health || alert

# Monitor Redis queue
redis-cli llen celery  # Alert if > 100
```

#### 7. Regular Maintenance

```bash
# Clean old logs (automated via Celery beat)
# Runs daily at midnight

# Clean old sessions
sqlite3 database/arclogi.db "DELETE FROM user_sessions WHERE last_heartbeat < datetime('now', '-7 days');"

# Update dependencies
pip install --upgrade -r requirements.txt
npm update -C web
```

#### 8. Backup Strategy

```bash
#!/bin/bash
# backup.sh

DATE=$(date +%Y%m%d_%H%M%S)

# Backup database
sqlite3 database/arclogi.db ".backup 'backups/db_${DATE}.db'"

# Backup model files
tar -czf "backups/models_${DATE}.tar.gz" asr/model/ tts/model/

# Backup configuration
cp .env "backups/env_${DATE}"

# Keep only last 7 days
find backups/ -mtime +7 -delete
```

---

## Appendix

### A. Default Credentials

| Role | Email | Password |
|------|-------|----------|
| Admin | admin@arclogi.com | Set via ADMIN_PASSWORD env var |

**⚠️ Change immediately after first login!**

### B. Port Reference

| Service | Port | Protocol |
|---------|------|----------|
| Frontend (dev) | 5173 | HTTP |
| Backend API | 8000 | HTTP |
| Redis | 6379 | TCP |
| Frontend (prod) | 80 | HTTP/HTTPS |

### C. File Structure

```
ArclogiLab/
├── api/                    # Backend API
│   ├── routers/           # API endpoints
│   ├── services/          # Business logic
│   ├── utils/             # Utilities
│   └── main.py            # Entry point
├── web/                    # Frontend
│   ├── src/
│   │   ├── pages/         # React pages
│   │   ├── components/    # Reusable components
│   │   └── utils/         # Utilities
│   └── package.json
├── asr/                    # ASR models
├── tts/                    # TTS models
├── database/               # SQLite database
├── scripts/                # Migration scripts
├── logs/                   # Log files
├── .env                    # Environment (DO NOT COMMIT)
├── .env.example            # Environment template
├── requirements.txt        # Python dependencies
└── docker-compose.yml      # Docker configuration
```

### D. Keyboard Shortcuts

| Action | Shortcut |
|--------|----------|
| Open Admin Dashboard | `/admin` (URL) |
| Open Dashboard | `/dashboard` (URL) |
| Logout | Click "Terminate Session" |

### E. Support

For issues and feature requests, contact:
- **Email:** info@arclogi.com
- **GitHub:** https://github.com/arclogi

---

**© 2026 Arclogi Pvt. Ltd. Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE.md). Commercial use needs a separate license.**
