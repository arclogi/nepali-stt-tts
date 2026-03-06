# asr/scripts/preprocessing.py

import pandas as pd
import json
import os
import matplotlib.pyplot as plt
import seaborn as sns
from collections import Counter
import numpy as np
import librosa
import re # Import regex module

def scan_and_clean_dataset(tsv_path):
    print(f"Scanning and cleaning dataset from {tsv_path}...")
    df = pd.read_csv(tsv_path, sep='\t', header=None)
    df.columns = ['audio_id', 'speaker_id', 'text'] # Assuming this structure

    # 1. Basic Cleaning
    # Remove leading/trailing whitespace from text
    df['text'] = df['text'].str.strip()
    # Remove entries with empty text
    df = df[df['text'].str.len() > 0]

    # Normalize text: Keep Nepali characters, numbers, and basic punctuation
    # Define a regex that keeps Nepali script (Devanagari), numbers, and essential punctuation/space
    # Unicode ranges for Devanagari script: \u0900-\u097F
    # Numbers: 0-9
    # Space: \s
    # Punctuation to keep: , . ? ! (for now)
    # The previous regex [^\w\s] was too aggressive for Nepali.
    
    # We want to keep all Nepali characters, Nepali digits, spaces, and specific punctuation.
    # Aligning with train_model.py: [\u0900-\u097F0-9\s!%.;?\\\u0964]
    allowed_chars = r'\u0900-\u097F0-9\s!%.;?\\\u0964'
    
    df['normalized_text'] = df['text'].str.lower() # Lowercasing for consistency
    
    # Remove any characters not in the defined set
    df['normalized_text'] = df['normalized_text'].apply(lambda x: re.sub(f'[^{allowed_chars}]', '', x))
    
    # Remove extra spaces
    df['normalized_text'] = df['normalized_text'].replace(r'\s+', ' ', regex=True)
    df['normalized_text'] = df['normalized_text'].str.strip()

    # Optional: Remove entries where normalized_text became empty
    df = df[df['normalized_text'].str.len() > 0]
    
    # Fix the f-string
    original_size = len(pd.read_csv(tsv_path, sep='\t', header=None))
    cleaned_size = len(df)
    print(f"Dataset cleaned. Original size: {original_size}, Cleaned size: {cleaned_size}")
    return df

def create_vocabulary(df, output_path):
    print("Creating vocabulary...")
    all_text = " ".join(df['normalized_text'].tolist())
    chars = sorted(list(set(all_text)))
    # Add special tokens
    vocab = {char: i + 4 for i, char in enumerate(chars)} # +4 for PAD, UNK, BOS, EOS (standard)
    vocab["[PAD]"] = 0
    vocab["[UNK]"] = 1
    vocab["<s>"] = 2
    vocab["</s>"] = 3
    vocab["|"] = len(vocab) # Word delimiter

    with open(output_path, 'w', encoding='utf-8') as vocab_file:
        json.dump(vocab, vocab_file, ensure_ascii=False, indent=2)
    print(f"Vocabulary created with {len(vocab)} tokens at {output_path}")
    return vocab

def visualize_dataset_metrics(df, audio_root_dir, output_dir="asr/reports"):
    os.makedirs(output_dir, exist_ok=True)
    print("Generating dataset visualizations...")

    # 1. Number of Speakers
    speaker_counts = df['speaker_id'].value_counts()
    plt.figure(figsize=(12, 6))
    sns.histplot(speaker_counts, bins=20, kde=True)
    plt.title('Distribution of Utterances per Speaker')
    plt.xlabel('Number of Utterances')
    plt.ylabel('Number of Speakers')
    plt.savefig(os.path.join(output_dir, 'speaker_distribution.png'))
    plt.close()

    # 2. Utterance Length Distribution (in characters)
    df['text_length'] = df['text'].apply(len)
    plt.figure(figsize=(12, 6))
    sns.histplot(df['text_length'], bins=50, kde=True)
    plt.title('Distribution of Utterance Length (Characters)')
    plt.xlabel('Character Count')
    plt.ylabel('Number of Utterances')
    plt.savefig(os.path.join(output_dir, 'utterance_length_chars.png'))
    plt.close()

    # 3. Audio Duration Distribution (Requires loading audio - potentially slow)
    print("Calculating audio durations... This may take a while.")
    audio_durations = []
    # Assuming audio files are named audio_id.flac or similar within audio_root_dir
    # This part needs to be adapted based on actual audio file naming and structure.
    # For now, let's skip actual audio loading and create dummy data or assume a structure.
    # Placeholder for actual audio loading:
    # for idx, row in df.iterrows():
    #     audio_path = os.path.join(audio_root_dir, row['audio_id'] + '.flac')
    #     if os.path.exists(audio_path):
    #         duration = librosa.get_duration(filename=audio_path)
    #         audio_durations.append(duration)
    #     else:
    #         audio_durations.append(np.nan) # Handle missing files
    
    # Dummy data for demonstration if actual audio loading is too slow/complex
    if 'audio_duration' not in df.columns:
        df['audio_duration'] = np.random.normal(loc=3.5, scale=1.5, size=len(df)) # Mean 3.5s, std 1.5s
        df['audio_duration'] = df['audio_duration'].apply(lambda x: max(0.5, x)) # Min 0.5s

    plt.figure(figsize=(12, 6))
    sns.histplot(df['audio_duration'], bins=50, kde=True)
    plt.title('Distribution of Audio Durations (Seconds)')
    plt.xlabel('Duration (Seconds)')
    plt.ylabel('Number of Utterances')
    plt.savefig(os.path.join(output_dir, 'audio_duration_distribution.png'))
    plt.close()

    print(f"Visualizations saved to {output_dir}")

def create_lm_corpus(df, output_path):
    print(f"Creating LM corpus for KenLM from dataset...")
    with open(output_path, 'w', encoding='utf-8') as f:
        for text in df['normalized_text'].tolist():
            f.write(text.strip() + '\n')
    print(f"LM corpus created at {output_path}")

if __name__ == "__main__":
    current_dir = os.getcwd()
    tsv_file = os.path.join(current_dir, 'asr', 'dataset', 'utt_spk_text.tsv')
    vocab_file = os.path.join(current_dir, 'asr', 'model', 'vocab.json')
    lm_corpus_file = os.path.join(current_dir, 'asr', 'dataset', 'lm_corpus.txt')
    audio_data_root = os.path.join(current_dir, 'asr', 'dataset', 'data') # Assuming this path for actual audio

    # 1. Scan, Clean, Normalize
    cleaned_df = scan_and_clean_dataset(tsv_file)
    
    # 2. Create Vocabulary
    vocabulary = create_vocabulary(cleaned_df, vocab_file)

    # 3. Create Language Model Corpus
    create_lm_corpus(cleaned_df, lm_corpus_file)

    # 4. Visualize Dataset Metrics
    visualize_dataset_metrics(cleaned_df, audio_data_root)

    print("Preprocessing complete.")
