
from fastapi import APIRouter, File, UploadFile, HTTPException, Body
from fastapi.responses import Response
from api.services.asr_service import asr_service
from api.utils.srt_generator import generate_srt
import io
import logging

router = APIRouter()
logger = logging.getLogger(__name__)

@router.post("/export-srt")
async def export_srt(data: dict = Body(...)):
    transcription = data.get("transcription")
    if not transcription:
        raise HTTPException(status_code=400, detail="Transcription text is required")
    
    srt_content = generate_srt(transcription)
    return Response(
        content=srt_content,
        media_type="text/plain",
        headers={"Content-Disposition": "attachment; filename=transcription.srt"}
    )

@router.post("/transcribe", summary="Transcribe Audio File")
async def transcribe_audio(file: UploadFile = File(...)):
    if (not file.content_type or not file.content_type.startswith("audio/")) and not file.filename.endswith((".wav", ".mp3", ".flac")):
        raise HTTPException(
            status_code=400,
            detail="Invalid file type. Only audio files (.wav, .mp3, .flac) are allowed."
        )

    try:
        contents = await file.read()
        result = asr_service.transcribe(contents)
        return result
    except Exception as e:
        logger.error(f"Transcription failed: {e}")
        raise HTTPException(status_code=500, detail=str(e))
