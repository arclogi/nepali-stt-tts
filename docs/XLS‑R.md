# 🎙️ Nepali Speech-to-Text (ASR) with XLS-R

This project implements a high-performance Nepali Speech-to-Text (ASR) system using the XLS-R (Wav2Vec2) transformer
architecture. Integrated into the ArclogiLab ecosystem, it provides robust transcription capabilities with advanced
signal processing and language model decoding.

---

## 🚀 System Architecture

Our ASR implementation goes beyond simple inference, incorporating a production-ready pipeline:

- **FastAPI Backend:** Secure endpoints for audio transcription and job management.  
- **Asynchronous Processing:** Uses Celery to handle long audio files without blocking the main thread.  
- **ML Registry & Hot-swapping:** Allows switching between different model versions (e.g., v1 to v2) without downtime.  
- **Shadow Deployment:** Enables "dark launches" where a new model processes requests in the background to compare performance before a full rollout.  

---

## 🎯 Key Features

- **Voice Activity Detection (VAD):** Uses Silero VAD to automatically detect and extract speech segments, ignoring silence and background noise to improve accuracy and speed.  
- **Language Model Integration (KenLM):** Uses a 3-gram language model (`poem.arpa`) with CTC Decoding (`pyctcdecode`) to correct spelling errors and improve linguistic coherence.  
- **Custom Audio Chain:**  
  - **Bandpass Filter:** Keeps frequencies between 300Hz and 7500Hz, removing low-end rumble and high-end hiss.  
  - **Auto-Resampling:** Automatically converts any input format to 16kHz mono using `soxr_vhq`.  
- **Scientific Fine-tuning:** A built-in training loop that supports resuming from checkpoints and optimizing specifically for Nepali phonetics.  

---

## 🛠️ Technical Stack

- **Model:** XLS-R (Wav2Vec2-Large-XLSR-53 fine-tuned for Nepali).  
- **Core Library:** Transformers, PyTorch.  
- **VAD:** Silero VAD.  
- **Decoder:** `pyctcdecode` with KenLM.  
- **Signal Processing:** `librosa`, `scipy`.  

---

## 🔥 How to Use (API Example)

Transcribe audio by sending a base64-encoded string or a file to the ASR endpoint:

```bash
curl -X POST "https://api.arclogi.lab/api/asr/transcribe" \
     -H "Content-Type: application/json" \
     -d '{
           "audio": "<base64_encoded_wav_data>"
         }'

The system returns the transcription along with a confidence score and latency metrics:

{
  "transcription": "नमस्ते मेरो नाम कृष हो",
  "confidence": 0.9421,
  "latency_ms": 1240
}


⸻

🧩 The “Arclogi” Secret Sauce: Signal Pipeline

Our Wav2Vec2Provider (in api/ml/providers/wav2vec2.py) follows this sequence:
	1.	Ingestion: Raw bytes are saved to a secure temporary buffer and loaded via librosa.
	2.	Bandpass Filtering: A 4th-order Butterworth filter isolates the “speech band” (300Hz–7.5kHz).
	3.	VAD Gating: Silero VAD identifies speech timestamps. Non-speech sections are surgically removed.
	4.	Logit Generation: The XLS-R transformer produces “log-probabilities” for each frame.
	5.	Beam Search Decoding: If a Language Model (.arpa) is available, a beam search is performed to find the most likely sentence structure.

⸻

🎓 Model Training & Fine-tuning

The project includes a production-ready train() method in the provider:
	•	Ground Truth: Requires a line_index.tsv mapping audio filenames to text.
	•	Optimization: Uses AdamW with a standard learning rate of 1e-4.
	•	Hardware Acceleration: Automatically detects and uses cuda (NVIDIA) or mps (Apple Silicon) for fast training.
	•	Artifacts: Saves model weights, tokenizer configs, and vocab files to models/asr/job_<id>/.

⸻

📚 Resources & Credits
	•	Base Model: XLS-R 300M/1B by Meta AI.
	•	Nepali Fine-tuning: Custom trained on Nepali speech datasets.
	•	Infrastructure: ArclogiLab ML Platform.

