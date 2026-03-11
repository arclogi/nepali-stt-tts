import logging

logger = logging.getLogger(__name__)

class ASRService:
    def __init__(self):
        logger.info("ASR Service facade initialized.")

    @property
    def model(self):
        from api.ml.registry import registry
        provider = registry.get_active("asr")
        return provider.model if provider else None

    def load_model(self, model_path: str = None, vocab_path: str = None):
        """Delegates to registry. If model_path/vocab_path are provided, we should ideally
        load a specific model, but registry handles the active DB model."""
        from api.ml.registry import registry
        # The registry handles the DB query and loading. We just ask it to load the active one.
        # But for backward compatibility, if someone calls this directly:
        logger.info("ASRService.load_model called. Delegating to ModelRegistry...")
        # Since we don't have an ID, we rely on registry.get_active which auto-activates the active model
        registry.get_active("asr")

    def reload_from_registry(self):
        """Fetches the currently active ASR model from the registry and reloads it."""
        from api.ml.registry import registry
        from api.utils.db import get_db_connection
        try:
            with get_db_connection() as conn:
                active = conn.execute("SELECT id FROM model_versions WHERE model_type = 'asr' AND is_active = 1").fetchone()
            if active:
                logger.info(f"MLOPS: Hot-swapping ASR weights to {active['id']} via registry...")
                registry.activate(active['id'])
        except Exception as e:
            logger.error(f"MLOPS_HOT_SWAP_FAILURE: {e}")

    def transcribe(self, audio_bytes: bytes) -> dict:
        import time
        from api.ml.registry import registry
        from api.utils.db import get_db_connection
        
        provider = registry.get_active("asr")
        if not provider:
            logger.error("ASR Provider not loaded via Registry.")
            return {"transcription": "Error: ASR Model not loaded.", "latency_ms": 0}

        try:
            # Phase 9: Shadow Deployment logic
            shadow_provider, shadow_percent = registry.get_shadow("asr")
            if shadow_provider and shadow_percent > 0:
                import random
                if random.randint(1, 100) <= shadow_percent:
                    logger.info(f"Shadow Routing: Executing parallel ASR inference on shadow model.")
                    # Run shadow inference in background or blockingly (simplified blocking for now)
                    import threading
                    def shadow_task():
                        try:
                            shadow_start = time.time()
                            res = shadow_provider.infer(audio_bytes)
                            shadow_latency = (time.time() - shadow_start) * 1000
                            # Log shadow metrics to DB
                            with get_db_connection() as conn:
                                conn.execute(
                                    "INSERT INTO model_metrics (model_id, metric_name, metric_value, dataset) VALUES (?, ?, ?, ?)",
                                    (shadow_provider.model_id, 'latency_ms', shadow_latency, 'live_shadow')
                                )
                                conn.commit()
                        except Exception as e:
                            logger.error(f"Shadow ASR Inference Failed: {e}")
                    threading.Thread(target=shadow_task, daemon=True).start()

<<<<<<< Updated upstream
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
            
=======
            # Execute main inference
            return provider.infer(audio_bytes)
>>>>>>> Stashed changes
        except Exception as e:
            logger.exception(f"ASR EXCEPTION: {str(e)}")
            return {"transcription": f"Internal Engine Error: {str(e)}", "latency_ms": 0}

# Global instance
asr_service = ASRService()
