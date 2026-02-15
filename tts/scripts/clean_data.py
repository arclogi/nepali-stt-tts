import os
import re
import pandas as pd
from tqdm import tqdm

def clean_text(text):
    # Remove any non-Nepali characters if necessary (keeping numbers and punctuation for now)
    # This regex targets basic Nepali/Devanagari range and some common punctuation
    # Adjust based on specific needs of the VITS model (e.g., removing symbols)
    text = re.sub(r'[^\u0900-\u097F\s।]', '', text)
    # Remove multiple spaces
    text = re.sub(r'\s+', ' ' , text).strip()
    return text

def clean_dataset(tsv_path, output_path, wavs_dir):
    print(f"Cleaning dataset: {tsv_path}")
    
    # Read the TSV file
    # Based on the preview, it seems to be tab-separated without a header
    df = pd.read_csv(tsv_path, sep='\t', header=None, names=['id', 'text'])
    
    initial_count = len(df)
    
    # 1. Clean the text
    df['text'] = df['text'].apply(clean_text)
    
    # 2. Remove empty translations
    df = df[df['text'].str.strip() != '']
    
    # 3. Check for missing wav files
    valid_indices = []
    for idx, row in tqdm(df.iterrows(), total=len(df), desc="Checking wav files"):
        wav_path = os.path.join(wavs_dir, f"{row['id']}.wav")
        if os.path.exists(wav_path):
            valid_indices.append(idx)
    
    df = df.loc[valid_indices]
    
    final_count = len(df)
    print(f"Removed {initial_count - final_count} entries.")
    print(f"Remaining entries: {final_count}")
    
    # Save the cleaned TSV
    df.to_csv(output_path, sep='|', index=False, header=None)
    print(f"Cleaned metadata saved to {output_path}")

if __name__ == "__main__":
    input_tsv = "ne_np_female/line_index.tsv"
    output_tsv = "metadata_cleaned.csv" # VITS often expects | separated metadata
    wavs_folder = "ne_np_female/wavs"
    
    clean_dataset(input_tsv, output_tsv, wavs_folder)
