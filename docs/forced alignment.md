# 🗣️ Nepali ASR Forced Alignment for VITS

This project uses **Montreal Forced Aligner (MFA)** to align **Nepali audio speech** with its **text transcripts**. The resulting time-aligned data is essential for training high-quality **ASR (Automatic Speech Recognition)** and **VITS (Voice Cloning / TTS)** models.

---

## 🌟 Why Forced Alignment is Important

Forced alignment helps us figure out **when exactly** each word or sound (phoneme) is spoken in a recording.

### ✅ For Nepali ASR:
- Provides clean, timestamped training labels
- Helps improve accuracy in under-resourced languages

### ✅ For VITS & TTS:
- Needed to generate **duration files** for phoneme alignment
- Improves prosody, pronunciation, and naturalness in synthesis
- Prevents mismatch between text and audio

---


## 📥 Installation

Install Montreal Forced Aligner (via Conda):

```bash
conda create -n align_env python=3.10
conda activate align_env
conda install -c conda-forge montreal-forced-aligner
````

---

## 🔠 Nepali Pronunciation Dictionary

Create a file: `dicts/nepali.dict`

Example:

```
नेपाल    n e p a l
छ        tsʰ a
सन्चै    s a n t͡s ʰ e i
```

You can also generate this using [Epitran](https://github.com/dmort27/epitran) or other G2P tools.

---

## 🧪 Example: Python Script to Run MFA (`align.py`)

```python
import os
import subprocess

# === 🧾 Set up folders ===
audio_dir = "audio"                 # Folder with .wav files
transcript_dir = "transcripts"     # Folder with .txt transcripts
dict_path = "dicts/nepali.dict"    # Path to your pronunciation dictionary
output_dir = "aligned_output"      # Where output TextGrids will go
model_name = "nepali"              # Placeholder model name (if custom)

# === ⚙️ MFA align command ===
command = [
    "mfa", "align",
    audio_dir,
    transcript_dir,
    dict_path,
    output_dir,
    "--clean",         # Wipe old results before running
    "--verbose"        # Show detailed logs
]

# === 🧨 Run the alignment ===
try:
    subprocess.run(command, check=True)
    print("✅ Alignment complete! Check 'aligned_output/'.")
except subprocess.CalledProcessError as e:
    print("❌ Error during alignment:", e)
```

---

## 📈 Using Aligned Data for VITS Training

Once you align your data:

* Convert `.TextGrid` files to **VITS duration format**
* Use phoneme-level timestamps to improve synthesis quality

### Example VITS format:

```
utt001|n e p a l|0 12 23 40|utt001.wav
```

You can write a helper script to extract this from `TextGrid`.

---

## 🤔 Why Use Montreal Forced Aligner (MFA) Instead of Gentle?

While both are free aligners, **MFA is preferred** for serious ASR/TTS work:

| Feature                | Gentle               | MFA (Montreal Forced Aligner)     |
| ---------------------- | -------------------- | --------------------------------- |
| 🗣️ Language Support   | English-only         | Multilingual (incl. Nepali-ready) |
| 🧠 Accuracy            | Basic VAD + GMM      | Kaldi-powered, phoneme-level      |
| ⚒️ Acoustic Models     | Static English model | Customizable, trainable           |
| 🗂️ Dictionary Support | No custom dict       | Fully customizable dictionaries   |
| 📁 Output Format       | JSON (non-standard)  | Standard `.TextGrid` format       |
| 👂 Speaker Adaptation  | No                   | Yes (for more accurate results)   |

### ✅ Why MFA is Better for Nepali + VITS

* Can train or use a **Nepali acoustic model**
* Aligns phonemes **precisely**, not just words
* Supports **longer files** and **speaker adaptation**
* Outputs Praat-compatible **TextGrid**, ideal for phoneme duration extraction
* Essential for TTS models like **VITS**, **Tacotron2**, etc.

> ❗ We use MFA instead of Gentle because it supports Nepali, gives better phoneme-level alignment, and works with custom dictionaries — making it ideal for training VITS and ASR models.

---

## 🧠 Tips for Working with Nepali Audio

* Use clean audio (< 15 sec clips recommended)
* Text must **exactly match** what is spoken
* Normalize: remove numbers, punctuation, English words
* Verify the dictionary covers all spoken words

---

## 🔧 Tools Used

| Tool      | Purpose                                      |
| --------- | -------------------------------------------- |
| `MFA`     | Forced alignment engine                      |
| `Kaldi`   | Backend speech modeling inside MFA           |
| `Epitran` | Generate phoneme dictionaries from Nepali    |
| `Praat`   | View TextGrid files visually                 |
| `VITS`    | Voice synthesis model needing aligned inputs |

---

## 📣 Resources

* 📘 [MFA Docs](https://montreal-forced-aligner.readthedocs.io/)
* 🗃️ [Common Voice Nepali](https://commonvoice.mozilla.org/en/datasets)
* 📂 [OpenSLR Nepali](http://openslr.org/)
* 🧠 [VITS GitHub](https://github.com/jaywalnut310/vits)
* 🧾 [Epitran for Nepali](https://github.com/dmort27/epitran)

---

## 🚀 Future Work

* Train a **Nepali-specific MFA acoustic model**
* Build an **end-to-end VITS pipeline**
* Automate `.TextGrid` → VITS preprocessing
* Contribute to Nepali lexicon / G2P tools

---

## Example:

Imagine someone is reading a story in Nepali.
You want the computer to know:
🕒 “When did they say *नेपाल*?”
💬 “Where did they say *सन्चै छ*?”

This tool listens to the voice, looks at the words, and says:

> “This word starts at 1.2 seconds and ends at 2.4!”

That’s how we help computers **learn to talk like us**!

```
