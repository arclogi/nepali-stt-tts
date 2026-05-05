import os
import torch
import numpy as np
import io
import soundfile as sf
import re
import logging
from typing import Dict, Any
from api.ml.base import TTSProvider

logger = logging.getLogger(__name__)


class VITSProvider(TTSProvider):
    def __init__(self):
        self.synthesizer = None
        self.device = None

    def load(self, config: Dict[str, Any]) -> None:
        model_path = config["model_path"]
        config_path = config["config_path"]
        self.device = config.get("device", torch.device("cpu"))

        from TTS.utils.synthesizer import Synthesizer
        import warnings

        logger.info(f"VITSProvider: Loading model from {model_path} onto {self.device}")

        if not os.path.exists(model_path):
            raise FileNotFoundError(f"VITSProvider: Model file {model_path} does not exist.")

        if not os.path.exists(config_path):
            raise FileNotFoundError(f"VITSProvider: Config file {config_path} does not exist.")

        _original_torch_load = torch.load

        def _patched_torch_load(*args, **kwargs):
            if 'weights_only' not in kwargs:
                kwargs['weights_only'] = False
            return _original_torch_load(*args, **kwargs)

        try:
            torch.load = _patched_torch_load
            with warnings.catch_warnings():
                warnings.filterwarnings("ignore", category=UserWarning, message=".*weights_only.*")
                warnings.filterwarnings("ignore", category=FutureWarning)
                self.synthesizer = Synthesizer(
                    tts_checkpoint=model_path,
                    tts_config_path=config_path,
                    use_cuda=(self.device.type == "cuda"),
                )
        except Exception as e:
            logger.error(f"VITSProvider: Failed to initialize synthesizer: {e}")
            self.synthesizer = None
        finally:
            torch.load = _original_torch_load

    def normalize_nepali_text(self, text: str) -> str:
        acronym_map = {
            r'\bAPI\b': 'एपिआई', r'\bSMS\b': 'एसएमएस', r'\bAI\b': 'एआई',
            r'\bASR\b': 'एएसआर', r'\bTTS\b': 'टीटीएस', r'\bLab\b': 'ल्याब',
            r'\bApp\b': 'एप', r'\bWeb\b': 'वेब'
        }
        for pattern, replacement in acronym_map.items():
            text = re.sub(pattern, replacement, text, flags=re.IGNORECASE)

        lines = text.splitlines()
        processed_lines = []
        for line in lines:
            line = line.strip()
            if not line:
                continue
            if line[-1] not in "।,.?!()":
                line += " ।"
            processed_lines.append(line)

        text = " ".join(processed_lines)

        digit_map = {
            '०': 'शून्य', '१': 'एक', '२': 'दुई', '३': 'तीन', '४': 'चार',
            '५': 'पाँच', '६': 'छ', '७': 'सात', '८': 'आठ', '९': 'नौ',
            '0': 'शून्य', '1': 'एक', '2': 'दुई', '3': 'तीन', '4': 'चार',
            '5': 'पाँच', '6': 'छ', '7': 'सात', '8': 'आठ', '9': 'नौ'
        }
        for d, word in digit_map.items():
            text = text.replace(d, word)

        nukta_map = {'ड़': 'ड', 'ढ़': 'ढ', 'फ़': 'फ', 'ज़': 'ज', 'ख़': 'ख', 'ग़': 'ग'}
        for k, v in nukta_map.items():
            text = text.replace(k, v)
        text = text.replace('\u093c', '')

        allowed_chars = (
            " \u0901\u0902\u0903\u0905\u0906\u0907\u0908\u0909\u090a\u090b\u090f\u0910\u0913\u0914"
            "\u0915\u0916\u0917\u0918\u0919\u091a\u091b\u091c\u091d\u091e\u091f\u0920\u0921\u0922"
            "\u0923\u0924\u0925\u0926\u0927\u0928\u092a\u092b\u092c\u092d\u092e\u092f\u0930\u0932"
            "\u0935\u0936\u0937\u0938\u0939\u093e\u093f\u0940\u0941\u0942\u0943\u0947\u0948\u094b"
            "\u094c\u094d\u0964,.?!()"
        )
        
        sanitized = "".join([c for c in text if c in allowed_chars])
        return re.sub(r'\s+', ' ', sanitized).strip()

    def infer(self, text: str, **kwargs) -> Dict[str, Any]:
        import time
        import librosa
        from scipy.signal import butter, lfilter
        
        start_time = time.time()
        voice = kwargs.get("voice", "Kriti-Neural-v1")
        tempo = kwargs.get("tempo", 1.0)
        pitch = kwargs.get("pitch", 0.0)

        sanitized_text = self.normalize_nepali_text(text)
        
        if not sanitized_text or not self.synthesizer:
            return {"audio_content": None, "latency_ms": 0, "error": "Invalid text or model unloaded."}

        try:
            # Configure naturalness parameters for Sagar (VTLN optimization)
            # 0.72 is the 'naturalness' sweet spot to prevent robotic ringing
            is_sagar = voice == "Deep-Voice-v2"
            # Training corpus pooled several female speakers without speaker
            # conditioning, so VITS' prior is multi-modal. Pin the RNG and
            # narrow the sampling noise so every synthesis lands on the same
            # mode (one consistent voice) instead of drifting between speakers.
            #
            # LOCKED DEFAULT VOICE — Kritish validated the timbre produced by
            # (seed=1337, noise_scale=0.333, noise_scale_w=0.5) on 2026-04-30
            # and approved it as the default Kriti voice. Do not retune these
            # three constants without re-validating the resulting voice.
            seed = 1337
            torch.manual_seed(seed)
            np.random.seed(seed)
            if torch.cuda.is_available():
                torch.cuda.manual_seed_all(seed)
            ns = 0.4 if is_sagar else 0.333
            nsw = 0.5 if is_sagar else 0.5
            ls = 1.05 if is_sagar else tempo

            wav = self.synthesizer.tts(
                sanitized_text,
                split_sentences=False,
                noise_scale=ns,
                noise_scale_w=nsw,
                length_scale=ls
            )
            wav = np.array(wav).astype(np.float32)
            sr = self.synthesizer.output_sample_rate

            # Secondary time stretch if tempo is significantly adjusted via UI
            if abs(tempo - 1.0) > 0.05 and not is_sagar:
                wav = librosa.effects.time_stretch(y=wav, rate=tempo)
            
            if abs(pitch) > 0.01:
                wav = librosa.effects.pitch_shift(y=wav, sr=sr, n_steps=pitch, res_type='soxr_vhq')

            padding_len = int(0.15 * sr)
            padding = np.zeros(padding_len, dtype=np.float32)
            wav = np.concatenate([padding, wav, padding])

            if len(wav) > 0:
                nyq = 0.5 * sr
                
                # --- Advanced Post-Processing (VTLN Style) ---
                # 1. Fundamental cleanup
                normal_cutoff = 65 / nyq # Lower cutoff for richer male lows
                b, a = butter(5, normal_cutoff, btype='high', analog=False)
                wav = lfilter(b, a, wav)

                if is_sagar:
                    # 2. Broad Masculine Warmth (Low-Pass Filter for warmth)
                    # Boosts low-mids (up to 400Hz) broadly instead of a single peak
                    b_s, a_s = butter(2, 400 / nyq, btype='low')
                    # Simulating a shelf boost by adding filtered signal
                    wav = wav + (0.35 * lfilter(b_s, a_s, wav))
                    
                    # 3. High-Fidelity Male Projection
                    # Using a moderated pitch shift that preserves more formants
                    wav_cont = np.ascontiguousarray(wav, dtype=np.float32)
                    wav = librosa.effects.pitch_shift(y=wav_cont, sr=sr, n_steps=-2.5, res_type='soxr_vhq')
                    
                    # 4. De-Esser (Reduce harshness in shifted sibilance)
                    # Smooths out high-freq spikes above 6kHz
                    b_h, a_h = butter(2, 6000 / nyq, btype='high')
                    highs = lfilter(b_h, a_h, wav)
                    wav = wav - (0.1 * highs) # Gentle reduction
                else:
                    # Original Exciter for female voice (Kriti)
                    exciter_cutoff = 5000 / nyq
                    be, ae = butter(2, exciter_cutoff, btype='high')
                    high_freq = lfilter(be, ae, wav)
                    wav = wav + (0.15 * np.tanh(high_freq * 2.0))

                # Final Normalize and Warmth
                max_val = np.max(np.abs(wav))
                if max_val > 0:
                    wav = wav / max_val
                
                wav = np.tanh(wav * 1.02) # Subtle analog warming
                wav = wav * 0.9 
            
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
            logger.error(f"VITS synthesis error: {e}")
            return {"audio_content": None, "latency_ms": 0, "sample_rate": 0, "error": str(e)}

    def train(self, config: Dict[str, Any]) -> None:
        raise NotImplementedError(
            "TTS fine-tuning is not implemented. The voice model is locked to the "
            "approved Kriti voice. To retrain, contact the model training team."
        )

    def unload(self) -> None:
        self.synthesizer = None
