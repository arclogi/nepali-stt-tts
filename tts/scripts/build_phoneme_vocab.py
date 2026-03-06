import pandas as pd
from TTS.tts.utils.text.phonemizers import ESpeak
from tqdm import tqdm
import os
import sys
import shutil

# Ensure espeak-ng is available
if shutil.which("espeak-ng") is None:
    espeak_path = os.getenv("ESPEAK_PATH")
    if espeak_path:
        os.environ["PATH"] += os.pathsep + espeak_path
    else:
        raise RuntimeError(
            "eSpeak NG not found. Please install it or set the ESPEAK_PATH environment variable."
        )

def build_vocab(metadata_path):
    print(f"Loading metadata from {metadata_path}...")
    df = pd.read_csv(metadata_path, sep='|', header=None, names=['id', 'text'])
    
    try:
        phonemizer = ESpeak(language='ne')
    except Exception as e:
        print(f"Error initializing ESpeak: {e}")
        return

    vocab = set()
    empty_count = 0
    total = len(df)
    
    print("Phonemizing dataset...")
    for text in tqdm(df['text'], desc="Building Phoneme Vocab"):
        try:
            phonemes = phonemizer.phonemize(text, separator='')
            if not phonemes or not phonemes.strip():
                empty_count += 1
                continue
            for char in phonemes:
                vocab.add(char)
        except Exception as e:
            continue

    print("\n========================================")
    print("PHONEME VOCABULARY RESULTS")
    print("========================================")
    print(f"Total lines processed: {total}")
    print(f"Lines with empty phonemes: {empty_count}")
    
    if total > 0:
        success_rate = ((total-empty_count)/total)*100
        print(f"Success rate: {success_rate:.2f}%")
        
    print(f"Unique phonemes found ({len(vocab)}):")
    sorted_vocab = "".join(sorted(list(vocab)))
    print(f"Vocab: {sorted_vocab}")
    print("========================================")

if __name__ == "__main__":
    build_vocab("metadata_cleaned.csv")
