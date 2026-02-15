# asr/scripts/train_model.py
import os
os.environ["PYTORCH_ENABLE_MPS_FALLBACK"] = "1"
import torch
import pandas as pd
from datasets import Dataset, Audio
from transformers import (
    Wav2Vec2ForCTC,
    TrainingArguments,
    Trainer,
    Wav2Vec2Processor
)
import evaluate
import numpy as np
import sys
import re
import librosa # Use librosa instead of torchcodec

# Add parent directory to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from scripts.data_collator import DataCollatorCTCWithPadding
from scripts.audio_processor import create_processor

def compute_metrics(pred, processor, wer_metric):
    pred_logits = pred.predictions
    pred_ids = np.argmax(pred_logits, axis=-1)

    pred.label_ids[pred.label_ids == -100] = processor.tokenizer.pad_token_id

    pred_str = processor.batch_decode(pred_ids)
    label_str = processor.batch_decode(pred.label_ids, group_tokens=False)

    wer = wer_metric.compute(predictions=pred_str, references=label_str)

    return {"wer": wer}

def main():
    current_dir = os.getcwd()
    model_output_dir = os.path.join(current_dir, 'asr', 'model', 'trained_model')
    vocab_file = os.path.join(current_dir, 'asr', 'model', 'vocab.json')
    tsv_file = os.path.join(current_dir, 'asr', 'dataset', 'utt_spk_text.tsv')
    audio_root_dir = os.path.join(current_dir, 'asr', 'dataset', 'data')

    # 1. Load Processor
    processor = create_processor(vocab_file)
    
    # 2. Load and Clean Dataset
    print("Loading dataset metadata...")
    df = pd.read_csv(tsv_file, sep='\t', header=None)
    df.columns = ['audio_id', 'speaker_id', 'text']
    
    def get_audio_path(audio_id):
        subfolder = audio_id[:2]
        return os.path.join(audio_root_dir, subfolder, audio_id + '.flac')

    df['path'] = df['audio_id'].apply(get_audio_path)
    
    print("Verifying audio files existence...")
    df['exists'] = df['path'].apply(os.path.exists)
    df = df[df['exists']].drop(columns=['exists'])
    
    nepali_chars_and_digits_and_punct = r'[\u0900-\u097F0-9\s!%.;?\\\u0964]'
    def normalize_text(text):
        text = str(text).lower()
        text = ''.join(c for c in text if re.match(nepali_chars_and_digits_and_punct, c))
        return re.sub(r'\s+', ' ', text).strip()

    df['sentence'] = df['text'].apply(normalize_text)
    df = df[df['sentence'].str.len() > 0]

    print(f"Total valid utterances: {len(df)}")

    # Create dataset from paths and sentences, DO NOT cast to Audio yet to avoid torchcodec
    dataset = Dataset.from_dict({
        "path": df['path'].tolist(),
        "sentence": df['sentence'].tolist()
    })

    ds_split = dataset.train_test_split(test_size=0.1, seed=42)
    train_ds = ds_split["train"]
    eval_ds = ds_split["test"]

    # 3. Preprocessing function - only tokenize labels here
    def prepare_dataset(batch):
        batch["labels"] = processor(text=batch["sentence"]).input_ids
        return batch

    print("Mapping dataset to labels...")
    # Map only tokenizes the text, which is very fast and memory-efficient
    # We must keep the "path" column for the DataCollator
    train_ds = train_ds.map(prepare_dataset, num_proc=1, remove_columns=[])
    eval_ds = eval_ds.map(prepare_dataset, num_proc=1, remove_columns=[])

    print(f"Train DS columns: {train_ds.column_names}")
    print(f"Sample from Train DS: {train_ds[0].keys()}")

    # 4. Load Model
    print("Loading Wav2Vec2ForCTC model...")
    model = Wav2Vec2ForCTC.from_pretrained(
        "facebook/wav2vec2-xls-r-300m", 
        ctc_loss_reduction="mean", 
        pad_token_id=processor.tokenizer.pad_token_id,
        vocab_size=len(processor.tokenizer),
        ignore_mismatched_sizes=True
    )
    model.freeze_feature_encoder()

    # 5. Define Training Arguments
    training_args = TrainingArguments(
        output_dir=model_output_dir,
        per_device_train_batch_size=4,
        gradient_accumulation_steps=4,
        eval_strategy="steps",
        num_train_epochs=10,
        fp16=torch.cuda.is_available(),
        save_steps=500,
        eval_steps=500,
        logging_steps=100,
        learning_rate=1e-4,
        warmup_steps=500,
        save_total_limit=2,
        push_to_hub=False,
        report_to="none",
        remove_unused_columns=False,
    )

    # 6. Metric
    wer_metric = evaluate.load("wer")

    # 7. Trainer
    data_collator = DataCollatorCTCWithPadding(processor=processor)

    trainer = Trainer(
        model=model,
        data_collator=data_collator,
        args=training_args,
        compute_metrics=lambda p: compute_metrics(p, processor, wer_metric),
        train_dataset=train_ds,
        eval_dataset=eval_ds,
        processing_class=processor.tokenizer,
    )

    # 8. Train
    print("Starting training...")
    trainer.train()
    
    # 9. Save
    trainer.save_model(model_output_dir)
    processor.save_pretrained(model_output_dir)
    print(f"Training complete. Model and processor saved to {model_output_dir}")

if __name__ == "__main__":
    main()
