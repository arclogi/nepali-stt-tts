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
    ADMIN_PASSWORD: str = "arclogi_admin_prod_pass_2026_sec"
    SECRET_KEY: str = "gunj_prod_secret_key_8492048201948102948190248_sec"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480 # 8 hours

    # Set by docker-compose to "production" — triggers hard-fail on dev secrets
    DOCKER_ENV: str = ""

    # ASR Settings — Nepali MMS-300M + KenLM 4-gram unpruned (v1.4.0)
    ASR_MODEL_PATH: str = str(BASE_DIR / "asr" / "model" / "wav2vec2-mms300m-nepali" / "final")
    ASR_VOCAB_PATH: str = str(BASE_DIR / "asr" / "model" / "wav2vec2-mms300m-nepali" / "final" / "vocab.json")
    # Prefer the KenLM binary (.bin) — faster startup, same accuracy. The provider
    # auto-detects .bin then .arpa regardless, but the documented default should
    # name the artifact actually used. Override with ASR_LM_BINARY.
    ASR_LM_BINARY: str = str(BASE_DIR / "asr" / "model" / "wav2vec2-mms300m-nepali" / "lm" / "nepali_4gram_unpruned.bin")
    
    # TTS Settings — multi-speaker Nepali VITS (arclogi-vits-v1).
    # Override per-deployment via the TTS_CHECKPOINT_PATH / TTS_CONFIG_PATH env
    # vars (pydantic BaseSettings reads them automatically) when the on-disk
    # model directory differs from the default layout. Validated at startup by
    # api.main._validate_model_paths and gated by /ready.
    TTS_CHECKPOINT_PATH: str = str(BASE_DIR / "tts" / "model" / "vits_nepali_multispeaker" / "model.pth")
    TTS_CONFIG_PATH: str = str(BASE_DIR / "tts" / "model" / "vits_nepali_multispeaker" / "config.json")

    # VoxCPM2 multilingual + voice-cloning engine runs as an ISOLATED sidecar
    # (own venv/container, torch>=2.5) reached over HTTP — see voxcpm_service/.
    # Nepali VITS stays the default; VoxCPM is opt-in per request (engine=voxcpm).
    VOXCPM_SERVICE_URL: str = "http://127.0.0.1:8200"
    # Generation can be slow on CPU-only hosts (no GPU/MPS). Give it room; the
    # Celery task_time_limit (3600s) is the real upper bound.
    VOXCPM_TIMEOUT_SECONDS: float = 300.0

    # Inference cache (NST-117 D3) — Redis-backed ASR/TTS result cache.
    # Default OFF so it is behaviorally inert until explicitly enabled.
    INFERENCE_CACHE_ENABLED: bool = False
    INFERENCE_CACHE_TTL_SECONDS: int = 86400  # 24h

    # Device Settings
    DEVICE: str = "auto"

    # Database Settings — Neon PostgreSQL (Arc Logi / Gunj)
    DATABASE_URL: str = "postgresql://neondb_owner:npg_hK6TwZ0mtDUy@ep-rough-glitter-ahpjvc9s-pooler.c-3.us-east-1.aws.neon.tech/neondb?sslmode=require"

    # Redis Settings
    REDIS_URL: str = "redis://localhost:6379/0"

    # Trusted reverse proxies — only requests arriving from one of these
    # source IPs (or CIDR ranges) are allowed to set X-Forwarded-For; from
    # any other client the header is ignored and we fall back to
    # request.client.host. See audit finding C1.
    TRUSTED_PROXY_IPS: str = "127.0.0.1,172.16.0.0/12,10.0.0.0/8"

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
