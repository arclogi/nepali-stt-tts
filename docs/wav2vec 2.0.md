# 🎙️ Wav2Vec 2.0 in ArclogiLab: Transforming Nepali Speech

In ArclogiLab, **Wav2Vec 2.0** acts as the "neural ears" of the system. We use the **XLS-R variant**, a massive multilingual model pre-trained on 436,000 hours of speech, fine-tuned specifically for Nepali.

---

## 🚀 Why Wav2Vec 2.0?

Traditional ASR requires large transcribed datasets. Wav2Vec 2.0 uses **Self-Supervised Learning**, learning the structure of speech from raw audio. This makes it efficient for Nepali, where labeled data is scarce.

### 🌟 Key Features
- **XLS-R Backbone:** `wav2vec2-large-xlsr-53`, optimized for Nepali.  
- **VAD Gating:** Silero VAD removes silence (api/ml/providers/wav2vec2.py).  
- **KenLM Integration:** 3-gram Nepali LM (`poem.arpa`) corrects decoding errors.

---

## 🛠️ Arclogi ASR Stack

The **Wav2Vec2Provider** encapsulates the model in a production-ready service.

### 📦 Requirements
```text
torch >= 1.13.0
transformers          # Hugging Face
librosa               # Audio processing
pyctcdecode           # KenLM support
silero-vad            # Voice Activity Detection


⸻

🔥 First Transcription Example

from api.services.asr_service import asr_service

audio_data = open("nepali_speech.wav", "rb").read()
result = asr_service.transcribe(audio_data)

print(f"Transcription: {result['transcription']}")
print(f"Confidence Score: {result['confidence']}")
print(f"Latency: {result['latency_ms']}ms")


⸻

🎓 Training Workflow

1. Pre-training

Start with XLS-R weights from Facebook AI. Already understands phonetics but not Nepali-specific nuances.

2. Fine-tuning

Train on localized dataset (datasets/uploads/):

python scripts/train_asr.py --dataset nepali_v1 --epochs 15 --lr 1e-4

3. Training Settings
	•	Optimizer: AdamW with weight decay 0.01
	•	Scheduler: Linear warmup
	•	Masking: 65% audio masked (MLM) to enforce contextual learning

⸻

⚙️ Advanced Audio Preprocessing

In api/ml/providers/wav2vec2.py:
	1.	High-Pass Filter: Remove sub-bass (<80Hz)
	2.	Bandpass Filter: Isolate 300Hz–7.5kHz speech
	3.	Normalization: Level audio volume

⸻

🎯 Performance Metrics

Dataset	WER	Context
Common Voice (Nepali)	~12.4%	Diverse accents, clean audio
Arclogi Laboratory Data	~8.2%	Technical/Lab-specific terms
Noisy Environment	~18.5%	Street noise, cafes (improved by VAD)


⸻

🚀 Deployment & MLOps
	•	Hot-swapping: Activate a new model version without downtime.
	•	Shadow Mode: Run a shadow model to compare with production before full deployment.

Developers: Customize the tokenizer or vocabulary (vocab.json) via asr/scripts/audio_processor.py, which maps Devanagari characters to neural tokens.

