```markdown
# Wav2Vec2 Model Training Documentation

This document provides an overview of the Jupyter notebook used for fine-tuning a Wav2Vec2 model for Nepali speech recognition. The notebook includes data preprocessing, model training, and evaluation steps.

## Overview
The notebook fine-tunes the `facebook/wav2vec2-base-960h` model on a Nepali speech dataset. The goal is to adapt the pre-trained model to transcribe Nepali audio into text.

## Prerequisites
- Python 3.10.18
- Libraries:
  - `torch`
  - `pandas`
  - `torchaudio`
  - `datasets` (HuggingFace)
  - `transformers` (HuggingFace)
  - `jiwer` (for WER calculation)
- A dataset with Nepali audio files (`.wav` or `.flac`) and corresponding transcriptions in a TSV file.

## Dataset Preparation
1. **File Mapping**: The script recursively searches for audio files in the `../data` directory and maps them to their corresponding utterance IDs.
2. **Data Loading**: The transcriptions are loaded from `./filtered.tsv`, which should contain columns: `utt_id`, `spk_id`, and `text`.
3. **Text Cleaning**: The text is cleaned by converting it to lowercase and removing punctuation.
4. **Train-Test Split**: The dataset is split into training (90%) and testing (10%) sets.

## Model Setup
1. **Processor and Model**: The `Wav2Vec2Processor` and `Wav2Vec2ForCTC` are loaded from the `facebook/wav2vec2-base-960h` checkpoint.
2. **Data Collator**: A custom `DataCollatorCTCWithPadding` is used to pad input audio and labels dynamically during training.
3. **Training Arguments**: Configured with parameters like batch size, learning rate, and evaluation strategy. Key settings:
   - `per_device_train_batch_size`: 2
   - `learning_rate`: 3e-4
   - `num_train_epochs`: 15
   - `eval_steps`: 500
   - `save_steps`: 500

## Training
1. **Preprocessing**: The audio files are loaded and converted into input features using the processor.
2. **Metrics**: Word Error Rate (WER) is computed using the `jiwer` library.
3. **Training Loop**: The model is trained using the `Trainer` class with early stopping (`EarlyStoppingCallback` with patience=3).

## Evaluation
- The model is evaluated on the test set every 500 steps.
- Metrics logged include `eval_loss` and `eval_wer`.

## Saving the Model
After training, the model and processor are saved to `./wav2vec2-finetuned-nepali`.

## Key Observations
- The training loss decreases over time, indicating the model is learning.
- The WER remains high (1.0), suggesting further tuning or data augmentation may be needed.

## Usage
To use the trained model:
```python
from transformers import Wav2Vec2Processor, Wav2Vec2ForCTC

processor = Wav2Vec2Processor.from_pretrained("./wav2vec2-finetuned-nepali")
model = Wav2Vec2ForCTC.from_pretrained("./wav2vec2-finetuned-nepali")

# Example inference code (adapt as needed):
input_values = processor(audio_array, sampling_rate=16000, return_tensors="pt").input_values
logits = model(input_values).logits
predicted_ids = torch.argmax(logits, dim=-1)
transcription = processor.batch_decode(predicted_ids)
```

## Notes
- Ensure GPU is available for training (FP16 is enabled).
- Adjust batch sizes and gradient accumulation steps based on available hardware.
- Monitor training logs for loss and WER to assess model performance.
```
