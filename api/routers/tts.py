from fastapi import APIRouter, HTTPException, Response, Request, status
from pydantic import BaseModel
from typing import Optional
from api.routers.admin import load_system_settings, get_current_user, get_real_ip
from api.services.telemetry_service import redis_client
from api.celery_worker import tts_synthesize_task
import logging
import base64

router = APIRouter()
logger = logging.getLogger(__name__)

class SynthesizeRequest(BaseModel):
    text: str
    voice: Optional[str] = "Kriti-Neural-v1"
    tempo: Optional[float] = 1.0
    pitch: Optional[float] = 0.0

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
        user_identity = user["email"]

    if user_identity == "anonymous":
        # Guest Limit: 25 requests per IP (2 hour TTL)
        client_ip = get_real_ip(request)
        usage_key = f"guest_usage:tts:{client_ip}"
        
        try:
            current_usage = int(redis_client.get(usage_key) or 0)
        except Exception:
            current_usage = 0
            
        if current_usage >= 25:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN, 
                detail="Guest limit reached. Establish a laboratory identity (@arclogi.com) for unlimited access."
            )
        
        redis_client.incr(usage_key)
        redis_client.expire(usage_key, 7200)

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

    try:
        task = tts_synthesize_task.delay(data.text, data.voice, data.tempo, data.pitch, user_identity)

        if user_identity != "anonymous":
            redis_client.set(f"job_owner:{task.id}", user_identity, ex=86400)

        return {"status": "enqueued", "job_id": task.id}
    except Exception as e:
        logger.error(f"TTS Task failed: {e}")
        raise HTTPException(status_code=500, detail="Synthesis engine unreachable.")

@router.get("/status/{job_id}")
async def get_tts_status(job_id: str, request: Request):
    # Optional auth — guests can poll their own anonymous jobs; ownership is
    # only enforced when the job was submitted by an authenticated user.
    user_email = None
    user_role = None
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        try:
            user = await get_current_user(request)
            user_email = user["email"]
            user_role = user.get("role")
        except HTTPException:
            pass  # expired/invalid token — treat as anonymous

    try:
        raw_owner = redis_client.get(f"job_owner:{job_id}")
    except Exception:
        raw_owner = None

    if raw_owner:
        owner = raw_owner.decode() if isinstance(raw_owner, bytes) else raw_owner
        if user_email != owner and user_role != "super_admin":
            raise HTTPException(status_code=403, detail="Access denied: this result belongs to another user.")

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
