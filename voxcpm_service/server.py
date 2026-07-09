"""VoxCPM2 sidecar — a tiny FastAPI service in its own isolated venv.

The main Gunj app talks to this over HTTP (``api/ml/providers/voxcpm.py``) so the
two Python environments never mix dependencies. Run it with:

    python -m uvicorn voxcpm_service.server:app --host 127.0.0.1 --port 8200

or via ``bash run.sh --with-voxcpm`` (creates ``.venv-voxcpm`` automatically).

Endpoints:
  GET  /health     – {ready, device, model, sample_rate, error}
  GET  /languages  – the 30 languages VoxCPM2 supports (for the UI picker)
  POST /generate   – synthesize (standard / design / clone / ultimate)
"""
import os
import logging
import threading

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field
from typing import Optional

from voxcpm_service.engine import engine

logging.basicConfig(level=logging.INFO,
                    format="%(asctime)s [voxcpm] %(levelname)s %(message)s")
logger = logging.getLogger("voxcpm.server")

app = FastAPI(title="VoxCPM2 Sidecar", version="1.0.0")

from voxcpm_service.engine import MODEL_REPO

# Language support is PER MODEL — it must reflect the loaded weights, not a fixed
# list, or the UI could offer languages the model can't actually speak.
#   * VoxCPM2 (2B): 30 languages, auto-detected.
#   * Other VoxCPM variants: BILINGUAL — English + Chinese only (their model
#     cards note performance on other languages is not guaranteed).
LANGUAGES_2B = [
    "English", "Mandarin Chinese", "Cantonese", "Spanish", "French", "German",
    "Italian", "Portuguese", "Russian", "Japanese", "Korean", "Arabic",
    "Turkish", "Vietnamese", "Thai", "Indonesian", "Hindi", "Dutch", "Polish",
    "Swedish", "Greek", "Czech", "Hungarian", "Finnish", "Hebrew", "Romanian",
    "Ukrainian", "Malay", "Filipino", "Danish",
]
LANGUAGES_BILINGUAL = ["English", "Mandarin Chinese"]


def _supported_languages() -> list:
    """Return the languages the LOADED model can actually speak."""
    repo = (MODEL_REPO or "").lower()
    # Anything that isn't the 2B multilingual model is the bilingual line.
    if "voxcpm2" in repo:
        return LANGUAGES_2B
    return LANGUAGES_BILINGUAL


@app.on_event("startup")
def _startup() -> None:
    """Warm the model in a background thread so the HTTP server binds instantly
    and /health can report progress while the 2B weights load."""
    if os.environ.get("VOXCPM_EAGER_LOAD", "1") != "1":
        logger.info("VOXCPM_EAGER_LOAD=0 — model will load on first request.")
        return

    def _load():
        try:
            engine.load()
        except Exception as exc:  # noqa: BLE001 - reported via /health
            logger.error("Background model load failed: %s", exc)

    threading.Thread(target=_load, name="voxcpm-load", daemon=True).start()


@app.get("/health")
def health():
    return engine.status()


@app.get("/languages")
def languages():
    langs = _supported_languages()
    bilingual = langs is LANGUAGES_BILINGUAL
    return {
        "languages": langs,
        "count": len(langs),
        "model": MODEL_REPO,
        "note": ("This model is bilingual — English + Chinese only; other "
                 "languages produce unreliable audio."
                 if bilingual else
                 "Language is auto-detected from the text; no tag needed."),
    }


class GenerateRequest(BaseModel):
    text: str = Field(..., min_length=1, max_length=4000)
    mode: str = Field("standard", pattern="^(standard|design|clone|ultimate)$")
    voice_design: Optional[str] = Field(None, max_length=400)
    style: Optional[str] = Field(None, max_length=400)
    reference_audio_b64: Optional[str] = None
    reference_text: Optional[str] = Field(None, max_length=4000)
    cfg_value: float = Field(2.0, ge=1.0, le=4.0)
    inference_timesteps: int = Field(10, ge=4, le=50)
    normalize: bool = True
    denoise: Optional[bool] = None


@app.post("/generate")
def generate(req: GenerateRequest):
    if not engine.ready:
        st = engine.status()
        raise HTTPException(
            status_code=503,
            detail=f"VoxCPM engine not ready (error={st.get('error')}).",
        )
    if req.mode in ("clone", "ultimate") and not req.reference_audio_b64:
        raise HTTPException(status_code=400,
                            detail=f"mode '{req.mode}' requires reference_audio_b64.")
    try:
        return engine.synthesize(
            text=req.text,
            mode=req.mode,
            voice_design=req.voice_design,
            style=req.style,
            reference_audio_b64=req.reference_audio_b64,
            reference_text=req.reference_text,
            cfg_value=req.cfg_value,
            inference_timesteps=req.inference_timesteps,
            normalize=req.normalize,
            denoise=req.denoise,
        )
    except Exception as exc:  # noqa: BLE001
        logger.exception("VoxCPM synthesis failed")
        raise HTTPException(status_code=500, detail=f"Synthesis failed: {exc}")
