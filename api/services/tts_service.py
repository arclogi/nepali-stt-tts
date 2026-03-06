
import os
import torch
import numpy as np
import io
import soundfile as sf
import sys
from TTS.utils.synthesizer import Synthesizer

# Ensure the root directory is in sys.path
sys.path.append(os.getcwd())

class TTSService:
    def __init__(self):
        self.synthesizer = None
        self.device = "mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else "cpu"
        print(f"TTS Service initialized on {self.device}")

    def load_model(self, 
                   checkpoint_path: str = "/app/tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000/best_model.pth", 
                   config_path: str = "/app/tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000/config.json"):
        print(f"Loading TTS model from {checkpoint_path}...")
        try:
            if not os.path.exists(checkpoint_path):
                print(f"Warning: TTS Checkpoint {checkpoint_path} not found.")
                return
            if not os.path.exists(config_path):
                print(f"Warning: TTS Config {config_path} not found.")
                return

            self.synthesizer = Synthesizer(
                tts_checkpoint=checkpoint_path,
                tts_config_path=config_path,
                use_cuda=(self.device == "cuda")
            )
            print("TTS Model loaded successfully.")
        except Exception as e:
            print(f"Failed to load TTS model: {e}")
            self.synthesizer = None

    def synthesize(self, text: str, voice: str = "Kriti-Neural-v1") -> dict:
        import time
        import librosa
        start_time = time.time()
        
        if self.synthesizer is None:
            return {"audio_content": None, "latency_ms": 0, "error": "TTS Model not loaded."}

        try:
            # Generate wav
            wav = self.synthesizer.tts(text)
            wav = np.array(wav).astype(np.float32) # Cast to float32 for librosa
            sr = self.synthesizer.output_sample_rate

            # Apply Deep Voice effect if requested
            if voice == "Deep-Voice-v2":
                # Shift pitch down by 4 semitones for a deeper, masculine tone
                # Ensure we use float32
                wav = librosa.effects.pitch_shift(y=wav, sr=sr, n_steps=-4.0)
            
            # Convert to bytes
            buffer = io.BytesIO()
            sf.write(buffer, wav, sr, format='WAV')
            buffer.seek(0)
            
            latency_ms = int((time.time() - start_time) * 1000)
            return {
                "audio_content": buffer.read(),
                "latency_ms": latency_ms,
                "sample_rate": sr,
                "error": None
            }
            
        except Exception as e:
            print(f"Error during synthesis: {e}")
            return {"audio_content": None, "latency_ms": 0, "sample_rate": 0, "error": str(e)}

# Global instance
tts_service = TTSService()
