# 📚 Nepali Speech Prototype – Reading List

*Curated for the AI/ML Junior – finish **Week 0‑1***

---

## How to use this list

| Priority                 | Symbol | When to read                | Deliverable                           |
| ------------------------ | ------ | --------------------------- | ------------------------------------- |
| **Must‑have**            | 🔴     | Week 0‑1                    | 3‑sentence summary in Slack #guj-dev  |
| **Recommended**          | 🟠     | Week 2‑4 (after core tasks) | 1 bullet takeaway in next weekly demo |
| **Optional / deep‑dive** | 🟢     | Anytime                     | Curiosity!                            |

---

## 1 ▪ Speech‑to‑Text (ASR)

| 🔖 | Title & Link                                                                                                                | Notes                                                                |
| -- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------- |
| 🔴 | *wav2vec 2.0: A Framework for Self‑Supervised Learning of Speech Representations* (Baevski et al., 2020) – arXiv:2006.11477 | Core architecture we fine‑tune. Focus on contrastive loss + masking. |
| 🔴 | *XLS‑R: Large‑Scale Cross‑Lingual Self‑Supervised Models for Speech Representation* (Babu et al., 2021) – arXiv:2111.09296  | Multilingual successor. We're using the 300 M checkpoint.            |
| 🔴 | HuggingFace blog – **Fine‑tune wav2vec2 for ASR with Transformers**                                                         | Hands‑on notebook; follow exactly for Nepali.                        |
| 🟠 | *Wav2Vec2 IndicFineTune* GitHub repo                                                                                        | Example scripts for Indic languages; inspect data prep.              |
| 🟢 | *Speech Augmentation* (Ko et al., Interspeech 2015)                                                                         | Why speed perturbation improves WER.                                 |

## 2 ▪ Text‑to‑Speech (TTS)

| 🔖 | Title & Link                                                                                                                   | Notes                                    |
| -- | ------------------------------------------------------------------------------------------------------------------------------ | ---------------------------------------- |
| 🔴 | *VITS: Conditional Variational Autoencoder with Adversarial Learning for End‑to‑End TTS* (Kim et al., 2021) – arXiv:2106.06103 | Base model (mel + vocoder unified).      |
| 🔴 | Coqui‑TTS docs – **Training VITS on your own language**                                                                        | Step‑by‑step; mirrors our workflow.      |
| 🟠 | *Glow‑TTS* (Kim et al., 2020)                                                                                                  | Useful for understanding flow‑based TTS. |
| 🟢 | Mozilla **Common Voice Nepali** language profile                                                                               | Dataset quirks, audio quality notes.     |

## 3 ▪ Nepali Language & Phonetics

| 🔖 | Resource                                                               | Notes                                        |
| -- | ---------------------------------------------------------------------- | -------------------------------------------- |
| 🔴 | **Nepali Romanization & IPA chart** – Linguistics Association of Nepal | Needed for G2P mapping.                      |
| 🟠 | *Nepali Syllable Structure and Stress* (Yadav, 2000)                   | Helps tune TTS prosody.                      |
| 🟢 | Radio Nepal corpus research (Adhikari et al., 2023)                    | Larger broadcast speech dataset description. |

## 4 ▪ Data Handling & Alignment

| 🔖 | Resource                                      | Notes                         |
| -- | --------------------------------------------- | ----------------------------- |
| 🔴 | Gentle Forced‑Aligner GitHub README           | Usage to obtain word timings. |
| 🟠 | *Montreal Forced Aligner* quick‑start         | Alternative aligner; skim.    |
| 🟢 | *pyannote‑audio* tutorial on silence trimming | For future diarization.       |

## 5 ▪ Backend & DevOps

| 🔖 | Resource                                                        | Notes                                 |
| -- | --------------------------------------------------------------- | ------------------------------------- |
| 🔴 | FastAPI **official tutorial** (pydantic v1)                     | Build /docs and async endpoints.      |
| 🔴 | **Docker best practices** (Docker docs) – especially GPU images | How our containers will run on Azure. |
| 🟠 | *Building Microservices with FastAPI* (TestDriven.io)           | Shows Celery + Redis pattern.         |
| 🟢 | Caddy v2 – automatic HTTPS guide                                | We’ll leverage for TLS.               |

## 6 ▪ Front‑end Audio

| 🔖 | Resource                                                | Notes                           |
| -- | ------------------------------------------------------- | ------------------------------- |
| 🔴 | MDN – **Using the MediaRecorder API**                   | Capture mic audio in browser.   |
| 🟠 | *How to stream audio to a Flask/FastAPI backend* (blog) | Inspiration for real‑time mode. |
| 🟢 | Tone.js docs                                            | Future pitch control demo.      |

## 7 ▪ Tooling & Workflow

| 🔖 | Resource                                     | Notes                                  |
| -- | -------------------------------------------- | -------------------------------------- |
| 🔴 | **GitHub Flow** short guide                  | Branch → PR → review → main.           |
| 🔴 | **Black, Isort, Flake8** docs                | Understand pre‑commit failures.        |
| 🟠 | *Effective Python (2nd ed.)* – Brett Slatkin | Read items 7, 17, 39 for code clarity. |

---

## Completion checklist

* [ ] Posted summaries for all 🔴 items in Teams
* [ ] Completed demo notebook from HuggingFace fine‑tune
* [ ] Ran `gentle_align.py` on 5 sample files
* [ ] Confirmed MediaRecorder works in Chrome & Firefox

> **Tip**: Keep personal notes in `docs/notebook-<yourname>.md` – they help future Junior!
