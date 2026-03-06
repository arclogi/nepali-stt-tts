import soundfile as sf
import pandas as pd
from tqdm import tqdm
import os

def validate_audio_files(metadata_paths, wav_dir):
    print("Starting audio file validation...")
    bad_files = []
    
    for meta_path in metadata_paths:
        if not os.path.exists(meta_path):
            print(f"Metadata file not found: {meta_path}")
            continue

        print(f"Processing {meta_path}...")
        df = pd.read_csv(meta_path, sep='|', header=None, names=['id', 'text'])
        
        for index, row in tqdm(df.iterrows(), total=df.shape[0], desc=f"Validating {os.path.basename(meta_path)}"):
            file_id = row['id']
            wav_path = os.path.join(wav_dir, f"{file_id}.wav")
            
            if not os.path.exists(wav_path):
                print(f"  [Warning] File not found: {wav_path}")
                bad_files.append(file_id)
                continue
                
            try:
                sf.read(wav_path, frames=10)
            except Exception as e:
                print(f"  [ERROR] Corrupt file detected: {wav_path}")
                print(f"    > Reason: {e}")
                bad_files.append(file_id)

    if bad_files:
        print("\nValidation Complete: Found corrupt or missing files.")
        print("Please remove these from your metadata CSV files:")
        for file_id in bad_files:
            print(f"- {file_id}")
        print("\nIf you want me to automatically remove these, please confirm.")
    else:
        print("\nValidation Complete: All audio files are readable!")
        
    return bad_files

if __name__ == "__main__":
    METADATA_FILES = ["metadata_train.csv", "metadata_val.csv"]
    WAV_DIRECTORY = "ne_np_female/wavs_22k"
    
    corrupt_ids = validate_audio_files(METADATA_FILES, WAV_DIRECTORY)