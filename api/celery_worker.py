from celery import Celery
from celery.signals import worker_ready, worker_shutting_down
from celery.schedules import crontab
from api.utils.config import settings
import logging

logger = logging.getLogger(__name__)

# Initialize Celery
celery = Celery(
    "arclogi_tasks",
    broker=settings.REDIS_URL,
    backend=settings.REDIS_URL
)

celery.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="UTC",
    enable_utc=True,
    task_track_started=True,
    task_time_limit=3600,  # 1 hour max per job
    result_expires=3600,  # Results persist for 1 hour
    worker_send_task_events=True,  # Enable task events for monitoring
    task_send_sent_event=True,
    worker_hijack_root_logger=False,  # Don't hijack root logger
    task_routes={
        'asr_transcribe_task': {'queue': 'asr_queue'},
        'tts_synthesize_task': {'queue': 'tts_queue'},
        'train_model_task': {'queue': 'training_queue'},
        'cleanup_stale_logs': {'queue': 'celery'},
    }
)


@worker_shutting_down.connect
def graceful_shutdown(sig, how, exitcode, **kwargs):
    """
    Handle graceful shutdown on SIGTERM/SIGINT.
    Allows in-progress tasks to complete before exiting.
    """
    logger.info(f"Graceful shutdown initiated (signal={sig}, how={how})")
    logger.info("Completing in-progress tasks before exit...")


@worker_ready.connect
def preload_models(sender, **kwargs):
    """Ensure models are loaded into memory when the worker starts (inference workers only)."""
    # Check which queues this worker is listening to
    try:
        active_queues = [q.name for q in sender.app.amqp.queues.values()]
    except (AttributeError, TypeError):
        # Fallback for different Celery/Kombu versions
        active_queues = []
        logger.warning("Could not determine active queues for worker pre-loading.")

    # We only want to preload if this worker is dedicated to inference
    # Training workers should stay lean
    if any(q in ['asr_queue', 'tts_queue'] for q in active_queues):
        from api.services.asr_service import asr_service
        from api.services.tts_service import tts_service

        logger.info(f"Inference Worker detected. Pre-loading neural weights for queues: {active_queues}")
        try:
            asr_service.load_model()
            logger.info("ASR model loaded successfully.")
        except Exception as e:
            logger.error(f"Failed to pre-load ASR model: {e}")

        try:
            tts_service.load_model()
            logger.info("TTS model loaded successfully.")
        except Exception as e:
            logger.error(f"Failed to pre-load TTS model: {e}")
    else:
        logger.info("Non-inference worker detected. Skipping neural weight pre-loading.")

    logger.info("Worker initialization sequence complete.")


# Import tasks after initialization to avoid circular imports
@celery.task(name="asr_transcribe_task")
def asr_transcribe_task(audio_data_b64: str, user_email: str = None):
    import base64
    from api.services.asr_service import asr_service
    from api.utils.logger import neural_logger
    from api.ml.registry import registry
    from api.utils.db import get_db_connection
    import time

    start = time.time()
    # Explicitly check and load via registry to handle fork state
    if not asr_service.model:
        asr_service.load_model()

    audio_data = base64.b64decode(audio_data_b64)
    result = asr_service.transcribe(audio_data)

    if user_email and user_email != 'anonymous' and result and result.get('transcription'):
        try:
            with get_db_connection() as conn:
                conn.execute(
                    "INSERT INTO user_history (user_email, service, content) VALUES (?, ?, ?)",
                    (user_email, 'asr', result.get('transcription'))
                )
                conn.commit()
        except Exception as e:
            logger.error(f"Failed to record ASR history for {user_email}: {e}")

    duration = (time.time() - start) * 1000
    neural_logger.info(f"ASR_INFERENCE_COMPLETE LATENCY:{duration:.2f}ms")
    return result


