from fastapi import APIRouter, File, UploadFile, HTTPException, Request, Response, status
from api.routers.admin import load_system_settings, get_current_user, get_real_ip, consume_api_token_quota
from api.services.telemetry_service import redis_client, telemetry_service
from api.celery_worker import asr_transcribe_task, _refund_charge
from api.utils.credits import debit_credit, ensure_anonymous_call
import logging
import base64
import time
from typing import Optional

router = APIRouter()
logger = logging.getLogger(__name__)

# Hard ceiling — admin-tunable cap from system_settings is enforced first;
# this absolute limit guards the queue regardless of misconfiguration.
ABSOLUTE_MAX_FILE_SIZE = 50 * 1024 * 1024  # 50 MB hard cap


def _wav_duration_seconds(contents: bytes) -> float | None:
    """Cheap duration probe for WAV files. Returns None for non-WAV."""
    if not (contents.startswith(b"RIFF") and len(contents) >= 44 and contents[8:12] == b"WAVE"):
        return None
    try:
        import struct
        # Walk RIFF chunks to find 'fmt ' and 'data'
        idx = 12
        sample_rate = byte_rate = data_size = None
        while idx + 8 <= len(contents):
            chunk_id = contents[idx:idx + 4]
            chunk_size = struct.unpack_from("<I", contents, idx + 4)[0]
            payload = idx + 8
            if chunk_id == b"fmt " and chunk_size >= 16:
                sample_rate = struct.unpack_from("<I", contents, payload + 4)[0]
                byte_rate = struct.unpack_from("<I", contents, payload + 8)[0]
            elif chunk_id == b"data":
                data_size = chunk_size
                break
            idx = payload + chunk_size + (chunk_size & 1)
        if byte_rate and data_size:
            return data_size / float(byte_rate)
        if sample_rate and data_size:
            return data_size / float(sample_rate * 2)  # assume 16-bit mono
    except Exception:
        return None
    return None


