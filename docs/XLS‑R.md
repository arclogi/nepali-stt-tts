# 📢 Nepali Speech-to-Text using XLS-R (ASR) Model

This project uses the powerful XLS-R model (a multilingual variant of Wav2Vec2.0) to convert **spoken Nepali** audio into **written text** using Python.

It uses a pretrained model fine-tuned on Nepali, so you can get started without any training.

---

## ✅ Features

- 🔤 Transcribes spoken Nepali `.wav` audio to text
- 🌐 Uses a multilingual pretrained transformer (XLS-R)
- 🧠 Works offline once dependencies are installed
- 📦 Easily extendable for fine-tuning with your own data

---

## 🔧 Requirements

Install the necessary Python libraries:

```bash
pip install torch torchaudio transformers datasets librosa numpy pandas soundfile
````

---

## 🗃️ Project Structure

```
.
├── nepali.wav       # Sample audio in Nepali (mono, 16kHz)
├── main.py          # Inference script
└── README.md        # This file
```

---

## 📦 Library Overview

| Library        | Purpose                                                    |
| -------------- | ---------------------------------------------------------- |
| `torch`        | Runs the model and handles tensors (data in model format)  |
| `torchaudio`   | Loads `.wav` audio files                                   |
| `transformers` | Loads pretrained XLS-R model and processor                 |
| `datasets`     | Prepares datasets for fine-tuning or evaluation (optional) |
| `librosa`      | Resamples or trims audio if needed                         |
| `numpy`        | General numerical operations                               |
| `pandas`       | Handles tabular data (e.g., file paths and labels)         |
| `os`           | For accessing files and directories                        |

---

## 🎙️ Step-by-Step Example

This example demonstrates how to transcribe a Nepali `.wav` audio file using XLS-R.

### 1. Load the Model and Processor

```python
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

model = Wav2Vec2ForCTC.from_pretrained("nandanrao/wav2vec2-large-xlsr-nepali")
processor = Wav2Vec2Processor.from_pretrained("nandanrao/wav2vec2-large-xlsr-nepali")
```

---

### 2. Load and Preprocess Audio

```python
import torchaudio

# Load audio file
speech_array, sampling_rate = torchaudio.load("nepali.wav")

# Resample to 16kHz if needed
if sampling_rate != 16000:
    resampler = torchaudio.transforms.Resample(orig_freq=sampling_rate, new_freq=16000)
    speech_array = resampler(speech_array)
```

---

### 3. Prepare Inputs for the Model

```python
# Extract input features from raw audio
inputs = processor(speech_array[0], sampling_rate=16000, return_tensors="pt", padding=True)
```

---

### 4. Run Inference and Decode Output

```python
import torch

# Forward pass through the model
with torch.no_grad():
    logits = model(**inputs).logits

# Convert model output to predicted tokens
predicted_ids = torch.argmax(logits, dim=-1)

# Decode tokens to text
transcription = processor.batch_decode(predicted_ids)
print("Transcription:", transcription[0])
```

---

## 📂 Sample Output

If your audio says:

> "नमस्ते, मेरो नाम कृष हो।"

The model will output:

> **"नमस्ते मेरो नाम कृष हो"**

Note: Punctuation is often not included in raw model output.

---

## 🛠️  Fine-tuning

You can train XLS-R on your own Nepali dataset using the Hugging Face `Trainer`. You'll need:

* `.wav` audio files or any other format and can be converted into '.wav' later.
* Transcriptions in plain text
* Metadata in a table (CSV, TSV or Pandas DataFrame)

Refer to the Hugging Face documentation for a complete fine-tuning guide.

---

## 📜 License

This project is licensed under the [MIT License](LICENSE).

---

## 🙌 Acknowledgments

* Meta AI for XLS-R
* Hugging Face for open-source transformers and tools
* Community contributors for Nepali ASR datasets
