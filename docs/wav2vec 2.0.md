##  Project Description: Nepali ASR using Wav2Vec 2.0

This project implements an **Automatic Speech Recognition (ASR)** system for the **Nepali language** using the **Wav2Vec 2.0** architecture. The core objective is to build a robust and accurate ASR pipeline that works well in **low-resource** settings, where large labeled datasets are not readily available.

###  Why Wav2Vec 2.0?

**Wav2Vec 2.0**, developed by Facebook AI (Meta), is a **self-supervised** model that learns directly from raw audio. It is particularly effective in low-resource languages like Nepali due to the following strengths:

- **Learns from unlabeled audio**: Eliminates dependency on massive transcribed datasets.
- **Fine-tunes with small labeled datasets**: Achieves high accuracy with minimal manual effort.
- **Multilingual support via XLSR-53**: Enables transfer learning from related languages such as Hindi or Bengali.
- **Robust against dialectal and acoustic variations**: Learns universal speech features.

---

###  Architecture Overview

The Wav2Vec 2.0 model consists of three key components:

1. **Feature Encoder (CNN)**  
   - Converts raw waveform into low-level latent features (`z_t`).
   - 7-layer convolutional network.

2. **Context Network (Transformer)**  
   - A stack of Transformer layers (e.g., 12-24).
   - Processes latent features into contextualized representations (`c_t`).

3. **Output Projection**  
   - Maps contextual representations to character or token probabilities.
   - Uses **CTC loss** (Connectionist Temporal Classification) for alignment-free training.

---

###  Training Pipeline

#### **Stage 1: Pretraining (Self-Supervised)**
- **Input**: Raw, unlabeled audio (e.g., podcasts, YouTube, Common Voice unannotated).
- **Objective**: Predict masked audio segments using context.
- **Technique**: Contrastive learning with quantization.

#### **Stage 2: Fine-Tuning (Supervised)**
- **Input**: Small labeled Nepali dataset (e.g., Common Voice Nepali).
- **Objective**: Train the model to output transcriptions.
- **Loss Function**: CTC Loss.

---

###  Model and Dataset Used

- **Pretrained Base**: `facebook/wav2vec2-large-xlsr-53`
- **Fine-Tuned Model**: `Strange18/wav2vec2-nepali-asr`
- **Dataset**: [Mozilla Common Voice Nepali](https://commonvoice.mozilla.org/en/datasets)
- **Frameworks**: Hugging Face `transformers`, `datasets`, `torchaudio`

---

### How It Works

1. Audio file (MP3/WAV) is loaded and resampled to **16kHz** mono.
2. Audio is passed through the **processor** to generate input tensors.
3. The fine-tuned **Wav2Vec2 model** outputs logits.
4. The logits are decoded into text using **argmax** or optional language models.
5. Optionally, compute evaluation metrics such as **WER** and **CER**.

---

### Applications

- Voice-based assistants and transcription tools for Nepali speakers.
- Automatic subtitle generation for Nepali videos.
- Voice-driven interfaces in government and education.
- Nepali podcast indexing and voice search.

---

### Evaluation

Metrics used to evaluate transcription quality:

| Metric | Description                       |
|--------|-----------------------------------|
| **WER** | Word Error Rate                   |
| **CER** | Character Error Rate              |
| **BLEU** | (optional) Quality of generated text |

---

###  Setup Instructions

Install all required dependencies using:

```bash
python3 -m venv wav2vec-env
source wav2vec-env/bin/activate
pip install -r requirements.txt
```
## Interface Code
```bash
from transformers import AutoProcessor, AutoModelForCTC
import torch
import torchaudio

# Load audio
waveform, sr = torchaudio.load("your_audio_file.mp3")

# Resample if needed
if sr != 16000:
    waveform = torchaudio.transforms.Resample(sr, 16000)(waveform)
    sr = 16000

# Load pretrained Nepali ASR model
processor = AutoProcessor.from_pretrained("Strange18/wav2vec2-nepali-asr")
model = AutoModelForCTC.from_pretrained("Strange18/wav2vec2-nepali-asr")
model.eval()

# Preprocess
inputs = processor(waveform.squeeze(), sampling_rate=sr, return_tensors="pt", padding=True)

# Predict
with torch.no_grad():
    logits = model(**inputs).logits

# Decode
predicted_ids = torch.argmax(logits, dim=-1)
transcription = processor.batch_decode(predicted_ids)[0]

print("📝 Transcription:", transcription)
```

