import os
import json
import uuid
import time
import logging
from datetime import datetime
from typing import Dict, Any

from api.utils.db import get_db_connection
from api.ml.base import get_optimal_device
from api.ml.storage import ArtifactStorage
from api.utils.config import settings

import redis

logger = logging.getLogger(__name__)

class TrainingManager:
    """Orchestrates model training, handling dataset validation, tracking, and metric logging."""
    
    def __init__(self):
        self.device = get_optimal_device()
        self.mlflow_uri = os.environ.get("MLFLOW_TRACKING_URI", "http://mlflow:5000")
        # Audit M: do NOT build a Redis connection here. This module is imported
        # (and the singleton below constructed) before the Celery worker forks,
        # so an eager client would inherit a fork-unsafe connection into the
        # child. Resolve it lazily, post-fork, via the shared client.

    @property
    def redis_client(self):
        """Lazily-resolved, fork-aware Redis client (first use is post-fork)."""
        from api.utils.redis_client import get_redis_client
        return get_redis_client()

    def validate_dataset(self, path: str) -> bool:
        """Ensures the dataset path is safely within the project root."""
        root_dir = os.path.abspath(os.getcwd())
        target_path = os.path.abspath(path)
        
        # In docker /app is root. Locally it's the cwd.
        if not target_path.startswith(root_dir) and not target_path.startswith("/app"):
             logger.error(f"TrainingManager: Security violation. Dataset traversal detected: {target_path}")
             return False
        
        # If it doesn't exist, we might just be passing a logical path for simulation, but warn
        if not os.path.exists(target_path):
             logger.warning(f"TrainingManager: Dataset path not found locally: {target_path}. Proceeding under assumption of remote/mocked resolution.")
             
        return True

    def auto_adjust_batch_size(self, base_batch_size: int = 32) -> int:
        """Dynamically adjusts batch size based on available memory to prevent OOM on MPS/CUDA."""
        if self.device.type == "mps":
            # Very basic heuristic for Mac M-series with 16GB RAM
            # In a real environment, you'd check psutil or torch.mps.current_allocated_memory()
            adjusted = min(base_batch_size, 8) # Cap batch size on MPS to prevent OOM
            logger.info(f"TrainingManager: Adjusted batch size to {adjusted} to prevent MPS OOM.")
            return adjusted
        elif self.device.type == "cuda":
            # Could check torch.cuda.get_device_properties
            return base_batch_size
        return min(base_batch_size, 4) # CPU

    def log_event(self, job_id: str, msg: str):
        log_key = f"logs:{job_id}"
        logger.info(f"[{job_id}] {msg}")
        self.redis_client.rpush(log_key, f"[{time.strftime('%H:%M:%S')}] {msg}")
        self.redis_client.expire(log_key, 3600) # 1 hour TTL

    def try_mlflow_log(self, job_id: str, params: dict, metrics: dict):
        """Attempts to log to MLflow if the tracking server is reachable."""
        try:
            import mlflow
            mlflow.set_tracking_uri(self.mlflow_uri)
            mlflow.set_experiment("arclogilab_training")
            with mlflow.start_run(run_name=job_id):
                mlflow.log_params(params)
                mlflow.log_metrics(metrics)
            logger.info("TrainingManager: Successfully logged metrics to MLflow.")
        except Exception as e:
            logger.warning(f"TrainingManager: MLflow tracking unavailable or failed. ({str(e)}). Proceeding silently.")

    def run_training_loop(self, job_id: str, model_type: str, dataset_path: str, epochs: int, hyperparams: dict = None):
        """Executes the training process."""
        # Hardware setup
        if hyperparams and hyperparams.get("device") and hyperparams.get("device") != "auto":
            # Manual override if requested
            import torch
            target_device = hyperparams.get("device")
            if target_device == "mps" and not torch.backends.mps.is_available():
                target_device = "cpu"
            elif target_device == "cuda" and not torch.cuda.is_available():
                target_device = "cpu"
            self.device = torch.device(target_device)
        else:
            self.device = get_optimal_device()

        self.log_event(job_id, f"TRAIN: Starting Job {job_id} [{model_type.upper()}] on {self.device}")
        
        if not self.validate_dataset(dataset_path):
             self.log_event(job_id, "TRAIN_FAILURE: Invalid dataset path (Security Constraint).")
             with get_db_connection() as conn:
                 conn.execute("UPDATE training_jobs SET status = 'failed', logs = %s, end_time = CURRENT_TIMESTAMP WHERE id = %s", ("Invalid dataset path", job_id))
                 conn.commit()
             return

        # Use provided hyperparams or default
        if not hyperparams:
            batch_size = self.auto_adjust_batch_size(32)
            hyperparams = {"batch_size": batch_size, "epochs": epochs, "learning_rate": 0.0002, "optimizer": "adamw"}
        else:
            # Still validate batch size vs RAM
            hyperparams["batch_size"] = self.auto_adjust_batch_size(hyperparams.get("batch_size", 32))
        
        # Simulate loading provider
        if model_type == 'asr':
             from api.ml.providers.wav2vec2 import Wav2Vec2Provider
             provider = Wav2Vec2Provider()
        else:
             from api.ml.providers.vits import VITSProvider
             provider = VITSProvider()
             
        # Simulated/Real Computation Hook
        self.log_event(job_id, f"TRAIN: Hardware validation sequence initiated on {self.device}...")
        try:
            import torch
            # Perform a real heavy-compute tensor operation to verify hardware load
            test_tensor = torch.randn(1024, 1024, device=self.device)
            for _ in range(10):
                test_tensor = torch.matmul(test_tensor, test_tensor)
            self.log_event(job_id, f"TRAIN: Hardware stress test passed. Compute units verified.")
            del test_tensor
        except Exception as e:
            self.log_event(job_id, f"TRAIN_WARNING: Hardware compute check failed: {e}")

        hyperparams["job_id"] = job_id
        hyperparams["dataset_path"] = dataset_path
        hyperparams["device"] = str(self.device)
        hyperparams["log_callback"] = self.log_event
             
        try:
            # EXECUTE ACTUAL TRAINING
            self.log_event(job_id, f"TRAIN: Engaging neural weights... This may take several minutes.")
            provider_metrics = provider.train(hyperparams) or {}

            artifact_dir = os.path.join(os.getcwd(), "models", model_type, job_id)
            os.makedirs(artifact_dir, exist_ok=True)

            # Use real metrics returned by the provider; store null if none returned
            metrics = provider_metrics

            # MLflow integration
            self.try_mlflow_log(job_id, hyperparams, metrics)

            # Finalize
            with get_db_connection() as conn:
                conn.execute("UPDATE training_jobs SET status = 'completed', end_time = CURRENT_TIMESTAMP, current_epoch = %s WHERE id = %s", (epochs, job_id))

                version_id = str(uuid.uuid4())
                version_tag = f"v{datetime.utcnow().strftime('%Y%m%d.%H%M%S')}-candidate"
                conf_path = os.path.join(dataset_path, "vocab.json") if model_type == 'asr' else settings.TTS_CONFIG_PATH

                conn.execute(
                    """INSERT INTO model_versions
                    (id, model_type, version_tag, file_path, config_path, parent_job_id, metrics_json, status, provider, framework, artifact_uri, device, lifecycle_state)
                    VALUES (?, ?, ?, ?, ?, ?, ?, 'staged', ?, 'pytorch', ?, ?, 'staged')""",
                    (version_id, model_type, version_tag, artifact_dir, conf_path, job_id, json.dumps(metrics) if metrics else None, "wav2vec2" if model_type == 'asr' else "vits", artifact_dir, str(self.device))
                )
                conn.commit()

            metric_summary = f"loss={metrics['loss']:.4f}" if metrics.get("loss") is not None else "no metrics collected"
            self.log_event(job_id, f"TRAIN: Sequence complete. Candidate {version_tag} registered. {metric_summary}.")

            provider.unload()
            from api.ml.base import clear_device_cache
            clear_device_cache()

            return {"status": "completed", "candidate_id": version_id}
            
        except Exception as e:
            self.log_event(job_id, f"TRAIN_FAILURE: {str(e)}")
            with get_db_connection() as conn:
                conn.execute("UPDATE training_jobs SET status = 'failed', logs = %s, end_time = CURRENT_TIMESTAMP WHERE id = %s", (str(e), job_id))
                conn.commit()
            if 'provider' in locals():
                 provider.unload()
            raise e

training_manager = TrainingManager()
