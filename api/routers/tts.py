<<<<<<< Updated upstream
from fastapi import APIRouter, HTTPException, Response
from api.services.tts_service import tts_service
=======
from fastapi import APIRouter, HTTPException, Response, Request, status
from pydantic import BaseModel
from typing import Optional
from api.routers.admin import load_system_settings, get_current_user, get_real_ip
from api.services.telemetry_service import redis_client
from api.celery_worker import tts_synthesize_task
>>>>>>> Stashed changes
import logging
import base64

router = APIRouter()
logger = logging.getLogger(__name__)

<<<<<<< Updated upstream
@router.post("/synthesize", summary="Synthesize Text to Speech")
async def synthesize_text(text: str, voice: str = "Kriti-Neural-v1"):
    if not text:
=======
class SynthesizeRequest(BaseModel):
    text: str
    voice: Optional[str] = "Kriti-Neural-v1"
    tempo: Optional[float] = 1.0
    pitch: Optional[float] = 0.0

@router.post("/synthesize", summary="Synthesize Text to Speech")
async def synthesize_text(request: Request, data: SynthesizeRequest):
    # 0. Check System Governance
    settings_data = load_system_settings()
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
>>>>>>> Stashed changes
        raise HTTPException(status_code=400, detail="Text is required.")
    
    if len(data.text) > 2000:
        raise HTTPException(status_code=400, detail="Text exceeds safety limit (2000 chars).")

<<<<<<< Updated upstream
    logger.info(f"Synthesizing: {text} with voice: {voice}")
    
    result = tts_service.synthesize(text, voice=voice)
    
    if result.get("error"):
        raise HTTPException(status_code=500, detail=result["error"])

    # Return audio content as WAV
    return Response(
        content=result["audio_content"],
        media_type="audio/wav",
        headers={
            "X-Latency-MS": str(result["latency_ms"]),
            "X-Sample-Rate": str(result["sample_rate"])
        }
    )
=======
    try:
        task = tts_synthesize_task.delay(data.text, data.voice, data.tempo, data.pitch)
        return {"status": "enqueued", "job_id": task.id}
    except Exception as e:
        logger.error(f"TTS Task failed: {e}")
        raise HTTPException(status_code=500, detail="Synthesis engine unreachable.")

@router.get("/status/{job_id}")
async def get_tts_status(job_id: str):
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
    
    return {"job_id": job_id, "status": task_result.status}
>>>>>>> Stashed changes
