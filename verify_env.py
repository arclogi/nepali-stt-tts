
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
    # Use a real sine wave instead of random noise to be more realistic
    t = np.linspace(0, 1, sr)
    wav = np.sin(2 * np.pi * 440 * t).astype(np.float32)
    
    try:
        print("Testing pitch shift (CPU/STFT)...")
        # Ensure wav is contiguous and float32
        wav = np.ascontiguousarray(wav, dtype=np.float32)
        shifted = librosa.effects.pitch_shift(y=wav, sr=sr, n_steps=-4.0)
        print(f"Pitch shift successful. Output shape: {shifted.shape}")
        return True
    except Exception as e:
        print(f"Pitch shift FAILED: {e}")
        if "ufunc '_phasor_angles'" in str(e):
            print("\n💡 DIAGNOSIS: This error usually occurs due to a mismatch between librosa and numpy 1.24+.")
            print("FIX: Try 'pip install \"numpy<2.0.0\"' or check if you need to downgrade numpy to 1.23.5.")
        return False

if __name__ == "__main__":
    verify_librosa()
