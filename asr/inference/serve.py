"""FastAPI service for the Nepali ASR model.

Endpoints:
    GET  /healthz       -> {"ok": true, "device": "...", "lm": bool}
    POST /transcribe    -> multipart/form-data with field "audio" (any soundfile-readable format)
                           Returns {text, confidence, duration_s, rtf, chunks: [...]}

Run:
    python -m uvicorn scripts.serve:app --host 0.0.0.0 --port 8000

Env:
    ASR_MODEL_DIR=models/final     (default)
    ASR_LM_BINARY=lm/nepali_4gram_unpruned.arpa   (optional; recommended)
    ASR_DEVICE=cuda|cpu            (default: auto)
    ASR_MAX_AUDIO_MB=50            (reject larger uploads; default 50)
"""
from __future__ import annotations

import logging
import os
import sys
import time
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.responses import JSONResponse

sys.path.insert(0, str(Path(__file__).resolve().parent))
from inference import ASR  # noqa: E402

logging.basicConfig(
    level=os.environ.get("ASR_LOG_LEVEL", "INFO"),
    format="%(asctime)s %(levelname)s %(name)s %(message)s",
)
log = logging.getLogger("asr.serve")

MODEL_DIR = os.environ.get("ASR_MODEL_DIR", "models/final")
LM_BINARY = os.environ.get("ASR_LM_BINARY") or None
DEVICE = os.environ.get("ASR_DEVICE") or None
MAX_AUDIO_MB = float(os.environ.get("ASR_MAX_AUDIO_MB", "50"))
MAX_AUDIO_BYTES = int(MAX_AUDIO_MB * 1024 * 1024)

ALLOWED_EXTS = {".wav", ".flac", ".ogg", ".mp3", ".m4a", ".webm"}

app = FastAPI(title="Nepali ASR", version="1.0.0")
_asr: Optional[ASR] = None


@app.on_event("startup")
def _load() -> None:
    global _asr
    log.info("loading model from %s (lm=%s, device=%s)", MODEL_DIR, LM_BINARY, DEVICE)
    t0 = time.time()
    _asr = ASR.load(MODEL_DIR, device=DEVICE, lm_binary=LM_BINARY)
    log.info("model loaded in %.2fs on %s", time.time() - t0, _asr.device)


@app.get("/healthz")
def healthz():
    if _asr is None:
        raise HTTPException(503, "model not loaded")
    return {
        "ok": True,
        "model_dir": MODEL_DIR,
        "device": _asr.device,
        "lm": _asr.lm_decoder is not None,
        "amp": _asr.amp,
    }


@app.post("/transcribe")
async def transcribe(audio: UploadFile = File(...)):
    if _asr is None:
        raise HTTPException(503, "model not loaded")

    suffix = Path(audio.filename or "").suffix.lower()
    if suffix and suffix not in ALLOWED_EXTS:
        raise HTTPException(415, f"unsupported audio extension: {suffix}")

    data = await audio.read()
    if not data:
        raise HTTPException(400, "empty upload")
    if len(data) > MAX_AUDIO_BYTES:
        raise HTTPException(413, f"audio exceeds {MAX_AUDIO_MB:.0f} MB limit")

    try:
        result = _asr.transcribe(data)
    except Exception as exc:  # decode failures, unsupported codecs, etc.
        log.exception("transcribe failed: %s", exc)
        raise HTTPException(422, f"transcribe failed: {exc}")

    log.info(
        "transcribed bytes=%d duration=%.2fs rtf=%.3f conf=%.3f chunks=%d",
        len(data), result.duration_s, result.rtf, result.confidence, len(result.chunks),
    )
    return JSONResponse(result.to_dict())
