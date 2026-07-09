from fastapi import APIRouter, HTTPException, Response, Request, status
from pydantic import BaseModel, Field
from typing import Optional
from api.routers.admin import load_system_settings, get_current_user, get_real_ip, consume_api_token_quota
from api.services.telemetry_service import redis_client
from api.celery_worker import tts_synthesize_task, _refund_charge
from api.utils.credits import debit_credit, ensure_anonymous_call
import logging
import base64
import re

router = APIRouter()
logger = logging.getLogger(__name__)

# Approved production voices for the multi-speaker arclogi-vits-v1 model.
VALID_TTS_VOICES = {"Sita", "Gita", "Bibek", "Prakash"}
DEFAULT_TTS_VOICE = "Sita"

# ─── Public landing-page voice demo ───────────────────────────────────────
# The Home "Voice demo" card lets visitors hear each voice as often as they
# like, so it must NOT debit the metered TTS quota (free tier = 5 calls/mo,
# anonymous = 1/24h). The text is fixed server-side — only a short name slot
# is caller-controlled — so this can never be repurposed as a free arbitrary-
# text TTS API. A generous best-effort per-IP throttle is the only guard, to
# stop a script from hammering the shared worker.
DEMO_RATE_PER_IP = 30          # plays allowed per IP per window
DEMO_RATE_WINDOW = 60          # seconds
_DEMO_NAME_MAX = 32
# Whitelist for the name slot: Devanagari (sans the danda terminators
# U+0964/U+0965), Latin letters, spaces and ZWJ only. Stripping everything
# else removes the sentence terminators (। ॥ ! ?) the synth splits on, so a
# crafted "name" can't smuggle extra utterances into the fixed greeting.
_DEMO_NAME_RE = re.compile("[^ऀ-ॣ०-ॿa-zA-Z ‍]")


def _safe_demo_name(raw: Optional[str]) -> str:
    return _DEMO_NAME_RE.sub("", (raw or "")).strip()[:_DEMO_NAME_MAX]


def _build_demo_greeting(name: str) -> str:
    """Server-fixed greeting spoken by the demo card. Must stay in sync with
    the on-screen copy in web/src/pages/Home.tsx (VoiceDemoStrip)."""
    salutation = f"नमस्ते, {name} जी!" if name else "नमस्ते जी!"
    return (
        f"{salutation} गुञ्ज परिवारमा तपाईंलाई हार्दिक स्वागत छ। "
        "तपाईंको विश्वासका लागि धन्यवाद। हामी तपाईंलाई उत्कृष्ट सेवा प्रदान गर्न "
        "प्रतिबद्ध छौं। कुनै सहायता आवश्यक परेमा निःसंकोच सम्पर्क गर्नुहोस्। "
        "तपाईंको दिन मङ्गलमय रहोस्।"
    )


def _enforce_demo_rate(ip: str) -> None:
    """Best-effort per-IP throttle. Fails OPEN on any Redis hiccup — the demo
    must keep working for real visitors, and it carries no billing value."""
    if not ip:
        return
    key = f"tts_demo_rate:{ip}"
    try:
        count = redis_client.incr(key)
        if count == 1:
            redis_client.expire(key, DEMO_RATE_WINDOW)
    except HTTPException:
        raise
    except Exception as exc:
        logger.warning(f"TTS demo rate-limit check skipped (redis): {exc}")
        return
    if count > DEMO_RATE_PER_IP:
        raise HTTPException(
            status_code=429,
            detail="Too many demo previews — give it a moment and try again.",
        )


# VoxCPM2 multilingual / voice-cloning engine. Nepali stays on VITS (the
# default); clients opt into VoxCPM with engine="voxcpm".
VALID_TTS_ENGINES = {"vits", "voxcpm"}
VALID_VOXCPM_MODES = {"standard", "design", "clone", "ultimate"}
# ~7 MB raw → ~9.4 MB base64. Plenty for a short reference clip; blocks abuse.
_MAX_REF_AUDIO_B64 = 10_000_000


