import os
import sys
import logging
import tempfile
import torch
import numpy as np
import librosa
from typing import Dict, Any

sys.path.append(os.getcwd())

from api.ml.base import ASRProvider
from api.ml.storage import ArtifactStorage

logger = logging.getLogger(__name__)


class Wav2Vec2Provider(ASRProvider):
    def __init__(self):
        super().__init__()
        self.model = None
        self.processor = None
        self.decoder = None
        self.vad_model = None
        self.vad_utils = None
        self.device = None
        self.postprocessor = None

    def load(self, config: Dict[str, Any]) -> None:
        self.device = config.get("device", torch.device("cpu"))
        model_path = config["model_path"]
        vocab_path = config.get("vocab_path", os.path.join(model_path, "vocab.json"))
        # Use the corpus-built LM (49K unigrams, 111K bigrams, 63K trigrams)
        # Falls back to the old poem.arpa if nepali_lm.arpa doesn't exist yet
        lm_dir = os.path.join(os.path.dirname(vocab_path), "..")
        lm_path = os.path.join(lm_dir, "nepali_lm.arpa")
        if not os.path.exists(lm_path):
            lm_path = os.path.join(lm_dir, "poem.arpa")

        from asr.scripts.audio_processor import create_processor
        from transformers import Wav2Vec2ForCTC
        import warnings

        logger.info(f"Wav2Vec2Provider: Loading model from {model_path} onto {self.device}")

        # Safety Check: Does the directory even exist?
        if not os.path.exists(model_path):
            logger.error(f"Wav2Vec2Provider: Model path {model_path} does not exist. ASR will be disabled.")
            return

        try:
            if os.path.exists(vocab_path):
                self.processor = create_processor(vocab_path)
            else:
                logger.error(f"Wav2Vec2Provider: Vocab file {vocab_path} not found.")
                return

            with warnings.catch_warnings():
                warnings.filterwarnings("ignore", category=FutureWarning)
                self.model = Wav2Vec2ForCTC.from_pretrained(
                    model_path,
                    output_hidden_states=False,
                    output_attentions=False
                ).to(self.device)
            self.model.eval()
        except Exception as e:
            logger.error(f"Wav2Vec2Provider: Failed to load neural weights: {e}")
            self.model = None
            return

        # Load Silero VAD (Separate lifecycle)
        try:
            self.vad_model, self.vad_utils = torch.hub.load(
                repo_or_dir='snakers4/silero-vad',
                model='silero_vad',
                force_reload=False,
                verbose=False,
                trust_repo=True
            )
        except Exception as e:
            logger.warning(f"Wav2Vec2Provider: VAD loading failed (non-critical): {e}")

        if self.processor and os.path.exists(lm_path):
            try:
                from pyctcdecode import build_ctcdecoder
                vocab = self.processor.tokenizer.get_vocab()
                sorted_vocab = sorted(vocab.items(), key=lambda x: x[1])
                labels = [x[0] for x in sorted_vocab]
                # Tuned for the larger corpus LM:
                #   alpha=0.5 (LM weight) — moderate trust in LM, don't override acoustics
                #   beta=1.5  (word insertion bonus) — encourages word boundary insertion
                self.decoder = build_ctcdecoder(
                    labels=labels, kenlm_model_path=lm_path, alpha=0.5, beta=1.5
                )
                logger.info(f"Wav2Vec2Provider: LM decoder initialized from {os.path.basename(lm_path)}")
            except Exception as e:
                logger.warning(f"Wav2Vec2Provider: LM decoder init failed: {e}")

        # Initialize the Nepali post-processor with corpus word dictionary
        try:
            from asr.scripts.nepali_postprocessor import NepaliPostProcessor
            wordlist_path = os.path.join(lm_dir, "nepali_lm_wordlist.txt")
            self.postprocessor = NepaliPostProcessor(wordlist_path=wordlist_path)
        except Exception as e:
            logger.warning(f"Wav2Vec2Provider: Post-processor init failed (non-critical): {e}")

    def _apply_speech_filter(self, audio: np.ndarray, sr: int) -> np.ndarray:
        from scipy.signal import butter, lfilter
        nyq = 0.5 * sr
        # Low cutoff at 80Hz (was 300Hz) — preserves male voice fundamentals
        # and critical consonant energy in the 80-300Hz range.
        # High cutoff at 7500Hz — sufficient for Nepali phonemes.
        low = 80 / nyq
        high = 7500 / nyq
        b, a = butter(4, [low, high], btype='band')
        return lfilter(b, a, audio).astype(np.float32)

    def infer(self, audio: bytes) -> Dict[str, Any]:
        import time
        start_time = time.time()
        
        if not self.model:
            return {"transcription": "Error: Model not loaded.", "latency_ms": 0}

        fd, path = tempfile.mkstemp(suffix=".tmp")
        try:
            with os.fdopen(fd, 'wb') as tmp:
                tmp.write(audio)
            speech_array, sr = librosa.load(path, sr=16000, res_type='soxr_vhq')
        finally:
            if os.path.exists(path): os.remove(path)

        speech_array = self._apply_speech_filter(speech_array, 16000)

        if self.vad_model and len(speech_array) > 16000 * 5: # Only apply VAD if audio is > 5s
            try:
                get_speech_timestamps, _, _, _, _ = self.vad_utils
                audio_tensor = torch.from_numpy(speech_array).float()
                # Use slightly lower threshold to preserve fricatives like 's' and 'h'
                speech_timestamps = get_speech_timestamps(audio_tensor, self.vad_model, sampling_rate=16000, threshold=0.3)
                if speech_timestamps:
                    speech_segments = []
                    # 100ms silence gap between segments to prevent word boundary loss
                    silence_pad = np.zeros(1600, dtype=np.float32)
                    for i, ts in enumerate(speech_timestamps):
                        # Add 300ms (4800 samples) padding to prevent consonant clipping
                        start = max(0, ts['start'] - 4800)
                        end = min(len(speech_array), ts['end'] + 4800)
                        speech_segments.append(speech_array[start:end])
                        # Insert silence between segments (not after last)
                        if i < len(speech_timestamps) - 1:
                            speech_segments.append(silence_pad)
                    if speech_segments:
                        speech_array = np.concatenate(speech_segments)
            except Exception as e:
                logger.warning(f"VAD failed: {e}")

        inputs = self.processor(speech_array, sampling_rate=16000, return_tensors="pt", padding=True)
        input_values = inputs.input_values.to(self.device)

        with torch.no_grad():
            logits = self.model(input_values).logits

        confidence = 1.0
        if self.decoder:
            logits_np = logits.squeeze().cpu().numpy()
            # Wider beam for better search with the larger LM
            beams = self.decoder.decode_beams(logits_np, beam_width=25)
            transcription = beams[0][0]
            log_prob = beams[0][3]
            confidence = float(np.exp(log_prob / (len(transcription) + 1)))
        else:
            predicted_ids = torch.argmax(logits, dim=-1)
            transcription = self.processor.batch_decode(predicted_ids)[0]
            
        # --- Systematic Post-Processing (replaces all hardcoded string hacks) ---
        if self.postprocessor:
            transcription = self.postprocessor.process(transcription)
        else:
            # Minimal fallback: just clean whitespace
            import re
            transcription = re.sub(r'\s+', ' ', transcription).strip()
        # -------------------------------------------------------
        
        del input_values
        del logits
        
        from api.ml.base import clear_device_cache
        clear_device_cache()

        return {
            "transcription": transcription, 
            "confidence": round(confidence, 4),
            "latency_ms": int((time.time() - start_time) * 1000)
        }

    def train(self, config: Dict[str, Any]) -> None:
        """Executes actual fine-tuning using real ground-truth transcriptions from the dataset."""
        import torch
        from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor
        import os
        import glob
        import librosa
        import pandas as pd
        from api.ml.base import clear_device_cache

        job_id = config.get("job_id", "unknown")
        dataset_path = config.get("dataset_path")
        epochs = config.get("epochs", 3)
        batch_size = config.get("batch_size", 2)
        lr = config.get("learning_rate", 1e-4)
        device = config.get("device", "cpu")
        log_callback = config.get("log_callback")
        
        def stream_log(msg):
            if log_callback:
                log_callback(job_id, msg)
            logger.info(f"ASR_TRAIN: {msg}")

        output_dir = os.path.join(os.getcwd(), "models", "asr", job_id)
        os.makedirs(output_dir, exist_ok=True)

        # 1. Parse Metadata (line_index.tsv or metadata.csv)
        metadata = {}
        metadata_file = os.path.join(dataset_path, "line_index.tsv")
        if not os.path.exists(metadata_file):
            # Fallback search
            found = glob.glob(os.path.join(dataset_path, "**", "line_index.tsv"), recursive=True)
            if found: metadata_file = found[0]
        
        if os.path.exists(metadata_file):
            stream_log(f"Metadata index found: {metadata_file}. Parsing ground truth...")
            try:
                with open(metadata_file, "r", encoding="utf-8") as f:
                    for line in f:
                        parts = line.strip().split("\t")
                        if len(parts) >= 2:
                            metadata[parts[0]] = parts[1]
            except Exception as e:
                stream_log(f"Metadata parsing warning: {e}")
        else:
            stream_log("Metadata index (line_index.tsv) not found. Real fine-tuning requires transcriptions.")
            raise ValueError("Missing line_index.tsv for real training.")

        # 2. Discover and Map Audio Files
        audio_files = []
        for ext in ('*.wav', '*.mp3', '*.flac'):
            audio_files.extend(glob.glob(os.path.join(dataset_path, "**", ext), recursive=True))
        
        # Filter files that have metadata
        mapped_data = []
        for f in audio_files:
            base_name = os.path.splitext(os.path.basename(f))[0]
            if base_name in metadata:
                mapped_data.append((f, metadata[base_name]))
        
        if not mapped_data:
            stream_log(f"CRITICAL: No audio files with matching transcriptions found in {dataset_path}")
            raise ValueError("Dataset mapping failed. Ensure line_index.tsv matches audio filenames.")

        stream_log(f"Dataset mapped: {len(mapped_data)} samples. Starting scientific fine-tuning on {device}...")

        # 3. Load Model & Processor
        # Use active model as base if available, else standard prod model
        active_provider = self # Already loaded usually
        model_path = ArtifactStorage.resolve_path("asr/model/wav2vec2-xlsr-nepali/final")
        
        processor = Wav2Vec2Processor.from_pretrained(model_path)
        model = Wav2Vec2ForCTC.from_pretrained(model_path).to(device)
        model.train()
        
        # Optimize for MPS
        if device == "mps":
            # Some ops in Wav2Vec2 might need fallback to CPU on older MPS versions
            os.environ["PYTORCH_ENABLE_MPS_FALLBACK"] = "1"
        
        optimizer = torch.optim.AdamW(model.parameters(), lr=lr)

        # 4. Scientific Training Loop
        for epoch in range(epochs):
            total_epoch_loss = 0
            # Shuffle mapped data
            import random
            random.shuffle(mapped_data)
            
            for i in range(0, len(mapped_data), batch_size):
                batch_samples = mapped_data[i : i + batch_size]
                
                batch_inputs = []
                batch_labels = []
                
                for f, text in batch_samples:
                    try:
                        # Load and resample
                        speech, _ = librosa.load(f, sr=16000)
                        # Process speech
                        input_values = processor(speech, sampling_rate=16000, return_tensors="pt").input_values
                        # Process text
                        # Process text labels
                        labels = processor.tokenizer(text).input_ids
                        
                        batch_inputs.append(input_values.squeeze(0))
                        batch_labels.append(torch.tensor(labels))
                    except Exception as e:
                        logger.warning(f"Failed to process {f}: {e}")

                if not batch_inputs: continue

                # Manual padding for the batch
                max_input_len = max(x.shape[0] for x in batch_inputs)
                max_label_len = max(x.shape[0] for x in batch_labels)
                
                padded_inputs = torch.zeros(len(batch_inputs), max_input_len)
                # Pad labels with -100 (ignored by CTC loss)
                padded_labels = torch.full((len(batch_labels), max_label_len), -100, dtype=torch.long)
                
                for j, x in enumerate(batch_inputs):
                    padded_inputs[j, :x.shape[0]] = x
                for j, x in enumerate(batch_labels):
                    padded_labels[j, :x.shape[0]] = x
                
                # Forward/Backward
                inputs = padded_inputs.to(device)
                targets = padded_labels.to(device)
                
                outputs = model(inputs, labels=targets)
                loss = outputs.loss
                
                if torch.isnan(loss):
                    stream_log("Warning: NaN loss detected. Skipping step.")
                    continue

                optimizer.zero_grad()
                loss.backward()
                optimizer.step()
                
                total_epoch_loss += loss.item()
                if (i // batch_size) % 5 == 0:
                    stream_log(f"Epoch {epoch+1}/{epochs} | Progress: {i}/{len(mapped_data)} | Batch Loss: {loss.item():.4f}")
                
                clear_device_cache()

            num_batches = max(1, len(mapped_data) // batch_size)
            avg_loss = total_epoch_loss / num_batches
            stream_log(f"Completed Epoch {epoch+1}/{epochs} | Avg Epoch Loss: {avg_loss:.4f}")
                
        # 5. Save Artifacts
        model.save_pretrained(output_dir)
        processor.save_pretrained(output_dir)
        
        # Save additional config if exists
        vocab_file = os.path.join(model_path, "vocab.json")
        if os.path.exists(vocab_file):
            import shutil
            shutil.copy2(vocab_file, os.path.join(output_dir, "vocab.json"))

        stream_log(f"Production fine-tuning complete. Scientific weights secured at {output_dir}")

    def unload(self) -> None:
        self.model = None
        self.processor = None
        self.decoder = None
        self.vad_model = None
        self.vad_utils = None
