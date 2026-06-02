"""NST-117 D3 — Redis-backed inference result cache (opt-in, default OFF).

Caches ASR/TTS inference results keyed by a deterministic request hash so that
repeated identical requests skip the model entirely. Disabled by default
(``INFERENCE_CACHE_ENABLED=false``) so it is behaviorally inert until ops turn
it on — a true zero-impact default.

Correctness rules baked in:
  * Keys are namespaced by the ACTIVE model_id, so a hot-swap/rollback (which
    changes model_id) automatically invalidates stale entries — no manual purge.
  * TTS keys include voice + tempo + pitch (the NST-115 seed makes synthesis
    deterministic per (text,voice); tempo/pitch change the waveform, so they
    MUST be in the key).
  * Error results are never cached.
  * All Redis ops go through the resilient wrapper, which swallows failures and
    returns the default — so a Redis outage transparently falls back to compute.
"""
from __future__ import annotations

import hashlib
import json
import logging
from typing import Optional

logger = logging.getLogger(__name__)

_PREFIX = "infer"


def enabled() -> bool:
    from api.utils.config import settings
    return bool(getattr(settings, "INFERENCE_CACHE_ENABLED", False))


def _ttl() -> int:
    from api.utils.config import settings
    return int(getattr(settings, "INFERENCE_CACHE_TTL_SECONDS", 86400))


def _sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


# --- key builders ----------------------------------------------------------

def asr_key(audio_bytes: bytes, model_id: Optional[str]) -> Optional[str]:
    if not model_id:
        return None
    return f"{_PREFIX}:asr:{model_id}:{_sha(audio_bytes)}"


def tts_key(text: str, voice: str, tempo: float, pitch: float, model_id: Optional[str]) -> Optional[str]:
    if not model_id:
        return None
    payload = f"{text}\x00{voice}\x00{float(tempo):.4f}\x00{float(pitch):.4f}".encode("utf-8")
    return f"{_PREFIX}:tts:{model_id}:{_sha(payload)}"


# --- ASR (JSON dict) -------------------------------------------------------

def _asr_is_error(result: dict) -> bool:
    if not isinstance(result, dict):
        return True
    if result.get("trace_id"):
        return True
    text = str(result.get("transcription", ""))
    return text.startswith("Error:") or text.startswith("Internal")


def get_asr(key: Optional[str]) -> Optional[dict]:
    if not key:
        return None
    from api.utils.redis_client import get_redis_client
    raw = get_redis_client().get(key)
    if raw is None:
        return None
    try:
        result = json.loads(raw)
    except Exception:
        return None
    # A poisoned/colliding entry (non-dict JSON) must fall back to compute, not
    # crash — get_asr is called before the service's try block.
    if not isinstance(result, dict):
        return None
    result["latency_ms"] = 0       # served from cache — original latency would mislead telemetry
    result["cached"] = True
    return result


def set_asr(key: Optional[str], result: dict) -> None:
    if not key or _asr_is_error(result):
        return
    from api.utils.redis_client import get_redis_client
    try:
        payload = json.dumps(result, ensure_ascii=False).encode("utf-8")
    except Exception:
        return
    get_redis_client().set(key, payload, ex=_ttl())


# --- TTS (sample_rate header + raw WAV bytes) ------------------------------

def _tts_is_error(result: dict) -> bool:
    return (not isinstance(result, dict)) or bool(result.get("error")) or not result.get("audio_content")


def get_tts(key: Optional[str]) -> Optional[dict]:
    if not key:
        return None
    from api.utils.redis_client import get_redis_client
    raw = get_redis_client().get(key)
    if raw is None or len(raw) < 4:
        return None
    try:
        header_len = int.from_bytes(raw[:4], "big")
        if header_len <= 0 or header_len > len(raw) - 4:
            return None       # implausible frame → fall back to compute
        header = json.loads(raw[4:4 + header_len])
        audio = raw[4 + header_len:]
    except Exception:
        return None
    return {
        "audio_content": audio,
        "sample_rate": header.get("sample_rate", 0),
        "latency_ms": 0,
        "error": None,
        "cached": True,
    }


def set_tts(key: Optional[str], result: dict) -> None:
    if not key or _tts_is_error(result):
        return
    from api.utils.redis_client import get_redis_client
    try:
        header = json.dumps({"sample_rate": result.get("sample_rate", 0)}).encode("utf-8")
        value = len(header).to_bytes(4, "big") + header + result["audio_content"]
    except Exception:
        return
    get_redis_client().set(key, value, ex=_ttl())
