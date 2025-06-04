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

##Pipeline for Wav2vec 2.0

