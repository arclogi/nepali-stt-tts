# 🧠 ArclogiLab Unified Training Pipeline: ASR & TTS

In the ArclogiLab ecosystem, both **ASR (Speech-to-Text)** and **TTS (Text-to-Speech)** are trained using a **unified, asynchronous pipeline**. While their architectures differ, they share a common infrastructure for **data ingestion**, **hardware acceleration**, and **model versioning**.

---

## 🎙️ 1. ASR Training: XLS-R (Wav2Vec2)

The ASR model maps audio signals to **Nepali text** using **CTC (Connectionist Temporal Classification)** loss.

### A. Architecture
- **Feature Extractor:** Multi-layer CNN for raw 16kHz audio → latent representations.  
- **Transformer Encoder:** Deep stack of Transformer blocks capturing Nepali phonetic context.  
- **CTC Head:** Linear layer predicting probabilities of each Nepali character (Devanagari) per timestep.

### B. Arclogi Training Flow
Implemented in `api/ml/providers/wav2vec2.py`:
1. **Data Mapping:** Scans `datasets/uploads/` for `.wav`/`.flac` files and matches them with `line_index.tsv` transcriptions.  
2. **Normalization:** Cleans Nepali text (removing punctuation, normalizing digits).  
3. **Optimization:** AdamW optimizer with learning rate `1e-4`; minimize WER (Word Error Rate).  
4. **Hardware:** Automatic detection of **NVIDIA CUDA** or **Apple Silicon MPS** for acceleration.

---

## 🗣️ 2. TTS Training: VITS

The TTS model maps **Nepali text** to **raw audio** using an end-to-end **Variational Inference** approach.

### A. Architecture
- **Text Encoder:** Converts Nepali phonemes into hidden features.  
- **Posterior Encoder:** Learns "style" and "prosody" from original audio.  
- **Duration Predictor:** Learns phoneme durations (e.g., "न" in "नमस्ते").  
- **Flow-based Decoder:** Introduces natural variation to make speech sound human.  
- **HiFi-GAN Vocoder:** Converts abstract features into high-fidelity audio.

### B. Arclogi Training Flow
Located in `tts/` and managed via `api/ml/providers/vits.py`:
1. **Phoneme Alignment:** Uses **MFA (Montreal Forced Aligner)** to generate timestamps for each word.  
2. **G2P (Grapheme-to-Phoneme):** Converts Nepali text to IPA for phonetic learning.  
3. **Adversarial Training:** Discriminator forces the generator to produce human-like speech.

---

## 🏗️ 3. Unified Arclogi ML Pipeline

Both ASR and TTS follow the same lifecycle:

1. **Triggering:** Admin initiates a training job via the Dashboard.  
2. **Celery Worker:** Task is enqueued to `training_queue`. Worker picks up job.  
3. **Training Manager:** `api/ml/training_manager.py` initializes the correct Provider.  
4. **Execution:** Model trains for $N$ epochs; metrics logged:
   - Loss, WER (ASR)
   - MOS (TTS)  
5. **Artifact Storage:** Saves final weights (`.pth` / `.safetensors`) and configs to `models/`.  
6. **Registry Activation:** Hot-swap old weights with the new version in ASRService or TTSService.

---

## 📊 Comparison at a Glance

| Feature         | ASR (XLS-R)           | TTS (VITS)               |
|-----------------|----------------------|--------------------------|
| Input           | Audio (.wav)         | Nepali Text              |
| Output          | Nepali Text          | Audio (.wav)             |
| Core Goal       | Accuracy (Low WER)   | Naturalness & Clarity    |
| Key Metric      | Word Error Rate (WER) | Mean Opinion Score (MOS) |
| Arclogi Tool    | Wav2Vec2Provider     | VITSProvider             |
| Essential Step  | Text Normalization   | MFA Forced Alignment     |

---

This dual-engine approach allows **ArclogiLab** to both "listen" and "speak" Nepali with **high precision** and **natural prosody**.
