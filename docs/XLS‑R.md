# Nepali ASR with Wav2Vec 2.0 (XLS-R)

This repository provides a complete pipeline for fine-tuning Meta's **Wav2Vec 2.0 XLS-R** model for **Nepali automatic speech recognition (ASR)** using Hugging Face Transformers and Common Voice datasets.

---

## 🔍 Overview

Wav2Vec 2.0 XLS-R is a **self-supervised speech representation model** trained on 53 languages. It is highly effective for low-resource languages like Nepali.

### Why Wav2Vec 2.0 for Nepali?

| Challenge in Nepali ASR     | Wav2Vec 2.0 Solution                            |
|-----------------------------|-------------------------------------------------|
| Limited labeled audio       | Learns from unlabeled raw audio                |
| Expensive manual annotation | Requires very little labeled data              |
| Small datasets              | XLS-R is pretrained on 53 multilingual datasets |
| Dialects and accents        | Learns robust, transferable features            |

---

## 🧠 Model Architecture

Wav2Vec 2.0 consists of 3 major components:

1. **Feature Encoder (CNN)** – Extracts latent representations (z) from raw audio.
2. **Context Network (Transformer)** – Processes z into contextualized vectors (c).
3. **Output Layer** – CTC-based decoder maps context vectors to text.

---

## 🔧 Fine-Tuning Setup

This notebook demonstrates:

- Loading pretrained XLS-R Nepali model
- Inference on Nepali speech file
- Decoding transcription using CTC

### Pretrained Model Used

- [`PyAnkur/wav2vec2-large-xlsr-nepali`](https://huggingface.co/PyAnkur/wav2vec2-large-xlsr-nepali)

---

## 📦 Requirements

Install dependencies from `requirements.txt`:

```bash
pip install -r requirements.txt
```

---

## Usage
Place a 16kHz mono WAV file (e.g., nepali_sample.wav) in the project root.

Run the following code:
```bash
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
import torch
import soundfile as sf

# Load model and processor
model = Wav2Vec2ForCTC.from_pretrained("PyAnkur/wav2vec2-large-xlsr-nepali")
processor = Wav2Vec2Processor.from_pretrained("PyAnkur/wav2vec2-large-xlsr-nepali")

# Load and process audio
audio_input, sampling_rate = sf.read("nepali_sample.wav")
inputs = processor(audio_input, sampling_rate=16000, return_tensors="pt", padding=True)

# Predict
with torch.no_grad():
    logits = model(**inputs).logits

# Decode
predicted_ids = torch.argmax(logits, dim=-1)
transcription = processor.batch_decode(predicted_ids)[0]
print("📝 Transcription:", transcription)
```
---

## Resources
Common Voice Nepali

Wav2Vec 2.0 Paper

XLS-R (Multilingual Wav2Vec)

## Acknowledgements
Developed using:

-Hugging Face Transformers

-PyTorch

-Mozilla Common Voice Dataset