class SynthesizeRequest(BaseModel):
    text: str
    voice: Optional[str] = DEFAULT_TTS_VOICE
    # Audit M10: previously unbounded floats. `tempo=0.0001` allocates
    # multi-minute audio buffers per sentence and OOMs the worker; equally
    # extreme `pitch` shifts produce non-music. Clamp to musical ranges.
    tempo: Optional[float] = Field(default=1.0, ge=0.5, le=2.0)
    pitch: Optional[float] = Field(default=0.0, ge=-12.0, le=12.0)

    # ── VoxCPM2 fields (ignored by the VITS engine) ──────────────────────────
    engine: Optional[str] = Field(default="vits")
    mode: Optional[str] = Field(default="standard")
    language: Optional[str] = Field(default=None, max_length=40)  # display hint only
    voice_design: Optional[str] = Field(default=None, max_length=400)
    style: Optional[str] = Field(default=None, max_length=400)
    reference_audio_b64: Optional[str] = Field(default=None)
    reference_text: Optional[str] = Field(default=None, max_length=4000)
    cfg_value: Optional[float] = Field(default=2.0, ge=1.0, le=4.0)
    inference_timesteps: Optional[int] = Field(default=10, ge=4, le=50)
    denoise: Optional[bool] = Field(default=None)

@router.post("/synthesize", summary="Synthesize Text to Speech")
async def synthesize_text(request: Request, data: SynthesizeRequest):
    # 0. Check System Governance
    settings_data = load_system_settings()
    if settings_data.get("maintenance_mode", False):
        raise HTTPException(status_code=503, detail="Maintenance mode active. Try again shortly.")
    if not settings_data.get("tts_enabled", True):
        raise HTTPException(status_code=503, detail="TTS Engine is currently disabled by administrator.")

    # 1. Identity Verification Layer — resolve the caller and enforce API-token
    #    scope, but defer metering until the text passes validation (audit H2:
    #    a rejected request must never burn a credit / the anonymous slot).
    auth_header = request.headers.get("Authorization")
    user_identity = "anonymous"
    user = None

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

    # 2. Input validation (before charging).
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

    # Resolve the engine. Nepali VITS is the default; VoxCPM is opt-in.
    engine = (data.engine or "vits").strip().lower()
    if engine not in VALID_TTS_ENGINES:
        engine = "vits"

    options = None
    if engine == "voxcpm":
        if not settings_data.get("voxcpm_enabled", True):
            raise HTTPException(status_code=503, detail="Multilingual engine is currently disabled by administrator.")
        mode = (data.mode or "standard").strip().lower()
        if mode not in VALID_VOXCPM_MODES:
            raise HTTPException(status_code=400, detail=f"Invalid VoxCPM mode '{mode}'.")
        if mode in ("clone", "ultimate") and not data.reference_audio_b64:
            raise HTTPException(status_code=400, detail=f"Voice cloning mode '{mode}' requires a reference audio clip.")
        if mode == "design" and not (data.voice_design or "").strip():
            raise HTTPException(status_code=400, detail="Voice design mode requires a voice description.")
        if data.reference_audio_b64 and len(data.reference_audio_b64) > _MAX_REF_AUDIO_B64:
            raise HTTPException(status_code=400, detail="Reference audio clip is too large (max ~7 MB).")
        options = {
            "mode": mode,
            "voice_design": (data.voice_design or None),
            "style": (data.style or None),
            "reference_audio_b64": (data.reference_audio_b64 or None),
            "reference_text": (data.reference_text or None),
            "cfg_value": data.cfg_value,
            "inference_timesteps": data.inference_timesteps,
            "denoise": data.denoise,
        }
        # The "voice" slot becomes a human-readable label for history/logging.
        voice = f"VoxCPM:{mode}"
    else:
        # Normalize the requested voice to an approved production voice. Unknown
        # values fall back to the default rather than failing the request.
        voice = (data.voice or DEFAULT_TTS_VOICE).strip()
        voice = next((v for v in VALID_TTS_VOICES if v.lower() == voice.lower()), DEFAULT_TTS_VOICE)

    # 3. Metering — charge once, only now. The `charge` descriptor travels with
    #    the job so a synthesis failure refunds it (audit H3). NST-107: API
    #    tokens debit their own quota; JWT sessions debit the monthly grant.
    client_ip = get_real_ip(request)
    if user is not None:
        if user.get("_api_token_id") is not None:
            consume_api_token_quota(user["_api_token_id"])
            charge = {"kind": "api_token", "token_id": user["_api_token_id"]}
        else:
            debit_credit(user_identity, "tts")
            charge = {"kind": "credit", "service": "tts", "email": user_identity}
    else:
        # Anonymous TTS quota: 1 call per IP per 24 h.
        ensure_anonymous_call(client_ip, "tts")
        charge = {"kind": "anon", "service": "tts", "ip": client_ip}

    # 4. Enqueue
    try:
        task = tts_synthesize_task.delay(data.text, voice, data.tempo, data.pitch, user_identity, charge, engine, options)

        # Same ownership rules + bounded TTL as ASR (audit M): match the Celery
        # result lifetime envelope so an expired job 404s instead of PENDING.
        owner_key = user_identity if user_identity != "anonymous" else f"guest:{client_ip}"
        redis_client.set(f"job_owner:{task.id}", owner_key, ex=7200)

        return {"status": "enqueued", "job_id": task.id}
    except Exception as e:
        # The broker rejected the job after we debited — give the charge back.
        _refund_charge(charge)
        logger.error(f"TTS Task failed: {e}")
        raise HTTPException(status_code=500, detail="Synthesis engine unreachable.")

