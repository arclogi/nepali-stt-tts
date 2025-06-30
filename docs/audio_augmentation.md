# Audio Augmentation Notebook Documentation

## Overview
This Jupyter Notebook provides a set of tools for audio data augmentation, processing, and analysis. It includes functionality to:
- Generate requirements.txt files for Python packages
- Load and resample audio files
- Process audio datasets and metadata files
- Perform audio visualization and augmentation
- Filter and prepare datasets for further processing

## Requirements
The notebook requires the following Python packages:
```python
packages = [
    'pandas',
    'nlpaug',
    'numpy',
    'librosa',
    'matplotlib',
    'soundfile',
    'scipy',
    'torch',
    'torchaudio',
]
```

## Notebook Structure

### 1. Package Requirements Generation
The notebook includes a function to generate a `requirements.txt` file from the listed packages:
```python
def generate_requirements(filename='requirements.txt'):
    with open(filename, 'w') as f:
        for pkg in packages:
            version = get_version(pkg)
            if version:
                f.write(f"{pkg}=={version}\n")
            else:
                f.write(f"{pkg}\n")
    print(f"Generated {filename}")
```

### 2. Audio Processing
The notebook provides functionality to:
- Load audio files using `librosa`
- Resample audio to 16kHz using `torchaudio`
- Save processed audio using `soundfile`

Example audio loading and resampling:
```python
waveform, sr = librosa.load(r'../audio/audio.wav', sr=None)
if sr != 16000:
    waveform_tensor = torch.from_numpy(waveform).unsqueeze(0)
    resampler = torchaudio.transforms.Resample(orig_freq=sr, new_freq=16000)
    waveform_resampled = resampler(waveform_tensor)
    waveform = waveform_resampled.squeeze(0).numpy()
    sr = 16000
```

### 3. Dataset Processing
The notebook includes functions to:
- Gather all .flac files from a directory
- Filter metadata TSV files based on available audio files
- Create filtered datasets

Example dataset processing:
```python
# Gather all .flac file names
flac_files = set()
for root, _, files in os.walk(data_dir):
    for file in files:
        if file.lower().endswith(".flac"):
            flac_files.add(os.path.splitext(file)[0])

# Filter TSV file based on available audio files
df = pd.read_csv(tsv_path, sep="\t", header=None, names=["utt", "spk", "text"])
filtered_df = df[df["utt"].isin(flac_files)]
filtered_df.to_csv("filtered.tsv", sep='\t', index=False, header=False)
```

### 4. Audio Visualization
The notebook includes functionality to visualize audio data using `librosa.display` and `matplotlib`:
```python
import librosa.display
import matplotlib.pyplot as plt
```

## Usage
1. Install the required packages using the generated `requirements.txt`
2. Place your audio files in the appropriate directory structure
3. Update the paths in the notebook to point to your audio and metadata files
4. Run the notebook cells sequentially to perform the desired operations

## File Structure
The notebook expects the following directory structure:
```
project_root/
├── audio/
│   └── audio.wav
├── data/
│   └── (contains .flac files)
└── utt_spk_text.tsv (metadata file)
```

## Outputs
The notebook generates:
- `requirements.txt` - Python package requirements
- `filtered.tsv` - Filtered metadata file
- Processed audio files
- Visualizations of audio data

## Dependencies
The notebook uses several audio processing and machine learning libraries:
- `librosa` for audio loading and analysis
- `torchaudio` for audio resampling
- `nlpaug` for audio augmentation
- `pandas` for data manipulation
- `matplotlib` for visualization

## Notes
- The notebook assumes audio files are in FLAC format by default
- Audio is resampled to 16kHz for consistency
- Metadata filtering ensures only files with corresponding audio are kept
- The notebook can be extended with additional augmentation techniques from `nlpaug`
