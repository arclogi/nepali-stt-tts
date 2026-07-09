from celery import Celery
from celery.signals import worker_ready, worker_shutting_down
from celery.schedules import crontab
from api.utils.config import settings
import logging

logger = logging.getLogger(__name__)


# Redis keys the API gateway's /ready probe reads to confirm an inference
# worker has not just started, but completed its model preload successfully.
# TTL is refreshed every WORKER_READY_HEARTBEAT_SECONDS by the heartbeat task.
WORKER_READY_KEY_FMT = "gunj:worker_ready:{model_type}"
WORKER_READY_TTL_SECONDS = 180
WORKER_READY_HEARTBEAT_SECONDS = 60


def _mark_worker_ready(model_type: str) -> None:
    """Publish a TTL'd flag so /ready can prove a worker has the model loaded."""
    try:
        from api.utils.redis_client import get_redis_client
        get_redis_client().set(
            WORKER_READY_KEY_FMT.format(model_type=model_type),
            "1",
            ex=WORKER_READY_TTL_SECONDS,
        )
    except Exception as exc:
        logger.warning("Could not publish %s worker_ready flag: %s", model_type, exc)


def _clear_worker_ready(model_type: str) -> None:
    try:
        from api.utils.redis_client import get_redis_client
        get_redis_client().delete(WORKER_READY_KEY_FMT.format(model_type=model_type))
    except Exception:
        pass


def _refund_charge(charge) -> None:
    """Reverse a metering charge taken at enqueue time when the job later fails
    in the worker (audit H3). ``charge`` is the descriptor the submit endpoint
    attached to the task:

        {"kind": "credit",    "service": "asr"|"tts", "email": ...}
        {"kind": "anon",      "service": "asr"|"tts", "ip": ...}
        {"kind": "api_token", "token_id": ...}

    Best-effort and never raises — a refund failure must not fail the task.
    """
    if not charge:
        return
    try:
        kind = charge.get("kind")
        if kind == "credit":
            from api.utils.credits import refund_credit
            refund_credit(charge.get("email"), charge.get("service"))
        elif kind == "anon":
            from api.utils.credits import refund_anonymous_call
            refund_anonymous_call(charge.get("ip"), charge.get("service"))
        elif kind == "api_token":
            from api.routers.admin import refund_api_token_quota
            refund_api_token_quota(charge.get("token_id"))
    except Exception as exc:
        logger.error("Refund dispatch failed: %s", exc)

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
    _clear_worker_ready("asr")
    _clear_worker_ready("tts")


@worker_ready.connect
def preload_models(sender, **kwargs):
    """Ensure models are loaded into memory when the worker starts (inference workers only).

    Each successful preload writes a TTL'd flag to Redis so the API gateway's
    /ready probe can prove a worker has the weights loaded — file-existence
    alone is not enough for a public readiness gate.
    """
    # Check which queues this worker is listening to
    try:
        active_queues = [q.name for q in sender.app.amqp.queues.values()]
    except (AttributeError, TypeError):
        # Fallback for different Celery/Kombu versions
        active_queues = []
        logger.warning("Could not determine active queues for worker pre-loading.")

    serves_asr = "asr_queue" in active_queues
    serves_tts = "tts_queue" in active_queues

    if serves_asr or serves_tts:
        logger.info(f"Inference Worker detected. Pre-loading neural weights for queues: {active_queues}")
        if serves_asr:
            try:
                from api.services.asr_service import asr_service
                asr_service.load_model()
                _mark_worker_ready("asr")
                logger.info("ASR model loaded successfully.")
            except Exception as e:
                logger.error(f"Failed to pre-load ASR model: {e}")

        if serves_tts:
            try:
                from api.services.tts_service import tts_service
                tts_service.load_model()
                _mark_worker_ready("tts")
                logger.info("TTS model loaded successfully.")
            except Exception as e:
                logger.error(f"Failed to pre-load TTS model: {e}")
    else:
        logger.info("Non-inference worker detected. Skipping neural weight pre-loading.")

    logger.info("Worker initialization sequence complete.")


# Import tasks after initialization to avoid circular imports
@celery.task(name="asr_transcribe_task")
def asr_transcribe_task(audio_data_b64: str, user_email: str = None, charge: dict = None):
    import base64
    from api.services.asr_service import asr_service
    from api.utils.logger import neural_logger
    from api.utils.db import get_db_connection
    import time

    start = time.time()
    # Explicitly check and load via registry to handle fork state
    if not asr_service.model:
        asr_service.load_model()

    audio_data = base64.b64decode(audio_data_b64)
    result = asr_service.transcribe(audio_data)
    has_error = (not isinstance(result, dict)) or bool(result.get("error"))

    if has_error:
        # Engine failure: refund the credit/quota debited at submit and never
        # persist the error string as a real transcription (audit H3).
        _refund_charge(charge)
    elif user_email and user_email != 'anonymous' and result.get('transcription'):
        try:
            with get_db_connection() as conn:
                conn.execute(
                    "INSERT INTO user_history (user_email, service, content) VALUES (%s, %s, %s)",
                    (user_email, 'asr', result.get('transcription'))
                )
                conn.commit()
        except Exception as e:
            logger.error(f"Failed to record ASR history for {user_email}: {e}")

    duration = (time.time() - start) * 1000
    neural_logger.info(f"ASR_INFERENCE_COMPLETE LATENCY:{duration:.2f}ms")
    return result


