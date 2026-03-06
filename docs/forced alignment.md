# 🗣️ Neural Alignment: Powering Nepali VITS with MFA

In the ArclogiLab ecosystem, **Forced Alignment** is the "connective tissue" that transforms raw audio recordings into high-precision training data. By using the **Montreal Forced Aligner (MFA)**, we calculate the exact timestamps of every phoneme in a Nepali sentence, allowing our VITS model to learn exactly how long to say each sound.

---

## 🚀 Why Forced Alignment is Non-Negotiable

While a standard ASR model (like our XLS-R) learns to map audio to text, a VITS (TTS) model needs the **inverse**: it needs to know the **duration of every sound**.

- **For VITS/TTS:** Alignment generates the `.duration` files required for the "Duration Predictor" module. Without this, synthesized speech would sound robotic and stuttery.  
- **For ASR Precision:** It provides "Gold Standard" timestamped labels that can fine-tune XLS-R for word-level timestamps in the future.

---

## 🛠️ The MFA Advantage (Why we use it over Gentle)

We have standardized on **Montreal Forced Aligner (MFA)** because it is the only professional-grade tool that handles the **phonetic complexity of Nepali**:

| Feature           | Arclogi Standard (MFA)            | Other Tools (e.g., Gentle)      |
|------------------|-----------------------------------|---------------------------------|
| Language Support  | Multilingual (Nepali Native)      | Primarily English-only          |
| Precision         | Phoneme-level (Sub-millisecond)   | Word-level (Approximate)        |
| Backend           | Kaldi-powered (Industry Standard) | Basic VAD                       |
| Dictionary        | Custom `.dict` support            | Fixed Lexicon                   |

---

## 🧩 The Arclogi Alignment Workflow

Our pipeline integrates MFA into the `datasets/uploads/` workflow:

1. **Phonetic Conversion (G2P):** Use Epitran to convert Nepali text from `line_index.tsv` into IPA.  
2. **Dictionary Mapping:** Map words to sounds in `dicts/nepali.dict` (e.g., नेपाल → n e p a l).  
3. **MFA Execution:** The aligner processes 16kHz audio + transcript, outputting a Praat TextGrid file.  
4. **VITS Extraction:** Post-processing script converts the TextGrid into the VITS duration format:

```text
utt001|n e p a l|0 12 23 40|utt001.wav
# (Phonemes | Duration Weights | Audio Path)


⸻

🎙️ Sample: The “Dictionary” in Action

In dicts/nepali.dict, phonetic building blocks are defined:
	•	छ (cha) → tsʰ a
	•	सन्चै (sanchai) → s a n t͡s ʰ e i
	•	नमस्कार (namaskar) → n a m a s k a r

Feeding this into MFA ensures the VITS model learns correct mouth movements for each Nepali syllable.

⸻

🔥 Strategic Integration

This alignment technology is the precursor to Voice Cloning. Once a user uploads 10–20 minutes of their voice via DatasetManagement.tsx:
	1.	Celery Worker triggers the MFA align task.
	2.	Training Manager uses resulting alignments to fine-tune a pre-trained VITS checkpoint.
	3.	Registry hot-swaps the new weights, letting the user hear their own voice in Nepali instantly.

⸻

📣 Summary for Developers

When working with tts/:

Audio + Text = ASR
Audio + Text + MFA Timestamps = High-Fidelity TTS

This “Temporal Intelligence” is what makes ArclogiLab Nepali TTS sound human, not machine.

