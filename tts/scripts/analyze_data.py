import os
import pandas as pd
import librosa
import numpy as np
import matplotlib.pyplot as plt
from tqdm import tqdm
from concurrent.futures import ThreadPoolExecutor

def analyze_audio(wav_path):
    try:
        # Load only metadata first to be fast
        duration = librosa.get_duration(path=wav_path)
        sr = librosa.get_samplerate(wav_path)
        return duration, sr
    except Exception as e:
        return None, None

def analyze_dataset(metadata_path, wavs_dir, output_plot_path):
    print(f"Analyzing dataset using metadata: {metadata_path}")
    
    # Load metadata (using | as separator as per previous step)
    df = pd.read_csv(metadata_path, sep='|', header=None, names=['id', 'text'])
    
    durations = []
    sample_rates = []
    text_lengths = []
    
    print("Gathering audio statistics...")
    
    # Use ThreadPoolExecutor for faster I/O
    with ThreadPoolExecutor() as executor:
        futures = []
        for idx, row in df.iterrows():
            wav_path = os.path.join(wavs_dir, f"{row['id']}.wav")
            futures.append(executor.submit(analyze_audio, wav_path))
            text_lengths.append(len(row['text']))

        for future in tqdm(futures, total=len(futures)):
            dur, sr = future.result()
            if dur is not None:
                durations.append(dur)
                sample_rates.append(sr)
            else:
                # Handle error case (should have been filtered but good to be safe)
                durations.append(0)
                sample_rates.append(0)

    # Convert to numpy arrays for stats
    durations = np.array(durations)
    text_lengths = np.array(text_lengths)
    
    # Statistics
    total_hours = np.sum(durations) / 3600
    unique_srs = np.unique(sample_rates)
    
    print("\n" + "="*40)
    print("DATASET STATISTICS")
    print("="*40)
    print(f"Total files: {len(df)}")
    print(f"Total duration: {total_hours:.2f} hours")
    print(f"Sample Rate(s): {unique_srs}")
    
    print("\nAudio Duration (seconds):")
    print(f"  Min: {np.min(durations):.2f}")
    print(f"  Max: {np.max(durations):.2f}")
    print(f"  Mean: {np.mean(durations):.2f}")
    print(f"  Median: {np.median(durations):.2f}")
    
    print("\nText Length (characters):")
    print(f"  Min: {np.min(text_lengths)}")
    print(f"  Max: {np.max(text_lengths)}")
    print(f"  Mean: {np.mean(text_lengths):.2f}")
    
    # Character Set Analysis
    all_text = "".join(df['text'].tolist())
    unique_chars = sorted(list(set(all_text)))
    print("\nCharacter Set (Vocabulary):")
    print(f"Count: {len(unique_chars)}")
    print(f"Characters: {''.join(unique_chars)}")

    # Visualization
    fig, ax = plt.subplots(1, 2, figsize=(15, 5))
    
    # Audio Duration Histogram
    ax[0].hist(durations, bins=50, color='skyblue', edgecolor='black')
    ax[0].set_title('Audio Duration Distribution')
    ax[0].set_xlabel('Duration (s)')
    ax[0].set_ylabel('Count')
    
    # Text Length Histogram
    ax[1].hist(text_lengths, bins=50, color='lightgreen', edgecolor='black')
    ax[1].set_title('Text Length Distribution')
    ax[1].set_xlabel('Length (chars)')
    ax[1].set_ylabel('Count')
    
    plt.tight_layout()
    plt.savefig(output_plot_path)
    print(f"\nAnalysis plots saved to {output_plot_path}")

if __name__ == "__main__":
    metadata_file = "metadata_cleaned.csv"
    wavs_folder = "ne_np_female/wavs"
    output_plot = "dataset_analysis.png"
    
    analyze_dataset(metadata_file, wavs_folder, output_plot)