@celery.task(name="tts_synthesize_task")
def tts_synthesize_task(text: str, voice: str, tempo: float = 1.0, pitch: float = 0.0, user_email: str = None, charge: dict = None, engine: str = "vits", options: dict = None):
    import base64
    from api.services.tts_service import tts_service
    from api.utils.logger import neural_logger
    from api.utils.db import get_db_connection
    import time

    start = time.time()
    engine = (engine or "vits").lower()
    # VITS weights must be in memory for the Nepali lane; the VoxCPM lane is a
    # remote sidecar and needs no local preload.
    if engine != "voxcpm" and not tts_service.synthesizer:
        tts_service.load_model()

    result = tts_service.synthesize(text, voice=voice, tempo=tempo, pitch=pitch,
                                    engine=engine, options=options)
    has_error = (
        (not isinstance(result, dict))
        or bool(result.get("error"))
        or result.get("audio_content") is None
    )

    if has_error:
        # Synthesis failure: refund the credit/quota debited at submit and do
        # not record history for a call that produced no audio (audit H3).
        _refund_charge(charge)
    else:
        # Base64 encode the binary audio content for JSON serialization.
        result["audio_content"] = base64.b64encode(result["audio_content"]).decode("utf-8")
        if user_email and user_email != 'anonymous':
            try:
                with get_db_connection() as conn:
                    conn.execute(
                        "INSERT INTO user_history (user_email, service, content) VALUES (%s, %s, %s)",
                        (user_email, 'tts', text)
                    )
                    conn.commit()
            except Exception as e:
                logger.error(f"Failed to record TTS history for {user_email}: {e}")

    duration = (time.time() - start) * 1000
    tts_msg = f"TTS_INFERENCE_COMPLETE VOICE:{voice} TEXT_LEN:{len(text)} LATENCY:{duration:.2f}ms"
    neural_logger.info(tts_msg)
    return result


@celery.task(name="asr_worker_heartbeat", queue="asr_queue")
def asr_worker_heartbeat() -> bool:
    """Refresh the ASR readiness flag if the model is still loaded.

    Routed to asr_queue so it always runs on a worker that should have the
    weights in memory. Beat fires this periodically; if no asr_queue worker
    is alive, the flag expires and /ready turns red.
    """
    try:
        from api.services.asr_service import asr_service
        if asr_service.model is not None:
            _mark_worker_ready("asr")
            return True
    except Exception as exc:
        logger.warning("ASR heartbeat probe failed: %s", exc)
    return False


@celery.task(name="tts_worker_heartbeat", queue="tts_queue")
def tts_worker_heartbeat() -> bool:
    """Refresh the TTS readiness flag if the model is still loaded."""
    try:
        from api.services.tts_service import tts_service
        if tts_service.synthesizer is not None:
            _mark_worker_ready("tts")
            return True
    except Exception as exc:
        logger.warning("TTS heartbeat probe failed: %s", exc)
    return False


@celery.task(name="cleanup_stale_logs")
def cleanup_stale_logs(days: int = 7):
    """Purge API request logs and audit entries older than X days."""
    from api.utils.db import get_db_connection
    from datetime import datetime, timedelta

    cutoff_date = (datetime.now() - timedelta(days=days)).strftime('%Y-%m-%d %H:%M:%S')

    try:
        with get_db_connection() as conn:
            # Cleanup request logs
            cursor = conn.execute("DELETE FROM api_requests WHERE timestamp < %s", (cutoff_date,))
            deleted_reqs = cursor.rowcount

            # Cleanup audit logs (optional, but good for storage)
            cursor = conn.execute("DELETE FROM audit_logs WHERE timestamp < %s", (cutoff_date,))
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
            "UPDATE training_jobs SET status = 'training', pid = %s WHERE id = %s",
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
                "UPDATE training_jobs SET status = 'failed', logs = %s, end_time = CURRENT_TIMESTAMP WHERE id = %s",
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
    'asr-worker-heartbeat': {
        'task': 'asr_worker_heartbeat',
        'schedule': float(WORKER_READY_HEARTBEAT_SECONDS),
        'options': {'queue': 'asr_queue'},
    },
    'tts-worker-heartbeat': {
        'task': 'tts_worker_heartbeat',
        'schedule': float(WORKER_READY_HEARTBEAT_SECONDS),
        'options': {'queue': 'tts_queue'},
    },
}
