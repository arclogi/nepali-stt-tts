# ✦ 🎤 Nepali Text-to-Speech (TTS) with VITS

This project implements a production-grade Nepali Text-to-Speech (TTS) system using VITS (Variational Inference
Text-to-Speech). It is integrated into the ArclogiLab ecosystem, providing high-quality, natural-sounding Nepali
speech synthesis through a scalable asynchronous architecture.

---

## 🚀 System Architecture

Unlike simple standalone scripts, our implementation is built for high availability and performance:

- **FastAPI Layer:** Provides a secure REST API (`/api/tts/synthesize`) with built-in rate limiting and identity verification.  
- **Asynchronous Processing:** Uses Celery with Redis to handle synthesis tasks in the background, preventing API timeouts for long texts.  
- **Neural Registry:** Supports Hot-swapping of model weights and Shadow Deployment, allowing testing of new model versions in parallel without impacting users.  
- **ML Provider Pattern:** Uses a specialized `VITSProvider` that abstracts the complexity of torch and TTS libraries.

---

## 🎯 Key Features

- **Native Nepali Support:** Deeply optimized for the Devanagari script and Nepali linguistic nuances.  
- **Advanced Normalization:**  
  - Converts numbers to words (e.g., `१२३ → एक सय तेइस`).  
  - Translates common technical acronyms (e.g., `API → एपिआई`, `AI → एआई`).  
  - Automatically handles punctuation, ensuring sentences end with the correct "।" (Purna Biram).  
- **Pro Audio Post-Processing:**  
  - **High-Pass Filtering:** Removes low-end mud below 80Hz.  
  - **Exciter/Saturation:** Adds high-frequency harmonics for crisp, "expensive" sounding voices.  
  - **Dynamic Range Control:** Uses soft-clipping (tanh) to prevent digital distortion.  
- **Voice Customization:** Supports real-time adjustment of Pitch and Tempo (Speed) using `librosa`.  

---

## 🛠️ Technical Stack

- **Model:** VITS (Variational Inference Text-to-Speech).  
- **Inference:** Coqui TTS — VITS multi-speaker, driven via `synthesis()` with a speaker id.  
- **Audio Processing:** `librosa`, `scipy`, and `soundfile`.  
- **Backend:** Python 3.10+, FastAPI, Celery, Redis, SQLite (for model metadata).  

---

## 🔥 How to Use (API Example)

You can synthesize Nepali speech by sending a POST request to the API:

```bash
curl -X POST "https://api.arclogi.lab/api/tts/synthesize" \
     -H "Content-Type: application/json" \
     -d '{
           "text": "नमस्ते, अर्कोलोजी ल्याबमा तपाईंलाई स्वागत छ।",
           "voice": "Sita",
           "tempo": 1.0,
           "pitch": 0.0
         }'

The system returns a job_id. You can then poll the status to get the final .wav audio:

curl "https://api.arclogi.lab/api/tts/status/<job_id>"


⸻

🧩 The “Arclogi” Secret Sauce: Normalization

Our VITSProvider includes a sophisticated normalization pipeline in api/ml/providers/vits.py:

Component	Function
Acronym Map	Handles “IT” talk (e.g., SMS → एसएमएस).
Digit Map	Converts Devanagari and Latin digits into spoken words.
Nukta Fixer	Normalizes characters like ड़ to ड for better phoneme matching.
Sanitizer	Strips unsupported characters to prevent model crashes.


⸻

⚙️ Synthesis Pipeline

The multi-speaker model is driven directly through Coqui's `synthesis()` with the
trained speaker id. Per request:
	1.	Normalization: Acronyms → Nepali, digits → words, nukta cleanup, sanitize to the 83-token Devanagari set.
	2.	Sentence stitching: Text is split on । ॥ ! ? and each sentence is synthesized separately, then joined with 0.35 s of silence. The model was trained on single-sentence clips, so per-sentence synthesis keeps prosody in-distribution and natural — a whole paragraph in one pass degrades naturalness.
	3.	Inference Tuning: per-voice — `_VOICE_TUNING` in `vits.py` holds length_scale / noise_scale / noise_scale_dp for each speaker, so one voice can be retuned without affecting the others. RNG is pinned (seed 1337) so a given (text, voice) renders consistently.
	4.	Peak Normalization: Output is peak-normalized to 0.95 to prevent clipping after concatenation. Optional pitch shift (librosa) and tempo (length_scale) honour UI controls.

⸻

🎓 Model: arclogi-vits-v1 (Multi-Speaker)

The project uses a multi-speaker Nepali VITS model:
	•	Identifier: arclogi-vits-v1
	•	Architecture: VITS multi-speaker, character-level Devanagari, ~86M parameters, 22.05 kHz mono
	•	Trained On: 6 Nepali speakers (~3.4 h read speech — OpenSLR SLR43, an MFD studio set, Mozilla SC Chitwan, and clustered Common Voice ne-NP)
	•	Voices exposed: 4 production voices — Sita & Gita (female), Bibek & Prakash (male)
	•	Location: tts/model/vits_nepali_multispeaker/ (model.pth, config.json, speakers.json, speaker_names.json, nepali_characters.json)
	•	Speaker ids map to trained embedding rows in model.pth and must not be renamed or reordered.

⸻

📚 Development & Training

If you wish to fine-tune the model further:
	1.	Dataset: Upload Nepali audio/transcript pairs via the DatasetManagement.tsx component.
	2.	Training: Use api/ml/training_manager.py which triggers a Celery training task.
	3.	Deployment: Once trained, activate the new version via the Admin Dashboard to trigger a hot-swap.

