import logging
import time

logger = logging.getLogger(__name__)

class TTSService:
    def __init__(self):
        logger.info("TTS Service facade initialized.")

    @property
    def synthesizer(self):
        from api.ml.registry import registry
        provider = registry.get_active("tts")
        return provider.synthesizer if provider else None

    def load_model(self, checkpoint_path: str = None, config_path: str = None):
        """Delegates to registry. If model_path/vocab_path are provided, we should ideally
        load a specific model, but registry handles the active DB model."""
        from api.ml.registry import registry
        logger.info("TTSService.load_model called. Delegating to ModelRegistry...")
        # Since we don't have an ID, we rely on registry.get_active which auto-activates the active model
        registry.get_active("tts")

    def reload_from_registry(self):
        """Fetches the currently active TTS model from the registry and reloads it."""
        from api.ml.registry import registry
        from api.utils.db import get_db_connection
        try:
            with get_db_connection() as conn:
                active = conn.execute("SELECT id FROM model_versions WHERE model_type = 'tts' AND is_active = TRUE").fetchone()
            if active:
                logger.info(f"MLOPS: Hot-swapping TTS weights to {active['id']} via registry...")
                registry.activate(active['id'])
        except Exception as e:
            logger.error(f"MLOPS_HOT_SWAP_FAILURE: {e}")

    def synthesize(self, text: str, voice: str = "Sita", tempo: float = 1.0,
                   pitch: float = 0.0, engine: str = "vits",
                   options: dict = None) -> dict:
        from api.ml.registry import registry
        from api.utils.db import get_db_connection

        # ── VoxCPM lane: multilingual + voice cloning ────────────────────────
        # Routed to the parallel aux engine so it never evicts the active Nepali
        # VITS model. Cache/shadow logic below is VITS-specific and skipped here.
        if (engine or "vits").lower() == "voxcpm":
            return self._synthesize_voxcpm(text, options or {})

        provider = registry.get_active("tts")
        if not provider:
            logger.error("TTS Provider not loaded via Registry.")
            return {"audio_content": None, "latency_ms": 0, "error": "TTS Model not loaded."}

        # NST-117 D3: opt-in inference cache (default OFF → fully inert). Key
        # includes voice+tempo+pitch and is namespaced by active model_id.
        from api.services import inference_cache as _cache
        cache_key = (_cache.tts_key(text, voice, tempo, pitch, getattr(provider, "model_id", None))
                     if _cache.enabled() else None)
        if cache_key:
            cached = _cache.get_tts(cache_key)
            if cached is not None:
                return cached

        try:
            # Phase 9: Shadow Deployment logic
            shadow_provider, shadow_percent = registry.get_shadow("tts")
            if shadow_provider and shadow_percent > 0:
                import random
                if random.randint(1, 100) <= shadow_percent:
                    logger.info(f"Shadow Routing: Executing parallel TTS inference on shadow model.")
                    import threading
                    def shadow_task():
                        try:
                            shadow_start = time.time()
                            res = shadow_provider.infer(text, voice=voice, tempo=tempo, pitch=pitch)
                            shadow_latency = (time.time() - shadow_start) * 1000
                            # Log shadow metrics to DB
                            with get_db_connection() as conn:
                                conn.execute(
                                    "INSERT INTO model_metrics (model_id, metric_name, metric_value, dataset) VALUES (%s, %s, %s, %s)",
                                    (shadow_provider.model_id, 'latency_ms', shadow_latency, 'live_shadow')
                                )
                                conn.commit()
                        except Exception as e:
                            logger.error(f"Shadow TTS Inference Failed: {e}")
                    threading.Thread(target=shadow_task, daemon=True).start()

            # Execute main inference
            result = provider.infer(text, voice=voice, tempo=tempo, pitch=pitch)
            if cache_key:
                _cache.set_tts(cache_key, result)
            return result
        except Exception as e:
            # Audit H23: keep the traceback in our logs under an opaque
            # trace id; never echo `str(e)` back to the client.
            import uuid as _uuid
            trace_id = _uuid.uuid4().hex[:12]
            logger.exception("TTS_EXCEPTION trace_id=%s", trace_id)
            return {
                "audio_content": None,
                "latency_ms": 0,
                "sample_rate": 0,
                "error": f"Internal synthesis error (trace_id={trace_id}).",
                "trace_id": trace_id,
            }

    def _synthesize_voxcpm(self, text: str, options: dict) -> dict:
        """Run synthesis on the VoxCPM2 sidecar via the aux engine lane."""
        from api.ml.registry import registry
        provider = registry.get_aux("voxcpm", "tts")
        if not provider:
            return {"audio_content": None, "latency_ms": 0, "sample_rate": 0,
                    "error": "Multilingual engine unavailable. Is the VoxCPM "
                             "sidecar running?"}
        try:
            return provider.infer(
                text,
                mode=options.get("mode", "standard"),
                voice_design=options.get("voice_design"),
                style=options.get("style"),
                reference_audio_b64=options.get("reference_audio_b64"),
                reference_text=options.get("reference_text"),
                cfg_value=options.get("cfg_value", 2.0),
                inference_timesteps=options.get("inference_timesteps", 10),
                normalize=options.get("normalize", True),
                denoise=options.get("denoise"),
            )
        except Exception:
            import uuid as _uuid
            trace_id = _uuid.uuid4().hex[:12]
            logger.exception("VOXCPM_EXCEPTION trace_id=%s", trace_id)
            return {"audio_content": None, "latency_ms": 0, "sample_rate": 0,
                    "error": f"Internal synthesis error (trace_id={trace_id})."}

    def voxcpm_health(self) -> dict:
        """Report sidecar readiness for the UI without forcing a load."""
        from api.ml.registry import registry
        provider = registry.aux_models.get("tts:voxcpm")
        if provider is None:
            # Probe lazily without caching a failed provider.
            try:
                from api.ml.providers.voxcpm import VoxCPMProvider
                return VoxCPMProvider().health()
            except Exception as exc:
                return {"ready": False, "error": str(exc)}
        return provider.health()


# Global instance
tts_service = TTSService()
