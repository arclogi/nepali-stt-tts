import os
import librosa
import soundfile as sf
from tqdm import tqdm
import pandas as pd

def resample_wav(input_path, output_path, target_sr):
    try:
        # Load audio (librosa resamples on load if sr is specified)
        y, s = librosa.load(input_path, sr=target_sr, mono=True)
        
        # Save audio
        sf.write(output_path, y, target_sr)
        return True
    except Exception as e:
        print(f"Error processing {input_path}: {e}")
        return False

def preprocess_audio(input_dir, output_dir, metadata_path, target_sr=22050):
    if not os.path.exists(output_dir):
        if not os.path.exists(output_dir): # Check again to be safe
             os.makedirs(output_dir, exist_ok=True)
        print(f"Created output directory: {output_dir}")
        
    print(f"Preprocessing audio from {input_dir} to {output_dir} at {target_sr}Hz...")
    
    # Read metadata
    df = pd.read_csv(metadata_path, sep='|', header=None, names=['id', 'text'])
    
    tasks = []
    for idx, row in df.iterrows():
        file_id = row['id']
        input_wav = os.path.join(input_dir, f"{file_id}.wav")
        output_wav = os.path.join(output_dir, f"{file_id}.wav")
        
        if os.path.exists(input_wav):
            tasks.append((input_wav, output_wav))
        else:
            print(f"Warning: File {input_wav} not found.")

    # Process sequentially
    success_count = 0
    for input_wav, output_wav in tqdm(tasks, desc="Resampling"):
        if resample_wav(input_wav, output_wav, target_sr):
            success_count += 1
        
    print(f"Successfully processed {success_count} out of {len(tasks)} files.")

if __name__ == "__main__":
    input_wavs = "ne_np_female/wavs"
    output_wavs = "ne_np_female/wavs_22k"
    metadata_file = "metadata_cleaned.csv"
    
    preprocess_audio(input_wavs, output_wavs, metadata_file)