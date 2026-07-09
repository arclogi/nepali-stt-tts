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
                active = conn.execute("SELECT id FROM model_versions WHERE model_type = 'asr' AND is_active = TRUE").fetchone()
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
            return {"transcription": "Error: ASR Model not loaded.", "latency_ms": 0,
                    "error": "ASR model not loaded."}

        # NST-117 D3: opt-in inference cache (default OFF → fully inert). Key is
        # namespaced by the active model_id so a hot-swap invalidates for free.
        from api.services import inference_cache as _cache
        cache_key = _cache.asr_key(audio_bytes, getattr(provider, "model_id", None)) if _cache.enabled() else None
        if cache_key:
            cached = _cache.get_asr(cache_key)
            if cached is not None:
                return cached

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
                                    "INSERT INTO model_metrics (model_id, metric_name, metric_value, dataset) VALUES (%s, %s, %s, %s)",
                                    (shadow_provider.model_id, 'latency_ms', shadow_latency, 'live_shadow')
                                )
                                conn.commit()
                        except Exception as e:
                            logger.error(f"Shadow ASR Inference Failed: {e}")
                    threading.Thread(target=shadow_task, daemon=True).start()

            # Execute main inference
            result = provider.infer(audio_bytes) or {}

            # Normalize the failure signal. The provider's legacy contract is a
            # `transcription` prefixed "Error:"/"Internal Engine Error:" with no
            # separate flag; surface an explicit `error` key so the worker can
            # refund + skip history without string-sniffing (audit H3).
            if result.get("error") is None:
                text = result.get("transcription") or ""
                result["error"] = text if (
                    text.startswith("Error:") or text.startswith("Internal Engine Error:")
                ) else None

            # Only cache genuine successes — never a transient engine error.
            if cache_key and not result.get("error"):
                _cache.set_asr(cache_key, result)
            return result
        except Exception as e:
            # Audit H23: do NOT echo the raw exception string back to the
            # client (it lands in /asr/status JSON for unauthenticated
            # guests). Log full detail server-side under an opaque trace id
            # so we can correlate; return generic text to the caller.
            import uuid as _uuid
            trace_id = _uuid.uuid4().hex[:12]
            logger.exception("ASR_EXCEPTION trace_id=%s", trace_id)
            return {
                "transcription": f"Internal engine error (trace_id={trace_id}). Contact support.",
                "latency_ms": 0,
                "trace_id": trace_id,
                "error": "engine_error",
            }

# Global instance
asr_service = ASRService()
