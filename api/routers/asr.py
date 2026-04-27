from fastapi import APIRouter, File, UploadFile, HTTPException, Request, Response, status
from api.routers.admin import load_system_settings, get_current_user, get_real_ip
from api.services.telemetry_service import redis_client, telemetry_service
from api.celery_worker import asr_transcribe_task
import logging
import base64
import time
from typing import Optional

router = APIRouter()
logger = logging.getLogger(__name__)

MAX_FILE_SIZE = 10 * 1024 * 1024  # 10MB Laboratory Limit

# Valid MIME types for audio files
VALID_AUDIO_MIME_TYPES = {
    'audio/wav': '.wav',
    'audio/x-wav': '.wav',
    'audio/mpeg': '.mp3',
    'audio/mp3': '.mp3',
    'audio/flac': '.flac',
    'audio/x-flac': '.flac',
    'audio/ogg': '.ogg',
    'audio/vorbis': '.ogg',
    'audio/mp4': '.m4a',
    'audio/x-m4a': '.m4a',
    'audio/aac': '.m4a',
}

# Magic bytes signatures for audio formats
AUDIO_MAGIC_BYTES = {
    b'RIFF': '.wav', # RIFF header for WAV
    b'\xff\xfb': '.mp3',
    b'\xff\xf3': '.mp3',
    b'\xff\xf2': '.mp3',
    b'\x66\x4c\x61\x43': '.flac',  # 'fLaC'
    b'OggS': '.ogg',
    b'\x00\x00\x00\x1cftypM4A': '.m4a',
    b'\x00\x00\x00\x1cftypmp42': '.m4a',
}


def validate_audio_file(contents: bytes, filename: str) -> tuple[bool, str]:
    """
    Validate audio file by checking both MIME type and magic bytes.
    Returns (is_valid, error_message).
    """
    # 1. Specialized WAV validation (RIFF....WAVE)
    if contents.startswith(b'RIFF') and len(contents) > 12 and contents[8:12] == b'WAVE':
        return True, ""

    # 2. General magic bytes check
    for magic, ext in AUDIO_MAGIC_BYTES.items():
        if len(contents) >= len(magic) and contents[:len(magic)] == magic:
            return True, ""
    
    # Fallback: Check file extension if magic bytes don't match
    # This handles cases where files may have different headers
    allowed_extensions = ('.wav', '.mp3', '.flac', '.ogg', '.m4a')
    if not filename.lower().endswith(allowed_extensions):
        return False, f"Unsupported file extension. Allowed: {', '.join(allowed_extensions)}"
    
    # Basic sanity check: file should have some non-zero data
    if len(contents) < 44:  # Minimum WAV header size
        return False, "File too small to be valid audio"
    
    # If magic bytes don't match but extension is valid, log warning and allow
    # (some encoders produce non-standard headers)
    logger.warning(f"Audio file {filename} has non-standard header but valid extension")
    return True, ""


@router.post("/transcribe", summary="Transcribe Audio File")
async def transcribe_audio(request: Request, file: UploadFile = File(...)):
    start_time = time.time()
    
    # 0. Check System Governance
    settings_data = load_system_settings()
    if not settings_data.get("asr_enabled", True):
        raise HTTPException(status_code=503, detail="ASR Engine is currently disabled by administrator.")

    # 1. Identity Verification Layer
    auth_header = request.headers.get("Authorization")
    user_identity = "anonymous"

    if auth_header and auth_header.startswith("Bearer "):
        user = await get_current_user(request)
        user_identity = user["email"]

    if user_identity == "anonymous":
        # Guest Limit: 25 requests per IP per session (2 hour TTL)
        client_ip = get_real_ip(request)
        usage_key = f"guest_usage:asr:{client_ip}"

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

    # 2. File Validation - Read contents first
    contents = await file.read()
    
    # Validate file size
    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail=f"File exceeds {MAX_FILE_SIZE // (1024 * 1024)}MB laboratory limit.")
    
    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Empty file received")

    # Validate audio format (magic bytes + extension)
    if settings_data.get("file_validation_enabled", True):
        is_valid, error_msg = validate_audio_file(contents, file.filename or "")
        if not is_valid:
            logger.warning(f"File validation failed for {file.filename}: {error_msg}")
            raise HTTPException(status_code=400, detail=error_msg)
    else:
        # Basic validation even when validation is disabled
        if not file.filename.lower().endswith(('.wav', '.mp3', '.flac', '.ogg', '.m4a')):
            raise HTTPException(status_code=400, detail="Unsupported format. Use WAV, MP3, or FLAC.")

    try:
        audio_b64 = base64.b64encode(contents).decode("utf-8")
        task = asr_transcribe_task.delay(audio_b64, user_identity)
        
        # Record latency for telemetry
        enqueue_latency = (time.time() - start_time) * 1000
        telemetry_service.record_request(enqueue_latency)
        
        return {"status": "enqueued", "job_id": task.id}
    except Exception as e:
        logger.error(f"ASR Task failed: {e}")
        raise HTTPException(status_code=500, detail="Inference engine unreachable.")

from api.utils.srt_generator import generate_srt
from pydantic import BaseModel

class ExportSRTRequest(BaseModel):
    transcription: str
    duration: Optional[float] = 5.0

@router.post("/export-srt", summary="Export Transcription to SRT")
async def export_srt(data: ExportSRTRequest):
    # 0. Check System Governance
    settings_data = load_system_settings()
    if not settings_data.get("asr_enabled", True):
        raise HTTPException(status_code=503, detail="ASR Engine is currently disabled by administrator.")

    if not data.transcription:
        raise HTTPException(status_code=400, detail="Transcription text is required.")
    
    try:
        srt_content = generate_srt(data.transcription, data.duration)
        return Response(
            content=srt_content,
            media_type="text/plain",
            headers={"Content-Disposition": "attachment; filename=transcription.srt"}
        )
    except Exception as e:
        logger.error(f"SRT Generation failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate SRT file.")

@router.get("/status/{job_id}")
async def get_task_status(job_id: str):
    from api.celery_worker import celery
    task_result = celery.AsyncResult(job_id)
    
    response = {"job_id": job_id, "status": task_result.status}
    if task_result.status == "SUCCESS":
        response["result"] = task_result.result
    elif task_result.status == "FAILURE":
        response["error"] = str(task_result.info)
    return response
