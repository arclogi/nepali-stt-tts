# 🎧 Audio Augmentation & Dataset Engineering

In the ArclogiLab ecosystem, high-quality data is the foundation of our neural models. This workflow focuses on Audio
Augmentation, Resampling, and Metadata Alignment to prepare raw recordings for training our Nepali ASR (XLS-R) and TTS
(VITS) engines.

---

## 🚀 Overview

Before a voice recording can be used for training, it must undergo a rigorous cleaning and transformation process.
This documentation covers the utilities used to:

- **Standardize:** Convert various formats (`.flac`, `.mp3`, `.wav`) to the model-native 16kHz mono format.  
- **Augment:** Use `nlpaug` and `librosa` to create synthetic variations (noise, pitch shifts, speed changes) to make models more robust.  
- **Validate:** Ensure every audio file has a matching ground-truth transcription in our `line_index.tsv` system.  

---

## 🛠️ Technical Requirements

The pipeline utilizes a specialized stack for audio manipulation:

```python
# Core dependencies for the Arclogi Audio Lab
import librosa      # High-fidelity audio analysis
import torch        # Tensor operations
import torchaudio   # Hardware-accelerated resampling
import nlpaug       # Audio augmentation (Noise/Shift)
import soundfile    # Professional-grade I/O


⸻

🎙️ The Arclogi Audio Pipeline

1. High-Precision Resampling

Our ASR models (XLS-R) strictly require 16,000Hz. We use torchaudio with a high-quality sinc interpolation to prevent aliasing:

def standardize_audio(file_path):
    waveform, sr = librosa.load(file_path, sr=None)
    if sr != 16000:
        # Resample using torchaudio for scientific precision
        resampler = torchaudio.transforms.Resample(orig_freq=sr, new_freq=16000)
        waveform = resampler(torch.from_numpy(waveform)).numpy()
    return waveform

2. Dataset Alignment (line_index.tsv)

A common failure in ML training is “missing samples.” Our scripts automatically synchronize the filesystem with the metadata:
	•	Scan: Recursively discovers all .flac and .wav files in datasets/uploads/.
	•	Filter: Matches file IDs against the line_index.tsv (Common Voice/LJS format).
	•	Prune: Generates a filtered.tsv containing only valid, verified audio-text pairs.

3. Neural Augmentation

To improve model accuracy in “noisy” real-world Nepali environments, we apply several transformations:

Technique	Purpose
Time Stretching	Helps TTS models handle different speaking speeds.
Pitch Shifting	Increases speaker diversity for ASR training.
Background Noise	Simulates real-world conditions (cafes, streets).
VAD Gating	Removes long silences to keep training data “dense.”


⸻

📂 Project Directory Structure

The notebook and scripts expect the standard ArclogiLab layout:

/Users/reticlex/Documents/ArclogiLab/
├── datasets/
│   └── uploads/
│       └── <dataset_uuid>/
│           ├── line_index.tsv   # Transcriptions
│           └── wavs/            # Raw Audio Files
├── asr/
│   └── scripts/
│       └── audio_processor.py   # Tokenization & Prep
└── scripts/
    └── stress_test.py           # Load testing audio


⸻

🔥 Usage Workflow
	1.	Ingestion: Upload raw Nepali voice data to the datasets/ directory.
	2.	Preprocessing: Run the standardization script to convert all files to 16kHz Mono PCM.
	3.	Filtering: Use the TSV filter to verify that every audio file has a valid Nepali transcription.
	4.	Augmentation: (Optional) Generate a “Shadow Dataset” with added noise to harden the ASR model against background interference.
	5.	Export: The final cleaned dataset is fed into the train_model_task in Celery.

⸻

🧠 Why This Matters

For Nepali ASR, accents vary significantly between regions. By using Audio Augmentation, we can synthetically “stretch” a small dataset from one speaker to sound like multiple speakers, significantly improving the Generalization Score of our XLS-R models.

