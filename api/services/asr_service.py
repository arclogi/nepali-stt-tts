import torch
import librosa
import numpy as np
import os
import io
import soundfile as sf
from transformers import Wav2Vec2ForCTC
import sys
import tempfile

# Ensure the root directory is in sys.path
sys.path.append(os.getcwd())

from asr.scripts.audio_processor import create_processor

class ASRService:
    def __init__(self):
        self.model = None
        self.processor = None
        self.device = torch.device("mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else "cpu")
        print(f"ASR Service initialized on {self.device}")

    def load_model(self, model_path: str = "/app/asr/model/wav2vec2-xlsr-nepali/final", vocab_path: str = "/app/asr/model/wav2vec2-xlsr-nepali/final/vocab.json"):
        print(f"Loading ASR model from {model_path}...")
        try:
            if not os.path.exists(model_path):
                print(f"Warning: Model path {model_path} does not exist.")
                return

            self.processor = create_processor(vocab_path)
            self.model = Wav2Vec2ForCTC.from_pretrained(model_path).to(self.device)
            self.model.eval()
            print("ASR Model loaded successfully.")
        except Exception as e:
            print(f"Failed to load ASR model: {e}")
            self.model = None

    def transcribe(self, audio_bytes: bytes) -> dict:
        import time
        start_time = time.time()
        print(f"ASR: Received {len(audio_bytes)} bytes")
        
        if self.model is None:
            return {"transcription": "Error: ASR Model not loaded.", "latency_ms": 0}

        try:
            speech_array = None
            sr = None

            # Path 1: Attempt direct soundfile read (Fast)
            try:
                print("ASR: Attempting soundfile read...")
                speech_array, sr = sf.read(io.BytesIO(audio_bytes))
                print(f"ASR: Soundfile success. SR={sr}, Shape={speech_array.shape if speech_array is not None else 'None'}")
            except Exception as e:
                print(f"ASR: Soundfile failed: {e}")
                # Path 2: Fallback to librosa via temporary file (Robust for WebM/OGG)
                print("ASR: Attempting librosa fallback...")
                fd, path = tempfile.mkstemp(suffix=".tmp")
                try:
                    with os.fdopen(fd, 'wb') as tmp:
                        tmp.write(audio_bytes)
                    
                    # Librosa load will use audioread backends if soundfile fails
                    speech_array, sr = librosa.load(path, sr=16000)
                    print(f"ASR: Librosa success. SR={sr}")
                except Exception as le:
                    print(f"ASR: Librosa failed: {le}")
                finally:
                    if os.path.exists(path):
                        os.remove(path)

            if speech_array is None:
                raise ValueError("Could not decode audio data. Unsupported format. Note: FFmpeg is missing on this system.")

            # Normalization
            if len(speech_array.shape) > 1:
                speech_array = np.mean(speech_array, axis=1)

            # Ensure 16kHz
            if sr != 16000:
                print(f"ASR: Resampling from {sr} to 16000")
                speech_array = librosa.resample(y=speech_array, orig_sr=sr, target_sr=16000)
            
            # Prepare input
            print("ASR: Preparing tensors...")
            inputs = self.processor(speech_array, sampling_rate=16000, return_tensors="pt", padding=True)
            input_values = inputs.input_values

            # Inference with Hardware Fallback
            print(f"ASR: Running inference on {self.device}...")
            try:
                with torch.no_grad():
                    logits = self.model(input_values.to(self.device)).logits
            except Exception as e:
                print(f"ASR: Hardware inference failed ({self.device}), falling back to CPU: {e}")
                #move model temporarily to cpu fror fallback
                self.model.to("cpu")
                with torch.no_grad():
                    logits = self.model(input_values.to("cpu")).logits
                #move back to original devices
                self.model.to(self.device)

            # Decode
            predicted_ids = torch.argmax(logits, dim=-1)
            transcription = self.processor.batch_decode(predicted_ids)[0]
            
            latency_ms = int((time.time() - start_time) * 1000)
            return {"transcription": transcription, "latency_ms": latency_ms}
            
        except Exception as e:
            import traceback
            print(f"ASR EXCEPTION: {str(e)}")
            traceback.print_exc()
            return {"transcription": f"Internal Engine Error: {str(e)}", "latency_ms": 0}

# Global instance
asr_service = ASRService()
