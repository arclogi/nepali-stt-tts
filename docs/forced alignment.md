# Forced Alignment: Aligning Text and Speech for TTS/ASR

##  What is Forced Alignment?

**Forced alignment** is the process of automatically aligning spoken audio (usually in .wav format) with its corresponding transcription (usually in plain text) at the word or phoneme level.

This means that for every word or sound in the transcript, the system figures out when exactly it occurs in the audio — assigning start and end timestamps. Essential for:

-  **Duration modeling** in TTS (Tacotron, Glow-TTS, FastSpeech)  
-  **Accurate text-audio supervision** for training speech models  
-  **Inspecting dataset inconsistencies**  
-  **Creating phoneme/grapheme-aligned datasets**

---

##  Why Forced Alignment Matters for TTS (e.g., VITS)

While VITS uses unsupervised duration modeling, forced alignment is critical when:
- Training **Tacotron/FastSpeech/Glow-TTS** (require aligned durations)
- Creating **high-quality multilingual datasets** (improves prosody, reduces misalignment noise)

## Benefits for STT (Speech-to-Text)

| Feature | Benefit |
|--------|---------|
|  Precise Audio Segments | Helps train or evaluate ASR models at the **word/phoneme** level. |
|  Error Analysis | Identify **where STT fails** (which word/phoneme). |
|  Custom Data Augmentation | Extract **time-aligned speech units** to train or augment ASR data. |


##  Tools Comparison
| Tool               | Language Support      | Output Format       | Notes                              |
|--------------------|-----------------------|---------------------|------------------------------------|
| **MFA**            | 100+ (incl. Nepali)  | TextGrid (Praat)    | Most reliable, IPA/G2P support     |
| **Aeneas**         | Multilingual         | JSON, TextGrid      | Python-based, lightweight          |
| **Gentle**         | English-only         | JSON                | DeepSpeech-based                   |
| **Kaldi Alignment**| Customizable         | Kaldi formats       | High accuracy, complex setup       |
| **MAUS WebAligner**| Many (UTF-8 scripts) | Web interface       | Browser-based                      |

---

##  Using MFA for Nepali Alignment
###  Requirements
- Python ≥ 3.8  
- Audio: `.wav` files (16kHz mono)  
- Text: `.txt`/`.lab` (UTF-8 encoded)  
- Pretrained model (or train custom)

## Why Forced Alignment Matters for TTS (like VITS)
VITS uses unsupervised duration modeling, but if you're: Training Tacotron, FastSpeech, or Glow-TTS, you need aligned durations.
Creating a dataset for high-quality multilingual speech synthesis, it's better to pre-align speech → text pairs to improve prosody and reduce misalignment noise.

---
##Directory structure
```bash
nepali_corpus/
├── 0001.wav
├── 0001.txt    # मेरो नाम कृष्ण हो
├── 0002.wav
└── 0002.txt    # नेपाल एक सुन्दर देश हो
```
---

#  Dependencies for Forced Alignment (MFA) — Nepali STT → TTS

##  System Requirements

Ensure your system has the following installed:

- ✅ Python 3.7–3.10
- ✅ Git
- ✅ FFmpeg
- ✅ SoX (for audio trimming/conversion)
- ✅ Praat (for viewing .TextGrid alignments, optional)

### Install via apt (Ubuntu/Debian):

```bash
sudo apt update
sudo apt install git ffmpeg sox praat
```
---
Create and activate a virtual environment:
```bash
python3 -m venv align-env
source align-env/bin/activate
```

---

Demo code

Pending...
