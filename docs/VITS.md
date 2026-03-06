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
- **Inference:** Coqui TTS Synthesizer core.  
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
           "voice": "Kriti-Neural-v1",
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

⚙️ Post-Processing Pipeline

To ensure the synthesized voice sounds human and professional, we apply a multi-stage audio chain:
	1.	Normalization: Leveling the raw model output.
	2.	High-Pass Filter: 5th-order Butterworth filter to remove sub-bass rumble.
	3.	High-Frequency Exciter: 2nd-order high-pass + tanh saturation to add “air” to the voice.
	4.	Soft Limiter: Final 10% gain boost with tanh clipping for a warm, analog feel.

⸻

🎓 Model Versions

The project currently utilizes a fine-tuned Nepali female voice:
	•	Identifier: vits_nepali_female_chars
	•	Trained On: High-quality studio recordings of Nepali female speech.
	•	Location: tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000/

⸻

📚 Development & Training

If you wish to fine-tune the model further:
	1.	Dataset: Upload Nepali audio/transcript pairs via the DatasetManagement.tsx component.
	2.	Training: Use api/ml/training_manager.py which triggers a Celery training task.
	3.	Deployment: Once trained, activate the new version via the Admin Dashboard to trigger a hot-swap.

