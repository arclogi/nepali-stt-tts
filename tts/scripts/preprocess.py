import os
import librosa
import soundfile as sf
from tqdm import tqdm
import pandas as pd
from concurrent.futures import ProcessPoolExecutor, as_completed

def resample_wav(args):
    input_wav, output_wav, target_sr = args
    try:
        if os.path.exists(output_wav):
            return True, None
        
        y, s = librosa.load(input_wav, sr=target_sr, mono=True)
        sf.write(output_wav, y, target_sr)
        return True, None
    except Exception as e:
        return False, f"Error processing {input_wav}: {e}"

def preprocess_audio(input_dir, output_dir, metadata_path, target_sr=22050, max_workers=4):
    if not os.path.exists(output_dir):
        os.makedirs(output_dir, exist_ok=True)
        print(f"Created output directory: {output_dir}")
        
    print(f"Preprocessing audio from {input_dir} to {output_dir} at {target_sr}Hz...")
    
    df = pd.read_csv(metadata_path, sep='|', header=None, names=['id', 'text'])
    
    tasks = []
    for _, row in df.iterrows():
        file_id = row['id']
        input_wav = os.path.join(input_dir, f"{file_id}.wav")
        output_wav = os.path.join(output_dir, f"{file_id}.wav")
        
        if os.path.exists(input_wav):
            tasks.append((input_wav, output_wav, target_sr))
        else:
            print(f"Warning: Source file {input_wav} not found.")

    success_count = 0
    with ProcessPoolExecutor(max_workers=max_workers) as executor:
        futures = {executor.submit(resample_wav, task): task for task in tasks}
        
        for future in tqdm(as_completed(futures), total=len(tasks), desc="Resampling"):
            success, error_msg = future.result()
            if success:
                success_count += 1
            else:
                print(error_msg)
                
    print(f"\nSuccessfully processed {success_count} out of {len(tasks)} files.")

if __name__ == "__main__":
    # Corrected path to the original 48kHz WAVs
    input_wavs_dir = "ne_np_female/wavs" 
    output_wavs_dir = "ne_np_female/wavs_22k"
    
    # Use the cleaned metadata file which lists all audio files
    metadata_file = "metadata_cleaned.csv" 
    
    # Check if the input directory exists
    if not os.path.exists(input_wavs_dir):
        print(f"[ERROR] The source WAV directory was not found: {input_wavs_dir}")
        print("Please ensure your original 48kHz .wav files are in that folder.")
    else:
        preprocess_audio(input_wavs_dir, output_wavs_dir, metadata_file)