def _audio_duration_seconds(contents: bytes) -> float | None:
    """Best-effort duration probe across formats (audit M).

    The cheap WAV path covers RIFF/WAVE; for MP3/FLAC/OGG we let soundfile read
    just the header (no full decode) so a 60-min non-WAV clip can no longer slip
    past the duration cap and monopolize the solo-pool worker. Returns None when
    the duration can't be determined cheaply — the caller treats None as
    "unknown" and does not reject on duration alone.
    """
    wav = _wav_duration_seconds(contents)
    if wav is not None:
        return wav
    try:
        import io as _io
        import soundfile as _sf
        info = _sf.info(_io.BytesIO(contents))
        if info.samplerate and info.frames:
            return info.frames / float(info.samplerate)
    except Exception:
        return None
    return None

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
    if settings_data.get("maintenance_mode", False):
        raise HTTPException(status_code=503, detail="Maintenance mode active. Try again shortly.")
    if not settings_data.get("asr_enabled", True):
        raise HTTPException(status_code=503, detail="ASR Engine is currently disabled by administrator.")

    # 1. Identity Verification Layer — resolve the caller and enforce API-token
    #    scope, but do NOT debit yet. Metering is deferred until after the file
    #    passes validation (audit H2: a rejected 413/400 must never burn a
    #    credit or the single anonymous slot).
    auth_header = request.headers.get("Authorization")
    user_identity = "anonymous"
    user = None

    if auth_header and auth_header.startswith("Bearer "):
        user = await get_current_user(request)
        # API tokens are service-scoped; reject if minted for TTS-only.
        token_service = user.get("_api_token_service")
        if token_service and token_service not in ("asr", "both"):
            raise HTTPException(
                status_code=403,
                detail="This API token is scoped to TTS only. Mint a new one with service=asr.",
            )
        user_identity = user["email"]

    # 2. File Validation - Read contents first
    contents = await file.read()

    # Validate file size — admin-tunable cap, bounded by ABSOLUTE_MAX_FILE_SIZE
    cap_mb = max(1, min(int(settings_data.get("asr_max_file_size_mb", 10)), ABSOLUTE_MAX_FILE_SIZE // (1024 * 1024)))
    cap_bytes = cap_mb * 1024 * 1024
    if len(contents) > cap_bytes:
        raise HTTPException(status_code=413, detail=f"File exceeds {cap_mb} MB limit. Compress or trim and retry.")

    if len(contents) == 0:
        raise HTTPException(status_code=400, detail="Empty file received")

    # Duration check (WAV via cheap header math, MP3/FLAC/OGG via soundfile
    # header read) — protects the worker queue from multi-minute clips (audit M).
    max_duration = int(settings_data.get("asr_max_duration_seconds", 180))
    duration = _audio_duration_seconds(contents)
    if duration is not None and duration > max_duration:
        raise HTTPException(
            status_code=413,
            detail=f"Audio length {duration:.0f}s exceeds {max_duration}s limit. Split into shorter clips."
        )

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

    # 3. Metering — charge exactly once, only now that the request is known
    #    good. The `charge` descriptor travels with the job so an engine
    #    failure in the worker refunds it (audit H3). NST-107: API tokens
    #    debit their own quota; JWT sessions debit the user's monthly grant.
    client_ip = get_real_ip(request)
    if user is not None:
        if user.get("_api_token_id") is not None:
            consume_api_token_quota(user["_api_token_id"])
            charge = {"kind": "api_token", "token_id": user["_api_token_id"]}
        else:
            debit_credit(user_identity, "asr")
            charge = {"kind": "credit", "service": "asr", "email": user_identity}
    else:
        # Anonymous quota: 1 ASR call per IP per 24 h. The strict "one try"
        # mirrors how big platforms expose a demo without giving away free
        # integration capacity.
        ensure_anonymous_call(client_ip, "asr")
        charge = {"kind": "anon", "service": "asr", "ip": client_ip}

    # 4. Enqueue
    try:
        audio_b64 = base64.b64encode(contents).decode("utf-8")
        task = asr_transcribe_task.delay(audio_b64, user_identity, charge)

        # Bind every job to its submitter so /asr/status/{id} can verify the
        # poller. Authenticated submissions key by email; guest submissions key
        # by `guest:<ip>` so a different IP cannot poll a stranger's job.
        owner_key = user_identity if user_identity != "anonymous" else f"guest:{client_ip}"
        # TTL bounded to the Celery result lifetime envelope (task_time_limit
        # 3600s + result_expires 3600s). The old 24h TTL outlived the 1h result,
        # so an expired job reported PENDING for ~23h instead of 404 (audit M).
        redis_client.set(f"job_owner:{task.id}", owner_key, ex=7200)

        # Record latency for telemetry
        enqueue_latency = (time.time() - start_time) * 1000
        telemetry_service.record_request(enqueue_latency)

        return {"status": "enqueued", "job_id": task.id}
    except Exception as e:
        # The broker rejected the job after we debited — give the charge back.
        _refund_charge(charge)
        logger.error(f"ASR Task failed: {e}")
        raise HTTPException(status_code=500, detail="Inference engine unreachable.")

from api.utils.srt_generator import generate_srt
from pydantic import BaseModel

class ExportSRTRequest(BaseModel):
    transcription: str
    duration: Optional[float] = 5.0

EXPORT_SRT_MAX_CHARS = 50_000
EXPORT_SRT_MIN_DURATION = 0.1
EXPORT_SRT_MAX_DURATION = 36_000.0


@router.post("/export-srt", summary="Export Transcription to SRT")
async def export_srt(data: ExportSRTRequest, request: Request):
    """Render attacker-supplied text as a downloadable .srt.

    Hardened per audit H18: previously had no auth, no rate limit, no input
    caps. It was a free CPU burn and a reflected-content download (the
    response is `Content-Disposition: attachment` from a trusted domain).
    Now requires either a session JWT or a guest-quota slot, and bounds
    both inputs.
    """
    # 0. Check System Governance
    settings_data = load_system_settings()
    if not settings_data.get("asr_enabled", True):
        raise HTTPException(status_code=503, detail="ASR Engine is currently disabled by administrator.")

    # 1. Validate inputs BEFORE charging (audit H2). This endpoint is fully
    #    synchronous — no worker, so there is nothing to refund; the fix is
    #    simply to reject malformed requests before metering them.
    if not data.transcription:
        raise HTTPException(status_code=400, detail="Transcription text is required.")
    if len(data.transcription) > EXPORT_SRT_MAX_CHARS:
        raise HTTPException(
            status_code=413,
            detail=f"Transcription exceeds {EXPORT_SRT_MAX_CHARS} char cap; split it before export.",
        )
    duration = data.duration if data.duration is not None else 5.0
    if not (EXPORT_SRT_MIN_DURATION <= duration <= EXPORT_SRT_MAX_DURATION):
        raise HTTPException(
            status_code=400,
            detail=f"Duration must be between {EXPORT_SRT_MIN_DURATION}s and {EXPORT_SRT_MAX_DURATION}s.",
        )

    # 2. Auth gate: authenticated callers debit one ASR credit (or the
    #    API token's quota if minted with an asr/both scope). Guests
    #    share the strict 1-call/24h anonymous limit with /transcribe.
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        user = await get_current_user(request)
        token_service = user.get("_api_token_service")
        if token_service and token_service not in ("asr", "both"):
            raise HTTPException(
                status_code=403,
                detail="This API token is scoped to TTS only and cannot export SRTs.",
            )
        if user.get("_api_token_id") is not None:
            consume_api_token_quota(user["_api_token_id"])
        else:
            debit_credit(user["email"], "asr")
    else:
        ensure_anonymous_call(get_real_ip(request), "asr")

    try:
        srt_content = generate_srt(data.transcription, duration)
        return Response(
            content=srt_content,
            media_type="text/plain",
            headers={"Content-Disposition": "attachment; filename=transcription.srt"},
        )
    except Exception as e:
        logger.error(f"SRT Generation failed: {e}")
        raise HTTPException(status_code=500, detail="Failed to generate SRT file.")

@router.get("/status/{job_id}")
async def get_task_status(job_id: str, request: Request):
    # `_authorize_job_poll` is async — must `await`, otherwise the coroutine
    # is discarded and the auth check is silently skipped. (Latent bug,
    # caught while wiring the new service-scope guard.)
    await _authorize_job_poll(request, job_id, expected_service="asr")

    from api.celery_worker import celery
    task_result = celery.AsyncResult(job_id)

    response = {"job_id": job_id, "status": task_result.status}
    if task_result.status == "SUCCESS":
        response["result"] = task_result.result
    elif task_result.status == "FAILURE":
        response["error"] = str(task_result.info)
    return response


async def _authorize_job_poll(request: Request, job_id: str, expected_service: Optional[str] = None) -> None:
    """Shared ownership check for ASR/TTS status polling.

    Resolution rules:
      * If `Authorization: Bearer ...` is present, it must be valid.
        Bad/expired tokens raise 401 — never silently demoted to anonymous,
        because doing so let anyone poll any guessed job_id with a junk header.
      * The job must have a known submitter recorded in Redis. Missing keys
        return 404 (job result expired, broker amnesia, or guessed id).
      * `email` owners must be polled by the same email or a super_admin.
      * `guest:<ip>` owners must be polled by the same IP, with no auth header.
      * If the caller authenticated via a `gunj_*` API token, the token's
        service scope must match the route the poll came from — otherwise
        a `gunj_tts_*` could be used to poll ASR results and vice-versa.
        Polling does NOT consume API-token quota (the resolve/consume
        split moved debit to inference submits only — NST-107 fix).
    """
    user_email: Optional[str] = None
    user_role: Optional[str] = None
    auth_header = request.headers.get("Authorization")
    if auth_header and auth_header.startswith("Bearer "):
        # Strict: present-but-invalid → 401. get_current_user already raises.
        user = await get_current_user(request)
        user_email = user["email"]
        user_role = user.get("role")
        token_service = user.get("_api_token_service")
        if expected_service and token_service and token_service not in (expected_service, "both"):
            raise HTTPException(
                status_code=403,
                detail=(
                    f"This API token is scoped to {token_service.upper()} only "
                    f"and cannot poll {expected_service.upper()} results."
                ),
            )

    try:
        raw_owner = redis_client.get(f"job_owner:{job_id}")
    except Exception:
        raw_owner = None

    if not raw_owner:
        # No record of who submitted this job. Don't leak whether the id ever
        # existed — return a generic not-found.
        raise HTTPException(status_code=404, detail="Job not found or expired.")

    owner = raw_owner.decode() if isinstance(raw_owner, bytes) else raw_owner

    if owner.startswith("guest:"):
        if user_email and user_role != "super_admin":
            raise HTTPException(status_code=403, detail="Access denied: this result belongs to another user.")
        owner_ip = owner[len("guest:"):]
        if owner_ip != get_real_ip(request):
            raise HTTPException(status_code=403, detail="Access denied: this result belongs to another user.")
        return

    # Authenticated owner.
    if user_role == "super_admin":
        return
    if user_email != owner:
        raise HTTPException(status_code=403, detail="Access denied: this result belongs to another user.")
