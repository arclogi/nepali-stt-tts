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
0001|मेरो नाम कृष्ण हो|wavs/0001.wav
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
