# Arclogi ASR-TTS Neural Engine

A high-performance, self-supervised Nepali Automatic Speech Recognition (ASR) and Text-to-Speech (TTS) platform. Engineered for 60FPS visual fluidity and sub-150ms inference cycles.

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

### **Quick Start (One-Click Boot)**
The system includes a unified bootstrapper that synchronizes both services:

```bash
# 1. Grant execution permissions
chmod +x run.sh

# 2. Start the integrated platform
./run.sh
```

> **Note**: The frontend is optimized to record in `audio/wav` to ensure maximum compatibility with the backend engine even in environments without full FFmpeg support.

### **Manual Start (Professional/Debug Mode)**

**Terminal 1: Neural Backend**
```bash
# Active environment and run
uvicorn api.main:app --reload --port 8000
```

**Terminal 2: Pro Workspace (Frontend)**
```bash
cd web
npm run dev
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
- **RBAC**: Restricted `/admin` paths for infrastructure management.
- **Audit Trail**: Every toggle (ASR Enable/Disable) is logged with an Admin ID and IP signature.
- **Encrypted Tunnels**: WebSocket communication is designed for TLS wrap in production.

## The folder/file size is too large copy from onedrive all the empty folders content are too large please use onedrive to copy files

---

© 2026 Arclogi Neural Infrastructure. *Bold Innovation. Rigorous Engineering.*
