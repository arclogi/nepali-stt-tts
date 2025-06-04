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
```

---

```bash
# Create and activate virtual environment
python3 -m venv wav2vec-asr-env
source wav2vec-asr-env/bin/activate

# Upgrade pip and install core dependencies
pip install -U pip wheel setuptools
pip install transformers datasets torchaudio soundfile librosa scipy jiwer editdistance sentencepiece
```
###  load model and procedssor
```bash
from transformers import Wav2Vec2Processor, Wav2Vec2ForCTC

# Load XLS-R 300M
processor = Wav2Vec2Processor.from_pretrained("facebook/wav2vec2-xls-r-300m")
model = Wav2Vec2ForCTC.from_pretrained("facebook/wav2vec2-xls-r-300m")
```

---

###  Load Nepali Dataset (Common Voice)
```bash
import torchaudio

resampler = torchaudio.transforms.Resample(orig_freq=48_000, new_freq=16_000)

def preprocess(batch):
    speech, _ = torchaudio.load(batch["path"])
    batch["input_values"] = processor(resampler(speech).squeeze().numpy(), sampling_rate=16000).input_values[0]
    batch["labels"] = processor.tokenizer(batch["sentence"]).input_ids
    return batch

dataset = dataset.map(preprocess, remove_columns=dataset.column_names)
```

---

###  Audio Preprocessing
```bash
import torchaudio

resampler = torchaudio.transforms.Resample(orig_freq=48_000, new_freq=16_000)

def preprocess(batch):
    speech, _ = torchaudio.load(batch["path"])
    batch["input_values"] = processor(resampler(speech).squeeze().numpy(), sampling_rate=16000).input_values[0]
    batch["labels"] = processor.tokenizer(batch["sentence"]).input_ids
    return batch

dataset = dataset.map(preprocess, remove_columns=dataset.column_names)
```

---

###  Model Fine-Tuning Setup
```bash
from transformers import TrainingArguments, Trainer

training_args = TrainingArguments(
    output_dir="./wav2vec2-nepali",
    per_device_train_batch_size=8,
    evaluation_strategy="epoch",
    save_strategy="epoch",
    learning_rate=3e-4,
    warmup_steps=500,
    logging_steps=50,
    num_train_epochs=3,
    save_total_limit=2,
    fp16=True,
)

trainer = Trainer(
    model=model,
    args=training_args,
    train_dataset=dataset,
    tokenizer=processor.feature_extractor,
)

trainer.train()
```

---

###  Inference (Transcription)
```bash
import torch

def transcribe(audio_path):
    speech, sr = torchaudio.load(audio_path)
    if sr != 16000:
        speech = torchaudio.transforms.Resample(sr, 16000)(speech)
    inputs = processor(speech.squeeze().numpy(), return_tensors="pt", sampling_rate=16000).input_values
    with torch.no_grad():
        logits = model(inputs).logits
    predicted_ids = torch.argmax(logits, dim=-1)
    return processor.batch_decode(predicted_ids)[0]

# Example
print(transcribe("audio_nepali.wav"))
```

---

###  Evaluate with WER
```bash
from jiwer import wer

true = ["नेपाल एक सुन्दर देश हो"]
predicted = [transcribe("audio_nepali.wav")]

print("WER:", wer(true, predicted))
```
