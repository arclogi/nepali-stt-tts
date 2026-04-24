# Gunj Neural Engine - Agent Guidelines

Welcome, autonomous agent. This project is a repository serving dual machine learning components:
- **ASR**: Wav2Vec2-based Automatic Speech Recognition for the Nepali language.
- **TTS**: VITS-based Text-To-Speech with phonetic rules for Nepali.

When actively working within this project workspace, **you MUST adhere to the following crucial guidelines and historical contexts** to prevent regressions.

---

## 🏗 Version Control & Deployments
- **Primary Branch**: All active development and patching should be made directly to the `main` branch.
- **Azure VM Target**: The production environment is deployed on an Azure VM. 
  - The SSH alias you must use to connect is `nepali-api`. (Always test connections utilizing `ssh nepali-api`).
  - Do NOT deploy the entire repository using blanket syncs if you are modifying UI/code components. Always exclude `asr/model` and `tts/model` to avoid multi-gigabyte uploads over the network.
  - Command: `rsync -avz --exclude 'node_modules' --exclude '.git' --exclude 'web/dist' --exclude 'asr/model' --exclude 'tts/model' ./ nepali-api:/opt/arclogi/app/`

## 🗄 Database & Multiprocessing Architecture Constraints
- **Celery & SQLite Risk**: The backend operates on a unified SQLite database (`arclogi.db`) in WAL-mode, accessed concurrently by FastAPI (Uvicorn) and background workers (Celery).
  - **CRITICAL CONSTRAINT**: SQLite strictly forbids connection objects (or file descriptors) passing across `fork()` system calls. 
  - To counteract this, `api/utils/db.py` uses explicit `os.getpid()` tracking. 
  - **DO NOT** attempt to declare globally persistent SQLAlchemy or SQLite connection objects that evaluate before the Celery worker process boots natively, as doing so will prompt catastrophic `"database disk image is malformed"` or `"Unknown error"` exceptions during runtime.

## 🐳 Docker Orchestration Context
- **Deployment Manifest**: Do NOT use `docker-compose.yml` for production builds (it is deliberately empty/omitted for local rapid deployment isolation). 
- ALWAYS use `docker-compose.vm.yml` when manipulating the server infrastructure.
  - When building the Vue/React applications on the server: The `.vm.yml` script includes a `build` context mapping to `Dockerfile.frontend`. 
  - Ensure the `frontend` container accurately maps ports `80:80` AND `443:443` while mounting the Let's Encrypt certificates array (`/etc/letsencrypt:/etc/letsencrypt:ro`). Failure to do so will induce a `521 Web Server Is Down` state on Cloudflare due to `nginx` panicking from missing SSL bundles.
  - Execution Flow on Server: `docker compose -f docker-compose.vm.yml up -d --build`

## 🎨 UI Framework & Styling Philosophy
- The web dashboard (`web/src`) uses a premium design approach using TailwindCSS and Framer Motion. 
- You MUST utilize predefined design tokens and components (located in `web/src/components/VisualElements.tsx`) such as `NeuralGrid`, `PageTransition`, `ScrollReveal`, or `FloatingOrbs` instead of ad-hoc generic styles. Any UI alterations should feel extremely polished, dynamic, and match the existing "cybernetics-glassmorphism" aesthetic.

## 🗒 Recent Historical Context
- **Fix 1**: Resolved silent database corruption crashes by mapping PID identities to the `SQLiteConnectionPool` logic inside `api/utils/db.py`.
- **Fix 2**: Fixed Cloudflare HTTPS breakage by restoring port `443:443` bindings and let's encrypt volumes to `docker-compose.vm.yml`.
- **Fix 3**: Implemented comprehensive interactive `ApiDocs.tsx` integrated efficiently into the standard user facing platform navigation (`Layout.tsx` footer reference).
