# Wav2Vec 2.0 Overview

Wav2Vec 2.0 is a self-supervised speech recognition model developed by **Facebook AI** (now Meta). It achieves high performance by learning from raw audio without requiring large labeled datasets. Wav2Vec 2.0 improves over the original Wav2Vec 1.0. The improvements are significant — both in terms of architecture and performance. It was developed to solve the core problem in ASR. 

---

##  What Wav2Vec Introduced

### 🔹 Wav2Vec 1.0 (2019)
- CNN-based encoder
- Learned representations by predicting future context

### 🔹 Wav2Vec 2.0 (2020)
- Raw waveform as input 16kz waveform
- CNN + Transformer architecture
- Masked contrastive learning objective
- Easily fine-tuned on small labeled datasets with CTC loss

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

##  Training Phases

###  Pretraining (Self-Supervised)
- Input: Raw, unlabeled Nepali audio
- Loss: **Contrastive loss** — predict masked units
- Goal: Learn meaningful speech representations

###  Fine-tuning (Supervised)
- Input: Labeled Nepali audio + transcription (both audio and text are required)
- Loss: **CTC (Connectionist Temporal Classification)**
- Goal: Train model to map audio → text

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

##pipieline for Wav2Vec2.0
