# Nepali Speech Prototype – Integration-Ready Roadmap

> **Audience**: Developer (Beginner-friendly) + Core Project Team  
> **Goal**: Deliver a small, integration-ready **Nepali Speech Service** (ASR + TTS) with:  
> – REST API  
> – Embeddable widget  
> – Dockerized backend  
> – Clear documentation for plugging into any other ArcLogi / client site

---

## ▪ 0 — Project Snapshot

| Item | Details |
|------|---------|
| **Prototype window** | **10 weeks** (Week 0 → Week 10 demo) |
| **Primary outputs** | • ASR API • TTS API • Embeddable widget • Docker images • Demo site |
| **Success criteria** | • Working ASR & TTS endpoints • Widget works on any website • Staging deployed |
| **Tech stack** | PyTorch, HF Transformers, Coqui TTS, FastAPI, Docker, React/Vite |

---

## ▪ 1 — High-Level Phases (Gantt-Style View)

```
Week ►     0 1 2 3 4 5 6 7 8 9 10
──────────┬────────────────────────
PH-0 Kick ├─●──────────────────────
PH-1 Data ├─■■■■-------------------
PH-2 ASR  ├────■■■■---------------
PH-3 TTS  ├────────■■■------------
PH-4 API  ├────────────■■---------
PH-5 FE   ├──────────────■■-------
PH-6 QA   ├────────────────■■-----
PH-7 Demo ├──────────────────●----
```

*(● = milestone ■ = active sprint)*

---

## ▪ 2 — Detailed Task Breakdown (Simplified & Beginner-Friendly)

### **Phase 0 — Setup & Planning (Week 0)**

1. **Repository setup**
   - Create folders: `/asr`, `/tts`, `/api`, `/web`, `/docs`
   - Add simple README with instructions such as:
     - `python test.py`

     - `pytest`

2. **Environment**
   - Install Python, venv, PyTorch, FastAPI
   - Push initial commit and verify tests run

**Milestone M0** — Developer can run scripts + tests successfully

---

### **Phase 1 — Data Preparation (Weeks 1–2)**

| # | Task | Output |
|---|------|--------|
| 1 | Download Nepali datasets (Common Voice, OpenSLR) | `raw/` audio + transcripts |
| 2 | Script to generate `manifest.csv` | `clean/manifest.csv` |
| 3 | Create train/val/test splits | `splits/*.csv` |
| 4 | Write small data report | `docs/data_report.md` |

**Milestone M1** — Clean dataset + ready splits

---

### **Phase 2 — ASR MVP (Weeks 3–4)**

**Goal:** Basic ASR working end-to-end.

**Tasks:**
1. Fine-tune wav2vec2-multilingual
2. Implement:
   - `asr/train_asr.py`
   - `asr/eval_asr.py`
   - `asr/infer_asr.py`

3. Example inference:
   - `python infer_asr.py sample.wav`

**Outputs:**
- `asr/model.ckpt`
- WER result summary

**Milestone M2** — ASR outputs intelligible Nepali text

---

### **Phase 3 — TTS MVP (Weeks 4–5)**

**Goal:** Generate Nepali speech from text.

**Tasks:**
1. Use Coqui TTS (VITS model)
2. Implement:
   - `tts/train_tts.py`
   - `tts/synthesize.py`

3. Generate sample audio clips

**Outputs:**
- `tts/model.ckpt`
- `tts/samples/` audio files

**Milestone M3** — TTS generates clear, understandable Nepali speech

---

### **Phase 4 — Backend API (Weeks 6–7)**

**Goal:** Serve ASR & TTS via REST API.

**Endpoints:**
- `POST /asr` → `{ text, confidence }`
- `POST /tts` → `{ audio_url }`

**Tasks:**
1. Build FastAPI backend in `api/main.py`
2. Add validation + error responses
3. Add tests using httpx (`api/tests/`)
4. Add Dockerfile + docker-compose

**Example:**
```
  docker-compose up
```

**Outputs:**
- Running API
- Dockerized backend

**Milestone M4** — API works locally + via Docker

---

### **Phase 5 — Frontend Widget (Weeks 7–8)**

**Goal:** Provide a plug-and-play widget for other sites.

**Tasks:**
1. Build minimal React widget (Vite + TS)
2. Two modes:
   - Speak → Text
   - Text → Voice
3. Build embeddable version:
   - React component or iframe widget
4. Create integration demo page: `web/embed-demo.html`

**Outputs:**
- Widget bundle
- Demo page
- Integration guide in docs

**Milestone M5** — Widget embeds cleanly in any external site

---

### **Phase 6 — Testing & Deployment (Weeks 8–9)**

**Tasks:**
1. Add load testing (k6/locust)
2. Add logging + CORS config
3. Deploy staging version via Docker (Azure/ArcLogi server)

**Outputs:**
- Public staging API
- Load test report

**Milestone M6** — Public staging deployment live

---

### **Phase 7 — Demo & Handover (Week 10)**

**Tasks:**
1. Record short demo video (widget + API)
2. Update README:
   - How to run
   - How to deploy
   - How to embed widget
3. Provide next-step recommendations

**Outputs:**
- Final demo video
- Final docs

**Milestone M7** — Prototype delivered

---

## ▪ 3 — Expected Directory Structure

```
asr/
  train_asr.py
  eval_asr.py
  infer_asr.py
  model.ckpt

tts/
  train_tts.py
  synthesize.py
  model.ckpt

api/
  main.py
  tests/

web/
  src/
  build/
  embed-demo.html

docs/
  data_report.md
  integration_guide.md
```

---

## ▪ 4 — Integration Guide (Summary)

### **API Integration**
Call:
- `POST /asr`
- `POST /tts`

### **Widget Integration**
Embed using:
- React import, or  
- `<iframe src="https://your-domain/widget.html"></iframe>`

### **Deployment**
Use Docker image → deploy to ArcLogi server or client server.

---

## ▪ 5 — Risks & Mitigation

| Risk | Impact | Mitigation |
|------|--------|------------|
| Limited Nepali audio variety | Medium | Add augmentation; collect extra data |
| GPU constraints | High | Prioritize ASR first; use smaller models |
| TTS clarity low | Medium | Use clean single-speaker dataset |
| Browser audio permissions | Low | Require HTTPS origin |

---

## ▪ 6 — After-Prototype Next Steps

- Add punctuation model  
- Better prosody for TTS  
- Dialect support  
- SSML support  
- Convert widget to PWA  

