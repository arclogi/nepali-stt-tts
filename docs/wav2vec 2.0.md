# Wav2Vec 2.0 Overview

Wav2Vec 2.0 is a self-supervised speech recognition model developed by **Facebook AI** (now Meta). It achieves high performance by learning from raw audio without requiring large labeled datasets. Wav2Vec 2.0 improves over the original Wav2Vec 1.0. The improvements are significant — both in terms of architecture and performance. It was developed to solve the core problem in ASR. 

---

##  Key Features

- **Self-supervised pretraining** on unlabeled audio
- **Fine-tuning** on small amounts of labeled data
- **Transformer-based architecture**
- **Language and domain adaptability**

---

## Why Wav2Vec 2.0 for Nepali ASR?

| Challenge in Nepali ASR       | Wav2Vec 2.0 Solution                      |
|-------------------------------|-------------------------------------------|
| Limited transcribed audio     | Learns from **unlabeled raw audio**       |
| Expensive manual annotation   | Needs **very little labeled data**        |
| Lack of large datasets        | Can **fine-tune XLSR-53** multilingual model |
| Dialectal and acoustic variety| Learns **robust representations**         |

---


##  Parameter-Based Model Table

| Model Name                                   | Parameters | Pretrained On             | Fine-tuned On         | Languages Supported        |
|----------------------------------------------|------------|----------------------------|------------------------|----------------------------|
| facebook/wav2vec2-base                       | 95M        | LibriSpeech (100h)         | No                     | English                    |
| facebook/wav2vec2-base-960h                  | 95M        | LibriSpeech (100h)         | Yes (960h)             | English                    |
| facebook/wav2vec2-large                      | 317M       | LibriSpeech (960h)         | No                     | English                    |
| facebook/wav2vec2-large-960h                 | 317M       | LibriSpeech (960h)         | Yes                    | English                    |
| facebook/wav2vec2-large-robust               | 317M       | LibriLight + Multisets     | No                     | English                    |
| facebook/wav2vec2-large-xlsr-53              | 317M       | Multilingual (53 langs)    | No                     | 53 Languages (incl. Nepali)|
| facebook/wav2vec2-large-xlsr-53-cantonese    | 317M       | XLSR-53                    | Yes (Cantonese)        | Cantonese                  |
| PyAnkur/wav2vec2-large-xlsr-nepali           | 317M       | XLSR-53                    | Yes (Common Voice NP)  | Nepali                     |
| LITUO/wav2vec2-large-xlsr-53-nepali          | 317M       | XLSR-53                    | Yes (Nepali)           | Nepali                     |
| jonatasgrosman/wav2vec2-large-xlsr-53-hindi  | 317M       | XLSR-53                    | Yes (Hindi)            | Hindi                      |
| jonatasgrosman/wav2vec2-large-xlsr-53-bengali| 317M       | XLSR-53                    | Yes (Bengali)          | Bengali                    |

---

##  Notes

- All **"large"** models = ~317M parameters.
- "Base" models (~95M) are lighter but less accurate.
- For **Nepali**, models fine-tuned on **XLSR-53** are best.
- XLSR-53 supports multilingual learning and transferability across similar languages.

---

##  Two-Stage Learning Process

### 1. Pretraining (Self-Supervised)
- **Input**: Raw audio (no labels)
- **Goal**: Learn good speech representations
- **Method**: Contrastive loss — predict masked segments from context
- **Data**: Can be Nepali podcasts, YouTube, Common Voice, etc.

### 2. Fine-tuning (Supervised)
- **Input**: Small labeled Nepali dataset
- **Goal**: Train ASR (speech-to-text) head
- **Method**: CTC Loss (Connectionist Temporal Classification)
- **Data**: Common Voice Nepali, your recordings, etc.

---

##  Training Recommendations for Nepali ASR

| Component              | Recommendation                             |
|------------------------|--------------------------------------------|
| Pretrained model       | wav2vec2-large-xlsr-53                     |
| Labeled dataset        | Common Voice Nepali                        |
| Unlabeled data         | YouTube, radio, news podcasts (Nepali)     |
| Fine-tuning framework  | Hugging Face Transformers + Datasets       |
| Decoder                | CTC Greedy or KenLM/Flashlight LM decoder  |
| Evaluation             | Word Error Rate (WER), Character Error Rate|

---
## Wav2Vec 2.0 consists of three main blocks:
Raw Audio (16kHz

↓
[1] Feature Encoder (CNN)

↓
[2] Context Network (Transformer)

↓
[3] Output: Contextualized Representations


---

---

##  [1] Feature Encoder

- **7-layer CNN** stack with increasing strides and channels.
- Converts raw waveform into low-resolution latent features (`z`).
- Each frame represents ~25ms of audio with ~20ms stride.

> Output: Latent representation `z_t`

---

##  [2] Context Network (Transformer)

- A deep stack of **Transformer blocks** (e.g., 12–24 layers).
- Captures **global temporal context** of audio.
- Processes latent `z_t` into `c_t` (contextual representation).

> Output: Contextualized vector `c_t` used for contrastive learning & downstream tasks.

---

##  Pretraining Objective: Contrastive Loss + Masking

Wav2Vec 2.0 learns by solving a **contrastive task**:

### ➤ Step 1: Time-Step Masking

- Randomly **mask ~49%** of `z_t` time steps.
- Replaced with a **learned vector** (not zero).
- Forces model to learn to "fill in" missing acoustic information.

### ➤ Step 2: Quantization

- Non-masked `z_t` values are passed through **Gumbel-Softmax** quantization.
- Discrete codebook representations are used as **positive targets**.

### ➤ Step 3: Contrastive Prediction

- Transformer predicts which **quantized latent** is the **true future representation** from a pool of distractors.
- - The model minimizes:

```text
Contrastive Loss = -log ( exp(sim(c_t, q_t)) / Σ exp(sim(c_t, q_n)) )
```


---

## Summary

Wav2Vec 2.0 is ideal for:
- Low-resource ASR (like Nepali)
- Transfer learning from similar languages (Hindi, Bengali)
- Building robust speech systems with minimal data

---


Demo code fine tuning using transformers


```bash
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
import torch
import soundfile as sf

# Load model and processor
model = Wav2Vec2ForCTC.from_pretrained("PyAnkur/wav2vec2-large-xlsr-nepali")
processor = Wav2Vec2Processor.from_pretrained("PyAnkur/wav2vec2-large-xlsr-nepali")

# Load Nepali audio file
audio_input, sampling_rate = sf.read("nepali_sample.wav") #Make sure nepali_sample.wav is 16kHz mono WAV file

# Preprocess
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
Required dependencies for Wav2vec2 2.0

```bash
python3 -m venv wav2vec-env

source wav2vec-env/bin/activate

pip install -U pip setuptools wheel

pip install transformers datasets

pip install torchaudio librosa soundfile

pip install numpy scipy pandas

pip install tqdm jiwer
```
## Summary of Main Packages

```text

Package	Purpose

transformers-- Load and fine-tune Wav2Vec2 models

dataset-- Handle Nepali audio + text dataset

torch audi0-- Audio reading and processing

librosa-- Audio augmentation, waveform utils

soundfile--	Read/write WAV or FLAC audio

jiwer--	Evaluate WER, CER

pyctcdecode--	Language model decoding (optional)

