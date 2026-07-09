import threading
import logging
from typing import Dict, Any, Optional
from api.utils.db import get_db_connection
from api.ml.base import ASRProvider, TTSProvider, get_optimal_device, clear_device_cache
from api.ml.storage import ArtifactStorage
# We will lazily import providers to avoid circular dependencies during initialization

logger = logging.getLogger(__name__)

class ModelRegistry:
    """Central Orchestrator for Dynamic Model Activation and Shadow Deployments."""
    _instance = None
    _lock = threading.RLock()

    def __new__(cls):
        with cls._lock:
            if cls._instance is None:
                cls._instance = super(ModelRegistry, cls).__new__(cls)
                cls._instance._initialized = False
        return cls._instance

    def __init__(self):
        if self._initialized: return
        self.active_models: Dict[str, Any] = {"asr": None, "tts": None}
        # Auxiliary engines that run ALONGSIDE the active model (e.g. VoxCPM
        # multilingual/cloning), keyed by "<model_type>:<engine>". Never evict
        # the single active slot — see get_aux().
        self.aux_models: Dict[str, Any] = {}
        self.shadow_models: Dict[str, Any] = {"asr": None, "tts": None}
        self.shadow_percentages: Dict[str, int] = {"asr": 0, "tts": 0}
        self.device = get_optimal_device()
        self._initialized = True
        logger.info(f"ModelRegistry initialized with primary compute: {self.device}")

    @staticmethod
    def _validate_warmup(model_type: str, result: Any) -> None:
        """Assert a warmup inference actually succeeded.

        Providers return an error *dict* (rather than raising) when inference
        fails — e.g. VITSProvider.infer yields ``{"error": ..., "audio_content":
        None}``. Without this check a model whose warmup silently failed would
        still be promoted, defeating the point of warming it. Raises on a bad
        warmup so the caller aborts the swap and keeps the existing model.
        """
        if not isinstance(result, dict):
            raise RuntimeError(f"{model_type.upper()} warmup returned no result.")
        if result.get("error"):
            raise RuntimeError(f"{model_type.upper()} warmup error: {result['error']}")
        if model_type == "tts":
            if not result.get("audio_content"):
                raise RuntimeError("TTS warmup produced no audio.")
        else:  # asr
            text = result.get("transcription")
            if text is None or str(text).startswith("Error:"):
                raise RuntimeError(f"ASR warmup produced no transcription: {text!r}")

    def _get_provider_class(self, provider_name: str, model_type: str):
        if model_type == "asr":
            from api.ml.providers.wav2vec2 import Wav2Vec2Provider
            return Wav2Vec2Provider  # Only Wav2Vec2 is currently supported, expand later
        elif model_type == "tts":
            # Dispatch on the provider column so multiple TTS engines coexist.
            # Default stays VITS (Nepali) — the registry's single active slot.
            if (provider_name or "").lower() == "voxcpm":
                from api.ml.providers.voxcpm import VoxCPMProvider
                return VoxCPMProvider
            from api.ml.providers.vits import VITSProvider
            return VITSProvider
        raise ValueError(f"Unsupported model type or provider: {model_type}/{provider_name}")

    def get_aux(self, engine: str, model_type: str = "tts") -> Optional[Any]:
        """Return an auxiliary (non-active) provider that runs ALONGSIDE the
        active model, keyed by engine name (e.g. 'voxcpm').

        The registry's ``active_models`` slot is single-occupancy and drives the
        Nepali VITS hot-swap. VoxCPM is a parallel multilingual/cloning engine
        that must NOT evict VITS, so it lives in its own lazily-loaded,
        process-light lane here. Cached per (model_type, engine).
        """
        key = f"{model_type}:{engine}".lower()
        with self._lock:
            existing = self.aux_models.get(key)
            if existing is not None:
                return existing

            # Prefer a DB-registered row (so file_path/version_tag stay in the
            # MLOps registry) but fall back to a bare provider — VoxCPM is a
            # stateless HTTP client and needs no local artifact.
            with get_db_connection() as conn:
                row = conn.execute(
                    "SELECT * FROM model_versions WHERE model_type = %s AND provider = %s "
                    "ORDER BY is_active DESC, created_at DESC LIMIT 1",
                    (model_type, engine),
                ).fetchone()

            try:
                ProviderClass = self._get_provider_class(engine, model_type)
                provider = ProviderClass()
                provider.model_id = (dict(row)["id"] if row else f"{engine}-aux")
                config = {"model_id": provider.model_id, "device": self.device}
                if row:
                    rd = dict(row)
                    config["version_tag"] = rd.get("version_tag")
                    if rd.get("file_path"):
                        config["model_path"] = ArtifactStorage.resolve_path(rd["file_path"])
                provider.load(config)
                self.aux_models[key] = provider
                logger.info("Registry: aux engine '%s' (%s) loaded alongside active model.",
                            engine, model_type)
                return provider
            except Exception as exc:
                logger.error("Registry: failed to init aux engine '%s': %s", engine, exc)
                return None

    def activate(self, model_id: str) -> bool:
        """Loads and activates a model, making it the primary production instance."""
        with self._lock:
            with get_db_connection() as conn:
                target = conn.execute("SELECT * FROM model_versions WHERE id = %s", (model_id,)).fetchone()
            
            if not target:
                logger.error(f"Registry Activation Failure: Model {model_id} not found in database.")
                return False

            target_dict = dict(target)

            model_type = target_dict["model_type"]
            provider_name = target_dict.get("provider", "default")
            artifact_uri = target_dict["file_path"] # Assuming file_path stores URI for now

            logger.info(f"Registry: Attempting hot-swap for {model_type.upper()} -> {target_dict['version_tag']} ({artifact_uri})")

            resolved_path = ArtifactStorage.resolve_path(artifact_uri)
            resolved_config_path = ArtifactStorage.resolve_path(target_dict.get("config_path")) if target_dict.get("config_path") else None
            
            if not resolved_path:
                logger.error(f"Registry: Artifact resolution failed for {artifact_uri}")
                return False

            config = {
                "model_id": model_id,
                "model_path": resolved_path,
                "config_path": resolved_config_path, # TTS needs config, ASR might need vocab
                "vocab_path": resolved_config_path if model_type == "asr" else None, # For backwards compatibility
                "device": self.device,
                "version_tag": target_dict["version_tag"]
            }

            try:
                # Failure-safe hot-swap: Load -> Warm -> Validate -> Swap ->
                # Cleanup. The existing active model is kept untouched until the
                # replacement is fully loaded AND a warmup inference is confirmed
                # good. Any failure raises into the except below, which discards
                # the half-built new provider and leaves production unchanged.
                ProviderClass = self._get_provider_class(provider_name, model_type)
                new_provider = ProviderClass()
                new_provider.model_id = model_id

                # 1. Load
                new_provider.load(config)

                # 2. Warm
                if model_type == "asr":
                    # Create a dummy 1s 16kHz sine wave audio bytes for warmup as a valid WAV
                    import struct
                    import math
                    import io
                    import wave
                    dummy_audio = bytearray()
                    for i in range(16000):
                        sample = int(32767.0 * math.sin(2.0 * math.pi * 440.0 * i / 16000.0))
                        dummy_audio.extend(struct.pack('<h', sample))

                    wav_io = io.BytesIO()
                    with wave.open(wav_io, 'wb') as wav_file:
                        wav_file.setnchannels(1)
                        wav_file.setsampwidth(2)
                        wav_file.setframerate(16000)
                        wav_file.writeframes(dummy_audio)

                    warmup_result = new_provider.infer(wav_io.getvalue())
                else:
                    warmup_result = new_provider.infer("वार्मअप परीक्षण")

                # 3. Validate — providers return an error dict instead of raising,
                # so an unchecked warmup could promote a broken model.
                self._validate_warmup(model_type, warmup_result)
                logger.info(f"Registry: Warmup validated for {model_type.upper()} {target['version_tag']}")

                # 4. Swap — only now is it safe to retire the old provider.
                old_provider = self.active_models.get(model_type)
                self.active_models[model_type] = new_provider

                # 5. Cleanup — retire the previous provider WITHOUT nulling its
                # weights synchronously. `get_active()` hands out the active
                # provider lock-free (so swaps stay zero-downtime), which means
                # an in-flight request may still hold a reference to the old
                # provider and be mid-infer(). Calling old_provider.unload()
                # here would null those weights under that request — the
                # use-after-unload race in audit H10. Instead we drop our strong
                # reference and let CPython reclaim the model once the last
                # in-flight request releases its reference. clear_device_cache()
                # only frees unused allocator pools, so it cannot pull memory
                # out from under a live inference.
                old_provider = None
                clear_device_cache()

                # Update DB state
                with get_db_connection() as conn:
                    # Deactivate current active model
                    conn.execute("UPDATE model_versions SET is_active = FALSE, status = 'archived' WHERE model_type = %s AND is_active = TRUE", (model_type,))
                    # Activate new target
                    conn.execute("UPDATE model_versions SET is_active = TRUE, status = 'production', device = %s WHERE id = %s", (str(self.device), model_id))
                    conn.commit()

                logger.info(f"Registry: Hot-swap complete. {model_type.upper()} is now running {target['version_tag']} on {self.device}")
                return True

            except Exception as e:
                logger.error(f"Registry Hot-Swap FAILED for {model_type.upper()}: {str(e)}")
                logger.exception("Hot-Swap Stack Trace:")
                if 'new_provider' in locals():
                    new_provider.unload()
                    clear_device_cache()
                return False

    def rollback(self, model_type: str) -> bool:
        """Rolls back to the most recently archived 'production' model."""
        with self._lock:
            with get_db_connection() as conn:
                previous = conn.execute(
                    "SELECT id FROM model_versions WHERE model_type = %s AND status = 'archived' ORDER BY created_at DESC LIMIT 1",
                    (model_type,)
                ).fetchone()

            if previous:
                logger.warning(f"Registry: Initiating ROLLBACK for {model_type.upper()} to {previous['id']}")
                return self.activate(previous['id'])
            
            logger.error(f"Registry: Rollback failed. No archived models found for {model_type.upper()}")
            return False

    def set_shadow(self, model_id: str, percentage: int) -> bool:
        """Loads a model into shadow mode to receive a percentage of live traffic for silent validation."""
        if not (0 <= percentage <= 100):
            logger.error("Registry: Shadow percentage must be between 0 and 100.")
            return False

        with self._lock:
            with get_db_connection() as conn:
                target = conn.execute("SELECT * FROM model_versions WHERE id = %s", (model_id,)).fetchone()
            
            if not target:
                logger.error(f"Registry Shadow Failure: Model {model_id} not found in database.")
                return False

            target_dict = dict(target)

            model_type = target_dict["model_type"]
            provider_name = target_dict.get("provider", "default")
            artifact_uri = target_dict["file_path"]

            # Unload existing shadow if setting to 0 or changing model
            if percentage == 0:
                if self.shadow_models.get(model_type):
                    self.shadow_models[model_type].unload()
                    self.shadow_models[model_type] = None
                    self.shadow_percentages[model_type] = 0
                    clear_device_cache()
                    logger.info(f"Registry: Shadow deployment deactivated for {model_type.upper()}")
                
                with get_db_connection() as conn:
                     conn.execute("UPDATE model_versions SET shadow_percentage = 0 WHERE id = %s", (model_id,))
                     conn.commit()
                return True

            resolved_path = ArtifactStorage.resolve_path(artifact_uri)
            resolved_config_path = ArtifactStorage.resolve_path(target_dict.get("config_path")) if target_dict.get("config_path") else None
            
            config = {
                "model_id": model_id,
                "model_path": resolved_path,
                "config_path": resolved_config_path,
                "vocab_path": resolved_config_path if model_type == "asr" else None,
                "device": self.device,
                "version_tag": target_dict["version_tag"]
            }

            try:
                ProviderClass = self._get_provider_class(provider_name, model_type)
                shadow_provider = ProviderClass()
                shadow_provider.model_id = model_id
                shadow_provider.load(config)

                # Replace current shadow
                if self.shadow_models.get(model_type):
                    self.shadow_models[model_type].unload()
                    clear_device_cache()

                self.shadow_models[model_type] = shadow_provider
                self.shadow_percentages[model_type] = percentage

                with get_db_connection() as conn:
                    # Reset all shadow percentages for this type
                    conn.execute("UPDATE model_versions SET shadow_percentage = 0 WHERE model_type = %s", (model_type,))
                    conn.execute("UPDATE model_versions SET shadow_percentage = %s WHERE id = %s", (percentage, model_id))
                    conn.commit()

                logger.info(f"Registry: SHADOW mode activated for {model_type.upper()} {target['version_tag']} receiving {percentage}% traffic.")
                return True

            except Exception as e:
                logger.error(f"Registry Shadow Initialization FAILED for {model_type.upper()}: {str(e)}")
                if 'shadow_provider' in locals():
                    shadow_provider.unload()
                    clear_device_cache()
                return False

    def get_active(self, model_type: str) -> Optional[Any]:
        """Returns the active provider for inference, checking for updates in DB.

        The active reference is read lock-free on purpose so a concurrent
        hot-swap (which holds ``self._lock`` for the entire model load) never
        stalls live inference — that is the zero-downtime contract. This is
        safe because ``activate()`` retires the previous provider by dropping
        its reference rather than nulling its weights, so a provider handed out
        here stays valid for the duration of the caller's infer() (audit H10).
        """
        # Check current active ID in DB
        with get_db_connection() as conn:
            active_db = conn.execute(
                "SELECT id FROM model_versions WHERE model_type = %s AND is_active = TRUE", 
                (model_type,)
            ).fetchone()
        
        if not active_db:
            if self.active_models.get(model_type):
                self.active_models[model_type].unload()
                self.active_models[model_type] = None
            return None

        # Hot-swap if ID changed or not loaded
        current_loaded = self.active_models.get(model_type)
        if not current_loaded or getattr(current_loaded, 'model_id', None) != active_db["id"]:
            logger.info(f"Registry: Detected active model change for {model_type}. Loading {active_db['id']}...")
            try:
                self.activate(active_db["id"])
            except Exception as e:
                logger.error(f"Registry: Critical failure during automatic activation: {e}")
        
        return self.active_models.get(model_type)

    def get_shadow(self, model_type: str) -> tuple[Optional[Any], int]:
        """Returns the shadow provider and its percentage routing target."""
        m_type = model_type.lower()
        if not self.shadow_models.get(m_type):
            # Check DB for any model with shadow_percentage > 0
            with get_db_connection() as conn:
                shadow_db = conn.execute(
                    "SELECT id, shadow_percentage FROM model_versions WHERE model_type = %s AND shadow_percentage > 0",
                    (m_type,)
                ).fetchone()
            
            if shadow_db:
                # Load the shadow model into memory
                self.set_shadow(shadow_db["id"], shadow_db["shadow_percentage"])
        
        return self.shadow_models.get(m_type), self.shadow_percentages.get(m_type, 0)

registry = ModelRegistry()