@celery.task(name="tts_synthesize_task")
def tts_synthesize_task(text: str, voice: str, tempo: float = 1.0, pitch: float = 0.0, user_email: str = None):
    import base64
    from api.services.tts_service import tts_service
    from api.utils.logger import neural_logger
    from api.ml.registry import registry
    from api.utils.db import get_db_connection
    import time

    start = time.time()
    # Explicitly check and load via registry to handle fork state
    if not tts_service.synthesizer:
        tts_service.load_model()

    result = tts_service.synthesize(text, voice=voice, tempo=tempo, pitch=pitch)

    if result.get("audio_content") is not None:
        # Base64 encode the binary audio content for JSON serialization
        result["audio_content"] = base64.b64encode(result["audio_content"]).decode("utf-8")
        
    if user_email and user_email != 'anonymous':
        try:
            with get_db_connection() as conn:
                conn.execute(
                    "INSERT INTO user_history (user_email, service, content) VALUES (?, ?, ?)",
                    (user_email, 'tts', text)
                )
                conn.commit()
        except Exception as e:
            logger.error(f"Failed to record TTS history for {user_email}: {e}")

    duration = (time.time() - start) * 1000
    tts_msg = f"TTS_INFERENCE_COMPLETE VOICE:{voice} TEXT_LEN:{len(text)} LATENCY:{duration:.2f}ms"
    neural_logger.info(tts_msg)
    return result


@celery.task(name="cleanup_stale_logs")
def cleanup_stale_logs(days: int = 7):
    """Purge API request logs and audit entries older than X days."""
    from api.utils.db import get_db_connection
    from datetime import datetime, timedelta

    cutoff_date = (datetime.now() - timedelta(days=days)).strftime('%Y-%m-%d %H:%M:%S')

    try:
        with get_db_connection() as conn:
            # Cleanup request logs
            cursor = conn.execute("DELETE FROM api_requests WHERE timestamp < ?", (cutoff_date,))
            deleted_reqs = cursor.rowcount

            # Cleanup audit logs (optional, but good for storage)
            cursor = conn.execute("DELETE FROM audit_logs WHERE timestamp < ?", (cutoff_date,))
            deleted_audit = cursor.rowcount

            conn.commit()

        msg = f"LAB_MAINTENANCE: Purged {deleted_reqs} requests and {deleted_audit} audit logs"
        logger.info(msg)
        return {"deleted_requests": deleted_reqs, "deleted_audit": deleted_audit}
    except Exception as e:
        logger.error(f"LAB_MAINTENANCE_FAILURE: {e}")
        return {"error": str(e)}


@celery.task(name="train_model_task", bind=True)
def train_model_task(
    self,
    job_id: str,
    model_type: str,
    dataset_path: str,
    epochs: int,
    batch_size: int = 8,
    learning_rate: float = 0.0002,
    optimizer: str = "adamw",
    device: str = "auto"
):
    """
    Executes the neural training loop via TrainingManager.
    """
    from api.ml.training_manager import training_manager
    from api.utils.db import get_db_connection
    import logging

    logger = logging.getLogger(__name__)

    with get_db_connection() as conn:
        conn.execute(
            "UPDATE training_jobs SET status = 'training', pid = ? WHERE id = ?",
            (self.request.id, job_id)
        )
        conn.commit()

    try:
        hyperparams = {
            "batch_size": batch_size,
            "epochs": epochs,
            "learning_rate": learning_rate,
            "optimizer": optimizer,
            "device": device
        }
        result = training_manager.run_training_loop(
            job_id, model_type, dataset_path, epochs, hyperparams
        )
        return result
    except Exception as e:
        logger.error(f"Task level training failure: {e}")
        # Mark as failed in DB
        with get_db_connection() as conn:
            conn.execute(
                "UPDATE training_jobs SET status = 'failed', logs = ?, end_time = CURRENT_TIMESTAMP WHERE id = ?",
                (str(e), job_id)
            )
            conn.commit()
        raise e


# Configure periodic maintenance (Beat)
celery.conf.beat_schedule = {
    'cleanup-every-midnight': {
        'task': 'cleanup_stale_logs',
        'schedule': crontab(hour=0, minute=0),
        'args': (7,)
    },
}
