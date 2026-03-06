from fastapi import APIRouter, HTTPException, Response
from pydantic import BaseModel
from api.services.tts_service import tts_service
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

# ✅ Pydantic model for JSON body
class SynthesizeRequest(BaseModel):
    text: str
    voice: str = "Kriti-Neural-v1"

@router.post("/synthesize", summary="Synthesize Text to Speech")
async def synthesize_text(request: SynthesizeRequest):
    if not request.text:
        raise HTTPException(status_code=400, detail="Text is required.")

    logger.info(f"Synthesizing: {request.text} with voice: {request.voice}")

    # Call your TTS service
    result = tts_service.synthesize(request.text, voice=request.voice)

    if result.get("error"):
        raise HTTPException(status_code=500, detail=result["error"])

    # Return audio as WAV
    return Response(
        content=result["audio_content"],
        media_type="audio/wav",
        headers={
            "X-Latency-MS": str(result["latency_ms"]),
            "X-Sample-Rate": str(result["sample_rate"])
        }
    )