@router.get("/engines", summary="List TTS engines, Nepali voices, and VoxCPM status")
async def list_engines():
    """Drives the workspace engine/voice picker. Public — no metering."""
    from api.services.tts_service import tts_service
    voxcpm = tts_service.voxcpm_health()
    languages = []
    if voxcpm.get("ready"):
        try:
            import httpx
            from api.utils.config import settings
            r = httpx.get(f"{settings.VOXCPM_SERVICE_URL.rstrip('/')}/languages", timeout=5.0)
            languages = r.json().get("languages", [])
        except Exception:
            languages = []
    return {
        "engines": [
            {
                "id": "vits",
                "name": "Nepali (arclogi-vits-v1)",
                "kind": "nepali",
                "ready": True,
                "voices": [v for v in VALID_TTS_VOICES],
                "default_voice": DEFAULT_TTS_VOICE,
            },
            {
                "id": "voxcpm",
                "name": "Multilingual & Voice Cloning (VoxCPM2)",
                "kind": "multilingual",
                "ready": bool(voxcpm.get("ready")),
                "status": voxcpm,
                "modes": sorted(VALID_VOXCPM_MODES),
                "languages": languages,
            },
        ]
    }


@router.get("/voxcpm/health", summary="VoxCPM sidecar readiness")
async def voxcpm_health():
    from api.services.tts_service import tts_service
    return tts_service.voxcpm_health()


class DemoRequest(BaseModel):
    name: Optional[str] = Field(default="", max_length=64)
    voice: Optional[str] = DEFAULT_TTS_VOICE


@router.post("/demo", summary="Unmetered landing-page voice demo")
async def synthesize_demo(request: Request, data: DemoRequest):
    """Public, unmetered preview for the Home voice-demo card.

    Unlike /synthesize this debits NO credits and is not subject to the
    anonymous 1/24h rule — visitors (and free-tier users) can preview voices
    as much as they want. The spoken text is built server-side from a fixed
    template, so the only caller input is a short, sanitized name.
    """
    settings_data = load_system_settings()
    if settings_data.get("maintenance_mode", False):
        raise HTTPException(status_code=503, detail="Maintenance mode active. Try again shortly.")
    if not settings_data.get("tts_enabled", True):
        raise HTTPException(status_code=503, detail="TTS Engine is currently disabled by administrator.")

    ip = get_real_ip(request)
    _enforce_demo_rate(ip)

    greeting = _build_demo_greeting(_safe_demo_name(data.name))

    voice = (data.voice or DEFAULT_TTS_VOICE).strip()
    voice = next((v for v in VALID_TTS_VOICES if v.lower() == voice.lower()), DEFAULT_TTS_VOICE)

    try:
        task = tts_synthesize_task.delay(greeting, voice, 1.0, 0.0, "anonymous")
        # Owned by the caller's IP so the same browser can poll /status with
        # no auth header, exactly like an anonymous synthesize job. TTL bounded
        # to the Celery result envelope (audit M).
        redis_client.set(f"job_owner:{task.id}", f"guest:{ip}", ex=7200)
        return {"status": "enqueued", "job_id": task.id}
    except Exception as e:
        logger.error(f"TTS demo task failed: {e}")
        raise HTTPException(status_code=500, detail="Synthesis engine unreachable.")


@router.get("/status/{job_id}")
async def get_tts_status(job_id: str, request: Request):
    from api.routers.asr import _authorize_job_poll
    await _authorize_job_poll(request, job_id, expected_service="tts")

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
