### **📌 Phase 1: Environment Setup & Tooling**
#### **1.1 Package Management**
- **Created `requirements.txt`** with pinned versions for reproducibility:
  ```python
  torch==2.1.0, transformers==4.30.2, numpy==2.0.2, soundfile>=0.12.1
  ```
- **System Dependencies**: Noted `ffmpeg` requirement for audio processing.
- **Version Conflicts**: Addressed later with WhisperX (PyTorch Lightning 2.5.1 vs. 1.5.4).

#### **1.2 GPU Utilization**
- Detected CUDA availability (`torch.cuda.is_available()`).
- Used FP16 training (`fp16=True` in `TrainingArguments`).

---

### **📌 Phase 2: Core ASR Pipeline**
#### **2.1 Model Selection**
- **Primary Model**: `facebook/wav2vec2-base-960h` (Pretrained English).
- **Nepali Fine-Tuned Model**: `Strange18/wav2vec2-nepali-asr` (Used for inference).

#### **2.2 Audio Preprocessing**
- **Resampling**: Forced 16kHz input using `torchaudio.transforms.Resample()`.
- **Silence Removal**:
  - Threshold: `-40 dBFS` (configurable).
  - Min silence length: `500ms`.
  - Padding: `100ms` retention around speech.

#### **2.3 Text Normalization Pipeline**
```python
def etl_pipeline(text):
    text = normalize_unicode_nfc(text)       # NFC Unicode normalization
    text = remove_english_tokens(text)       # Stripped [a-zA-Z]
    text = remove_silence_words(text)        # Removed filler words ("uh", "हुनत")
    text = clean_whitespace(text)            # Collapsed multiple spaces
    return text
```

---

### **📌 Phase 3: Data Engineering**
#### **3.1 Dataset Loading**
- **Source**: `utt_spk_text.tsv` (15K entries → filtered to 9,935 Nepali samples).
- **Columns**: `utt_id`, `spk_id`, `text`.
- **Audio Files**: Mapped `.flac` files in `../data/` to utterances.

#### **3.2 Exploratory Data Analysis (EDA)**
| Metric              | Value       |
|---------------------|-------------|
| Avg. Text Length    | 18.31 chars |
| Avg. Word Count     | 2.96 words  |
| Unique Speakers     | 526         |
| Max Words/Utterance | 15          |

#### **3.3 Splits (Speaker-Independent)**
- **Train**: 7,925 samples (80% speakers).
- **Val**: 997 samples (10%).
- **Test**: 1,013 samples (10%).

---

### **📌 Phase 4: Audio Augmentation**
Implemented 7 augmentation strategies with `nlpaug`:

| Augmentation        | Parameters                          | Purpose                          |
|---------------------|-------------------------------------|----------------------------------|
| **Crop**            | `min_silence_len=500ms`             | Simulate partial recordings      |
| **Loudness**        | `gain_db=±6dB`                      | Robustness to volume changes     |
| **Mask**            | `mask_with_noise=False`             | Simulate interruptions          |
| **Noise**           | Default noise profiles              | Background noise addition       |
| **Pitch**           | `factor=(2,3)` semitones            | Vocal variability               |
| **Shift**           | Random time shift                   | Alignment robustness            |
| **Speed**           | `factor=(0.9,1.1)` (±10%)           | Rate variation                  |

---

### **📌 Phase 5: Model Training**
#### **5.1 Training Setup**
- **Data Collator**: `DataCollatorCTCWithPadding` for dynamic batching.
- **Hyperparameters**:
  ```python
  TrainingArguments(
      per_device_batch_size=2,
      gradient_accumulation_steps=4,
      learning_rate=3e-4,
      eval_steps=500,
      warmup_steps=500,
  )
  ```
- **Early Stopping**: Patience=3 epochs.

#### **5.2 Training Logs**
| Epoch | Loss   | WER  | Notes                          |
|-------|--------|------|--------------------------------|
| 0.45  | 0.727  | 1.0  | Initial high WER               |
| 1.34  | 0.568  | 1.0  | No improvement                 |
| 1.79  | 0.945  | 1.0  | Early stopping triggered       |

**Key Issue**: WER never improved from 1.0 (random guessing).

#### **5.3 Debugging Steps Taken**
1. Verified audio-text alignment in dataset.
2. Checked for label/tokenizer mismatches.
3. Reduced learning rate (3e-4 → 1e-4 in later attempts).

---

### **📌 Phase 6: WhisperX Experiment**
#### **6.1 Setup**
- **Model**: `whisper-large` with alignment.
- **Issues**:
  - Version conflicts with `pyannote.audio` (trained on v0.0.1 vs. installed v3.3.2).
  - Torch version mismatch (1.10.0 vs. 2.7.1).

#### **6.2 Partial Results**
- VAD (Voice Activity Detection) worked using Pyannote.
- Alignment failed due to version incompatibilities.

---

### **📌 Phase 7: Model Saving & Artifacts**
- **Saved Models**:
  - `./wav2vec2-finetuned-nepali/` (processor + model).
- **Outputs**:
  - `transcription.txt` with cleaned ASR results.

---

### **🔍 Root Cause Analysis: Why WER=1.0?**
1. **Token Mismatch**: English tokenizer (`facebook/wav2vec2-base-960h`) vs. Nepali text.
2. **Label Errors**: Possible misalignment in `input_ids` vs. audio.
3. **Data Scale**: 9K samples may be insufficient for fine-tuning.

---

### **🚀 Recommended Next Steps**
1. **Tokenizer Fix**:
   - Train a Nepali tokenizer using `Wav2Vec2CTCTokenizer`.
   ```python
   from transformers import Wav2Vec2CTCTokenizer
   tokenizer = Wav2Vec2CTCTokenizer.from_pretrained("./nepali-tokenizer")
   ```
2. **Transfer Learning**:
   - Start from `facebook/wav2vec2-xlsr-53` (multilingual) instead of English-only.
3. **Data Scaling**:
   - Add CommonVoice Nepali (CVN) dataset (50+ hours).
4. **Hyperparameter Tuning**:
   - Try smaller LR (1e-5), larger batch (16+ with gradient accumulation).

---

### **📂 Project Structure**
```
.
├── audio/                   # Raw audio samples
├── data/                    # Processed .flac files
├── splits/                  # Train/val/test CSVs
├── output/                  # Transcripts
├── wav2vec2-finetuned-nepali/  # Saved model
├── filtered.tsv             # Processed metadata
└── requirements.txt         # Environment
```
