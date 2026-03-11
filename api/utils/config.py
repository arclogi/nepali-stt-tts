import os
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

# Base directory of the project
BASE_DIR = Path(__file__).resolve().parent.parent.parent

class Settings(BaseSettings):
    # API Settings
    API_TITLE: str = "Arclogi ASR-TTS API"
    API_VERSION: str = "1.0.0"
    
    # Security (Defaults for local development, MUST be overridden in production)
    ADMIN_EMAIL: str = "admin@arclogi.com"
    ADMIN_PASSWORD_HASH: str = "$2b$12$6t6L5j4/mGj/t9yQ7x.T3.Hq1yP0f0f0f0f0f0f0f0f0f0f0f" # Default hash
    SECRET_KEY: str = "arclogi-lab-neural-secret-key-2026-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480 # 8 hours

    # ASR Settings
    ASR_MODEL_PATH: str = str(BASE_DIR / "asr" / "model" / "wav2vec2-xlsr-nepali" / "final")
    ASR_VOCAB_PATH: str = str(BASE_DIR / "asr" / "model" / "wav2vec2-xlsr-nepali" / "final" / "vocab.json")
    
    # TTS Settings
    TTS_CHECKPOINT_PATH: str = str(BASE_DIR / "tts" / "model" / "vits_nepali_female_chars-February-13-2026_11+31PM-0000000" / "best_model.pth")
    TTS_CONFIG_PATH: str = str(BASE_DIR / "tts" / "model" / "vits_nepali_female_chars-February-13-2026_11+31PM-0000000" / "config.json")
    
    # Device Settings
    DEVICE: str = "auto"

    # Database Settings
    DATABASE_PATH: str = str(BASE_DIR / "database" / "arclogi.db")

    # Redis Settings
    REDIS_URL: str = "redis://localhost:6379/0"

    # Frontend Settings
    FRONTEND_URL: str = "http://localhost:5173"

    # Google OAuth Settings
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/api/v1/auth/google/callback"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
