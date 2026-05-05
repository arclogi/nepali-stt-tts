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
    ADMIN_PASSWORD: str = "arclogi123" # Used for initial seeding only
    SECRET_KEY: str = "arclogi-lab-neural-secret-key-2026-default-dev"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480 # 8 hours

    # Set by docker-compose to "production" — triggers hard-fail on dev secrets
    DOCKER_ENV: str = ""

    # ASR Settings — Nepali MMS-300M + KenLM 4-gram unpruned (v1.4.0)
    ASR_MODEL_PATH: str = str(BASE_DIR / "asr" / "model" / "wav2vec2-mms300m-nepali" / "final")
    ASR_VOCAB_PATH: str = str(BASE_DIR / "asr" / "model" / "wav2vec2-mms300m-nepali" / "final" / "vocab.json")
    ASR_LM_BINARY: str = str(BASE_DIR / "asr" / "model" / "wav2vec2-mms300m-nepali" / "lm" / "nepali_4gram_unpruned.arpa")
    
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
    FRONTEND_URL: str = "http://localhost:80"

    # Google OAuth Settings
    GOOGLE_CLIENT_ID: str = ""
    GOOGLE_CLIENT_SECRET: str = ""
    GOOGLE_REDIRECT_URI: str = "http://localhost:8000/api/v1/auth/google/callback"

    # SMTP — used for password-reset OTP emails. Defaults target Gmail's
    # SMTP relay; SMTP_USER/SMTP_PASSWORD must be a Gmail account + App
    # Password (https://support.google.com/accounts/answer/185833). When
    # credentials are blank the mailer logs the OTP instead of sending so
    # local dev still works.
    SMTP_HOST: str = "smtp.gmail.com"
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""
    SMTP_FROM_NAME: str = "ArcLogi Neural"

    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

settings = Settings()
