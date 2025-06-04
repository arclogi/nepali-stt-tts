#  Using XLS-R 300M: Multilingual Successor of Wav2Vec 2.0

We are going to use **XLS-R 300M**, the **multilingual successor** to Wav2Vec 2.0 — ideal for our **Nepali ASR project**.

---
##  Why XLS-R 300M Is Ideal for our Project

-  Pretrained on **Nepali audio** (from Common Voice, BABEL, etc.)
-  Shares structure with Hindi, Maithili — helps generalization
-  Lightweight enough for **local training** [might me intesive for low resource machines]
-  Compatible with Hugging Face ecosystem for fast prototyping

---

##  Training Strategy for developement

1. **Start from XLS-R 300M checkpoint (as mentioned on the reading list)**
2. Attach a **CTC layer** with character-level vocabulary
3. use datasets from, Mozilla Common Voice v18, OpenSLR‑53 Nepali ASR, Nepali Vaani, Radio Nepal clip(if available)
4. Fine-tune on your Nepali dataset (Common Voice or custom)
5. Decode with **Greedy / Beam Search + KenLM (optional)**

---

##  Model Architecture (XLS-R 300M)

| Layer                    | Details                                         |
|--------------------------|-------------------------------------------------|
| Feature Encoder          | 7-layer CNN (extracts raw audio features)       |
| Transformer Encoder      | 24 layers, 1024 hidden units, 16 heads          |
| Masking Strategy         | Time-step masking (around 49%)                  |
| Quantization Module      | Discrete vector prediction (during pretraining) |
| CTC Head (Fine-tuned)    | Linear layer for label classification           |

> **Input**: 16kHz raw waveform  
> **Output**: Contextualized speech embeddings → Transcripts

---

## Architecture Summary

Raw Nepali Audio (16kHz)

↓
CNN Feature Encoder (7-layer)

↓
Transformer Encoder (24 layers, 1024 hidden size)

↓
CTC Head (after fine-tuning)

↓
Text Transcript Output

- Total Parameters: **~300 million**
- Trained with: **Masked Contrastive Loss**
- Fine-tuning: **Add CTC Layer → Train on Nepali data**

---

##  Multilingual Advantage (Specific to Nepali for our project)

| Feature                          | Benefit for Nepali ASR                   |
|----------------------------------|------------------------------------------|
| Shared phonetics with Hindi      | Better accuracy for regional accents     |
| Learned prosody from large data  | Better rhythm and intonation modeling    |
| Unseen dialect handling          | Robust to regional variation             |
| No dependence on English         | Fully multilingual training objective    |

---

##  Training Pipeline (Our ASR System)

### 1. Pretraining: 

| Module                  | Purpose                                                   |
|-------------------------|-----------------------------------------------------------|
| Raw Audio (16kHz)       | Input format                                              |
| 7-layer CNN             | Extract latent audio features (speech units)              |
| Time-Step Masking       | Randomly mask ~49% of audio feature steps                 |
| Quantizer               | Discretizes speech into a codebook vector                 |
| Transformer (24 layers) | Learns contextual embeddings from masked input            |
| Contrastive Loss        | Predicts the **correct vector** among many distractors    |


### 2. Fine-Tuning:

| Step                        | Tool/Process                         |
|-----------------------------|--------------------------------------|
| Load XLS-R 300M             | `facebook/wav2vec2-xls-r-300m`       |
| Add CTC layer               | Hugging Face `Wav2Vec2ForCTC`        |
| Prepare dataset             | Nepali audio (.wav) + text transcripts |
| Preprocess                  | Resample to 16kHz, normalize labels  |
| Fine-tune                   | Use `Trainer` or PyTorch loop        |

---

# Dependencies for XLS-R Nepali ASR Project

Make sure the environment (e.g., Conda or venv) is ready. These packages support **training, audio processing, decoding, evaluation**, and more.

---

##  Core Packages (Required)

| Package            | Version (Recommended) | Purpose                            |
|--------------------|------------------------|------------------------------------|
| `transformers`     | `>=4.28.0`             | Hugging Face model interface       |
| `datasets`         | `>=2.10.0`             | Loading audio + text data          |
| `torchaudio`       | `>=0.11.0`             | Audio loading & manipulation       |
| `soundfile`        | `>=0.10.2`             | Audio I/O for .wav, .flac          |
| `librosa`          | `>=0.9.2`              | Audio preprocessing + visualization|
| `scipy`            | `>=1.9.3`              | Signal processing helper           |
| `torch`            | `>=1.12.0`             | Deep learning framework            |
| `sentencepiece`    | `>=0.1.95`             | Tokenization (if using BPE vocab)  |

---

##  Evaluation

| Package          | Purpose                             |
|------------------|-------------------------------------|
| `jiwer`           | Calculate WER (Word Error Rate)     |
| `editdistance`    | Alternative for CER (Char ER)       |

---

##  Installation Commands

```bash
pip install transformers datasets torchaudio soundfile librosa scipy jiwer editdistance sentencepiece
