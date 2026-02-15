from fastapi import APIRouter, HTTPException, Response
from api.services.tts_service import tts_service
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/synthesize", summary="Synthesize Text to Speech")
async def synthesize_text(text: str, voice: str = "Kriti-Neural-v1"):
    if not text:
        raise HTTPException(status_code=400, detail="Text is required.")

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
