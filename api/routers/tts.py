from fastapi import APIRouter, HTTPException, Response, Request, status
from pydantic import BaseModel, Field
from typing import Optional
from api.routers.admin import load_system_settings, get_current_user, get_real_ip
from api.services.telemetry_service import redis_client
from api.celery_worker import tts_synthesize_task
import logging
import base64

router = APIRouter()
logger = logging.getLogger(__name__)

# Approved production voices for the multi-speaker arclogi-vits-v1 model.
VALID_TTS_VOICES = {"Sita", "Gita", "Bibek", "Prakash"}
DEFAULT_TTS_VOICE = "Sita"


class SynthesizeRequest(BaseModel):
    text: str
    voice: Optional[str] = DEFAULT_TTS_VOICE
    # Audit M10: previously unbounded floats. `tempo=0.0001` allocates
    # multi-minute audio buffers per sentence and OOMs the worker; equally
    # extreme `pitch` shifts produce non-music. Clamp to musical ranges.
    tempo: Optional[float] = Field(default=1.0, ge=0.5, le=2.0)
    pitch: Optional[float] = Field(default=0.0, ge=-12.0, le=12.0)

@router.post("/synthesize", summary="Synthesize Text to Speech")
async def synthesize_text(request: Request, data: SynthesizeRequest):
    # 0. Check System Governance
    settings_data = load_system_settings()
    if settings_data.get("maintenance_mode", False):
        raise HTTPException(status_code=503, detail="Maintenance mode active. Try again shortly.")
    if not settings_data.get("tts_enabled", True):
        raise HTTPException(status_code=503, detail="TTS Engine is currently disabled by administrator.")

    # 1. Identity Verification Layer
    auth_header = request.headers.get("Authorization")
    user_identity = "anonymous"

    if auth_header and auth_header.startswith("Bearer "):
        user = await get_current_user(request)
        # API tokens are service-scoped; reject if minted for ASR-only.
        token_service = user.get("_api_token_service")
        if token_service and token_service not in ("tts", "both"):
            raise HTTPException(
                status_code=403,
                detail="This API token is scoped to ASR only. Mint a new one with service=tts.",
            )
        user_identity = user["email"]

    if user_identity == "anonymous":
        # Audit H11: atomic INCR-first + fail-closed on Redis error.
        client_ip = get_real_ip(request)
        usage_key = f"guest_usage:tts:{client_ip}"
        new_count = redis_client.incr(usage_key)
        if new_count is None:
            raise HTTPException(status_code=503, detail="Rate limit service unavailable; retry shortly.")
        if new_count == 1:
            redis_client.expire(usage_key, 7200)
        if new_count > 25:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Guest limit reached. Establish a laboratory identity (@arclogi.com) for unlimited access.",
            )

    if not data.text:
        raise HTTPException(status_code=400, detail="Text is required.")

    max_chars = int(settings_data.get("tts_max_chars", 2000))
    max_words = int(settings_data.get("tts_max_words", 350))
    text_stripped = data.text.strip()
    if len(text_stripped) > max_chars:
        raise HTTPException(status_code=400, detail=f"Text exceeds {max_chars} character limit.")
    word_count = len(text_stripped.split())
    if word_count > max_words:
        raise HTTPException(
            status_code=400,
            detail=f"Text has {word_count} words; limit is {max_words}. Trim or split into batches."
        )

    # Normalize the requested voice to an approved production voice. Unknown
    # values fall back to the default rather than failing the request.
    voice = (data.voice or DEFAULT_TTS_VOICE).strip()
    voice = next((v for v in VALID_TTS_VOICES if v.lower() == voice.lower()), DEFAULT_TTS_VOICE)

    try:
        task = tts_synthesize_task.delay(data.text, voice, data.tempo, data.pitch, user_identity)

        # Same ownership rules as ASR — see api/routers/asr.py:_authorize_job_poll.
        owner_key = user_identity if user_identity != "anonymous" else f"guest:{get_real_ip(request)}"
        redis_client.set(f"job_owner:{task.id}", owner_key, ex=86400)

        return {"status": "enqueued", "job_id": task.id}
    except Exception as e:
        logger.error(f"TTS Task failed: {e}")
        raise HTTPException(status_code=500, detail="Synthesis engine unreachable.")

@router.get("/status/{job_id}")
async def get_tts_status(job_id: str, request: Request):
    from api.routers.asr import _authorize_job_poll
    await _authorize_job_poll(request, job_id)

    from api.celery_worker import celery
    task_result = celery.AsyncResult(job_id)
    
    if task_result.status == "SUCCESS":
        result = task_result.result
        if not result or "audio_content" not in result:
             raise HTTPException(status_code=500, detail="Inference result corrupted.")
             
        if result.get("error"):
             raise HTTPException(status_code=500, detail=result["error"])
             
        audio_content = base64.b64decode(result["audio_content"])
        return Response(
            content=audio_content,
            media_type="audio/wav",
            headers={
                "X-Latency-MS": str(result.get("latency_ms", 0)),
                "X-Sample-Rate": str(result.get("sample_rate", 22050))
            }
        )
    elif task_result.status == "FAILURE":
        return {"job_id": job_id, "status": task_result.status, "error": str(task_result.info)}
    
    return {"job_id": job_id, "status": task_result.status}
