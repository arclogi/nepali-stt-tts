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

### 1. Pretraining: Already done (XLS-R 300M checkpoint)

### 2. Fine-Tuning

| Step                        | Tool/Process                         |
|-----------------------------|--------------------------------------|
| Load XLS-R 300M             | `facebook/wav2vec2-xls-r-300m`       |
| Add CTC layer               | Hugging Face `Wav2Vec2ForCTC`        |
| Prepare dataset             | Nepali audio (.wav) + text transcripts |
| Preprocess                  | Resample to 16kHz, normalize labels  |
| Fine-tune                   | Use `Trainer` or PyTorch loop        |

---

##  Nepali ASR Training Setup

```python
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

model = Wav2Vec2ForCTC.from_pretrained("facebook/wav2vec2-xls-r-300m")
processor = Wav2Vec2Processor.from_pretrained("facebook/wav2vec2-xls-r-300m")

# Add tokenizer, load audio, then fine-tune on Nepali transcripts

