# 🇳🇵 Nepali Speech Prototype – गूँज (Gūnj)

An end-to-end **Nepali speech-to-text (ASR)** and **text-to-speech (TTS)** prototype, powered by modern deep learning models. Developed by ArcLogi, this 10-week sprint aims to prove that high-quality Nepali speech tech is possible and production-ready.

---

## 🎯 Goals

- ✅ Train robust Nepali **ASR** using Wav2Vec 2.0
- ✅ Build natural-sounding **TTS** with VITS (Coqui TTS)
- ✅ Serve both through a REST API + single-page React web demo

---

## 📦 Tech Stack

| Area       | Tools                                         |
|------------|-----------------------------------------------|
| ASR        | `wav2vec2-xlsr-300m` via 🤗 Transformers       |
| TTS        | Coqui TTS / VITS                              |
| Alignment  | Montreal Forced Aligner (MFA)                 |
| Backend    | FastAPI, Celery, Redis, Docker Compose        |
| Frontend   | Vite + React + TypeScript + Tailwind CSS      |
| Hosting    | Azure Container Apps, GitHub Actions CI/CD    |

---

## 🗂️ Repo Layout

```

nepali-stt-tts/
├── asr/        # Wav2Vec 2.0 fine-tuning
├── tts/        # VITS voice training & inference
├── api/        # FastAPI backend (ASR + TTS endpoints)
├── web/        # React SPA for interactive demo
├── data/       # Dataset (cleaned, aligned, manifest files)
├── docs/       # Roadmaps, design notes, research summaries
└── scripts/    # Helper scripts & notebooks

```

---

## 🚀 Current Phase

We're in active development toward a working MVP:

- ✅ Week 0–3: Dataset cleaning, forced alignment with MFA  
- 🟡 Week 4–6: ASR fine-tuning (WER target ≤ 15%)  
- 🔜 Week 6–7: TTS training + synthesis latency testing  
- 🔜 Week 8–10: Full stack integration + public demo  

📈 Full roadmap: [`docs/roadmap.md`](docs/roadmap.md)


---

## 🤝 Contributing

We welcome researchers, linguists, and developers interested in Nepali language tech. Please open issues or PRs!

---


> “गूँज” aims to make Nepali voice tech accessible, open, and scalable for all.
```

