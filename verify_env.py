
import numpy as np
import librosa
import soundfile as sf
import io
import sys

def verify_librosa():
    print(f"Python version: {sys.version}")
    print(f"Numpy version: {np.__version__}")
    print(f"Librosa version: {librosa.__version__}")
    
    sr = 22050
    wav = np.random.uniform(-1, 1, sr).astype(np.float32)
    
    try:
        print("Testing pitch shift...")
        shifted = librosa.effects.pitch_shift(y=wav, sr=sr, n_steps=-4.0)
        print("Pitch shift successful.")
        return True
    except Exception as e:
        print(f"Pitch shift FAILED: {e}")
        return False

if __name__ == "__main__":
    verify_librosa()
