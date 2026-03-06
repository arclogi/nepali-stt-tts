# 🎤 Nepali Text-to-Speech (TTS) with VITS

This project uses **VITS (Variational Inference Text-to-Speech)** — a state-of-the-art AI model — to convert **Nepali text into natural-sounding speech**.  
Just give it Nepali sentences, and it will generate audio you can play!
Developed by NVDIA and KAKAO Brain.

---

## 🚀 What is VITS?

- VITS is a powerful **end-to-end neural TTS model**.  
- It converts **text directly to speech audio** without separate steps like phoneme duration modeling or vocoder.  
- This means **faster, simpler, and more natural-sounding speech synthesis**.  

---

## 🎯 Features

- Supports **Nepali language** text synthesis.  
- Produces **high-quality, natural human-like voices**.  
- Can be fine-tuned to different speakers and voices.  
- Open-source and easy to extend.

---

## 🛠️ Requirements

Make sure you have Python 3.7+ and install dependencies:

```bash
pip install torch numpy scipy soundfile tqdm
````

---

## 🔥 Quick Start: Generate Speech from Text

Run this Python example (in `synthesize.py`) to convert Nepali text to speech (demo code):

```python
import torch
import numpy as np
import soundfile as sf
from text import text_to_sequence
from models import VITS

# Load model config and checkpoint
config_path = "configs/nepali.json"
checkpoint_path = "checkpoints/nepali_model.pth"

# Initialize model and load weights
model = VITS(config_path)
checkpoint = torch.load(checkpoint_path, map_location='cpu')
model.load_state_dict(checkpoint['model'])
model.eval()

# Input Nepali text
text = "नमस्ते, तपाईंलाई कस्तो छ?"

# Convert text to phoneme sequence
sequence = np.array(text_to_sequence(text, ['ne']))[None, :]

# Generate audio waveform
with torch.no_grad():
    audio = model.infer(sequence)

# Save output audio file
sf.write("output.wav", audio.cpu().numpy(), samplerate=22050)
print("Audio saved as output.wav. Play it to hear the synthesized voice!")
```

---

## 🧩 How It Works: Simple Explanation

| Step                    | Description                                  |
| ----------------------- | -------------------------------------------- |
| **1. Text input**       | You write Nepali text to be spoken.          |
| **2. Text to sequence** | Text is converted into phonemes (sounds).    |
| **3. Model inference**  | VITS generates audio waveform from phonemes. |
| **4. Save audio**       | Audio waveform saved as `.wav` file.         |
| **5. Play audio**       | Listen to your text spoken out loud!         |

---

## ⚙️ Details About VITS

* **Text Encoder:** Understands the input text and converts to features.
* **Duration Predictor:** Learns how long to say each phoneme.
* **Flow-based Decoder:** Adds natural variation to speech.
* **GAN Vocoder:** Creates final high-quality audio waveform.

---

## 📝 Text Processing (`text_to_sequence`)

* Converts Nepali text into a list of phonemes or sound units.
* Helps the model understand exactly what to say.

---

## 🎓 Fine-tuning the Model

* You can train VITS with your own Nepali voice dataset.
* Requires pairs of audio files and matching transcripts.
* Training scripts and datasets format can be found in the original VITS repo.

---

## 📚 References & Resources

* Original VITS paper: [https://arxiv.org/abs/2106.06103](https://arxiv.org/abs/2106.06103)
* VITS GitHub repo: [https://github.com/jaywalnut310/vits](https://github.com/jaywalnut310/vits)
* Nepali language resources for speech synthesis

---

## 🙏 Acknowledgements

* NVIDIA & KakaoBrain for VITS model.
* Open-source community and contributors.
* Nepali language dataset creators.

