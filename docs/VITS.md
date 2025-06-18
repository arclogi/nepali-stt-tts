#  VITS: Variational Inference Text-to-Speech

**VITS** is a **neural end-to-end Text-to-Speech (TTS)** model that combines:
- Variational autoencoders (VAEs),
- Normalizing flows,
- GANs (generative adversarial networks), into a single, high-quality TTS system.

>  Full name: *Conditional Variational Autoencoder with Adversarial Learning for End-to-End Text-to-Speech*

---

##  Key Highlights of VITS

| Feature                     | Description                                         |
|-----------------------------|-----------------------------------------------------|
| End-to-End                  | No need for separate text frontend or vocoder       |
| Natural Prosody             | Learns rhythm, pitch, and pronunciation implicitly  |
| Latent Space Sampling       | Enables voice variation + emotional control         |
| Fast Inference              | Real-time or faster-than-real-time speech synthesis |
| Unsupervised Duration Model | Eliminates external aligner tools                   |

---

## Core Architecture

### 1. **Text Encoder**
- Converts input text to latent representations

### 2. **Posterior Encoder**
- Encodes the ground-truth mel-spectrogram into a latent space

### 3. **Flow Module**
- Transforms latent vectors for better modeling

### 4. **Generator (Decoder)**
- Produces raw waveform from latent vectors (learned vocoder)

### 5. **Discriminator**
- Adversarial module ensuring realistic speech output

---

##  Loss Functions

| Type                  | Purpose                              |
|------------------------|---------------------------------------|
| Reconstruction Loss   | Matches generated audio to real audio |
| KL Divergence          | Variational regularization            |
| Adversarial Loss       | GAN-style realism improvement         |
| Duration Prediction    | Aligns text to audio (unsupervised)   |

---

##  VITS vs Tacotron + Vocoder

| Feature            | Tacotron + Vocoder     | VITS                   |
|--------------------|------------------------|------------------------|
| Pipeline Complexity| Multi-stage            |  Fully end-to-end     |
| Training Speed     | Slower                 |  Faster               |
| Voice Naturalness  | Good                   |  Excellent (GAN boost)|
| Real-time Inference| Sometimes              |  Yes                  |

---

##  VITS for Nepali TTS

Yes, VITS works well for **low-resource languages** like Nepali — if:
- We have **enough Nepali text–audio pairs** (1000+ utterances recommended *big is better*)
- The **text uses Devanagari script** (or phoneme-aligned)
- Normalize punctuation and numbers in preprocessing

We can even **fine-tune a pretrained VITS model** with Nepali voices or train from scratch.

---

##  VITS Implementation Options

| Repo                  | Notes                                   |
|------------------------|------------------------------------------|
| **ESPnet**             | Popular, supports multilingual TTS       |
| **Pytorch-VITS**       | Lightweight + easy to train (recommended)|
| **Coqui TTS**          | Modular, Hugging Face compatible         |

---

##  Dataset Format Required

```text
metadata.csv format:
utt_id|text|path_to_wav

Example:
0001|मेरो नाम क्रितिश हो|wavs/0001.wav
```

---

##  Core Python Dependencies

| Package             | Purpose                                 |
|---------------------|------------------------------------------|
| `torch`             | Deep learning backend                    |
| `torchaudio`        | Audio loading and I/O                    |
| `numpy`             | Numerical ops                            |
| `scipy`             | Signal processing, resampling            |
| `librosa`           | Audio preprocessing + visualization      |
| `soundfile`         | Audio I/O for `.wav`, `.flac`            |
| `matplotlib`        | Visualization of spectrograms            |
| `pyyaml`            | Read model configs (`.yaml`)             |
| `tqdm`              | Progress bars                            |

---

##  Model + Training Specific

| Package             | Purpose                                 |
|---------------------|------------------------------------------|
| `numba`             | Fast math ops for audio transforms       |
| `tensorboard`       | Logging training progress                |
| `Unidecode`         | Text normalization for Latin languages   |
| `phonemizer` (optional) | For grapheme-to-phoneme (G2P) if needed|

---

##  Additional (ESPnet or Coqui TTS based)

| Package             | Purpose                                 |
|---------------------|------------------------------------------|
| `espnet`            | If using ESPnet for VITS training        |
| `fairseq`           | Alternative TTS/ASR support               |
| `wandb`             | Optional for experiment tracking         |

---

##  CUDA & System Requirements

-  NVIDIA GPU (RTX 3050 or better) or M1 equivalent
-  CUDA drivers installed (compatible with PyTorch)
-  ffmpeg (for audio conversion and trimming)

Install with:

```bash
sudo apt install ffmpeg
```

OR 

```bash
pip install ffmpeg
```

---

#  VITS Environment Setup (for Nepali TTS)

Follow the steps below to set up the Python environment for training or running VITS:

```bash
python3 -m venv vits-env
source vits-env/bin/activate

pip install -U pip wheel setuptools

pip install torch torchaudio numpy scipy librosa soundfile matplotlib pyyaml tqdm tensorboard unidecode numba
```

---

###  Dataset Format (metadata.csv → filelists)
```bash
# metadata.csv
0001|मेरो नाम कृष्ण हो|wavs/0001.wav
0002|नेपाल एक सुन्दर देश हो|wavs/0002.wav
...

# train.txt and val.txt format (tab-separated)
wavs/0001.wav	मेरो नाम कृष्ण हो
wavs/0002.wav	नेपाल एक सुन्दर देश हो
```
---

###  Generate filelists:
```bash
# save as prepare_filelists.py
import pandas as pd
data = pd.read_csv("metadata.csv", sep="|", header=None)
train = data.sample(frac=0.9, random_state=42)
val = data.drop(train.index)
train[[2, 1]].to_csv("filelists/train.txt", sep="\t", index=False, header=False)
val[[2, 1]].to_csv("filelists/val.txt", sep="\t", index=False, header=False)
```

---

```bash
python prepare_filelists.py
```

---
###  Config (configs/nepali_vits_config.yaml)

```bash
train:
  log_interval: 100
  epochs: 2000
  batch_size: 16
  learning_rate: 2e-4
  save_interval: 1000
  eval_interval: 1000

data:
  training_files: "filelists/train.txt"
  validation_files: "filelists/val.txt"
  text_cleaners: ["transliteration_cleaners"]
  language: "nepali"
  sampling_rate: 22050
```

---

###  Training Script (train.py)

```bash
from train import train
import yaml

# Load config
with open("configs/nepali_vits_config.yaml", "r") as f:
    config = yaml.safe_load(f)

# Start training
train(config)
```

---

###  Inference (inference.py)

```bash
import torch
import numpy as np
import soundfile as sf
from models import SynthesizerTrn
from text import text_to_sequence
import yaml

# Load config + model
with open("configs/nepali_vits_config.yaml", "r") as f:
    hps = yaml.safe_load(f)

model = SynthesizerTrn(
    len(hps['symbols']),
    hps['data']['sampling_rate'],
    **hps["model"]
)

model.eval()
model.load_state_dict(torch.load("checkpoints/latest.pth", map_location="cpu")["model"])

# Nepali sentence
text = "नेपाल एक सुन्दर देश हो"
sequence = np.array(text_to_sequence(text, ["transliteration_cleaners"]))[None, :]
sequence = torch.LongTensor(sequence)

# Inference
with torch.no_grad():
    audio = model.infer(sequence)[0][0].cpu().numpy()
    sf.write("nepali_output.wav", audio, hps['data']['sampling_rate'])
```

