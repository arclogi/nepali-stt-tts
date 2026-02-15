from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from api.routers import asr, tts, admin
from api.services.asr_service import asr_service
from api.services.tts_service import tts_service
from api.services.telemetry_service import telemetry_service
import asyncio
import contextlib
import logging

# Configure Logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

@contextlib.asynccontextmanager
async def lifespan(app: FastAPI):
    # Load model on startup using absolute container paths
    logger.info("Loading models...")
    asr_service.load_model(
        model_path="/app/asr/model/wav2vec2-xlsr-nepali/final", 
        vocab_path="/app/asr/model/wav2vec2-xlsr-nepali/final/vocab.json"
    )
    tts_service.load_model(
        checkpoint_path="/app/tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000/best_model.pth",
        config_path="/app/tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000/config.json"
    )
    # Start telemetry broadcast
    broadcast_task = asyncio.create_task(telemetry_service.broadcast_stats())
    yield
    # Clean up on shutdown
    logger.info("Shutting down...")
    broadcast_task.cancel()

app = FastAPI(
    title="Arclogi ASR-TTS API",
    description="API for Nepali ASR and TTS",
    version="1.0.0",
    lifespan=lifespan
)

@app.websocket("/ws/telemetry")
async def websocket_endpoint(websocket: WebSocket):
    await telemetry_service.connect(websocket)
    try:
        while True:
            # Keep connection alive and wait for client-side close
            data = await websocket.receive_text()
    except WebSocketDisconnect:
        await telemetry_service.disconnect(websocket)
    except Exception as e:
        logger.error(f"WebSocket error: {e}")
        await telemetry_service.disconnect(websocket) # FIXED: This must be awaited

# CORS Configuration
origins = ["*"] # Production should be specific, allowing all for local dev stability

app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(asr.router, prefix="/api/asr", tags=["ASR"])
app.include_router(tts.router, prefix="/api/tts", tags=["TTS"])
app.include_router(admin.router, prefix="/api/admin", tags=["Admin"])

from fastapi.responses import RedirectResponse

@app.get("/", include_in_schema=False)
async def root():
    # Primary redirect to the React Frontend
    return RedirectResponse(url="http://localhost:5173")
