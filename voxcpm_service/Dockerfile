# VoxCPM2 sidecar image — fully isolated from the backend image so its
# torch>=2.5 / numpy>=1.24 stack never collides with the main app's pins.
# Python 3.12 (VoxCPM requires >=3.10,<3.13).
FROM python:3.12-slim

ENV PYTHONUNBUFFERED=1 \
    PIP_NO_CACHE_DIR=1 \
    HF_HOME=/models/hf \
    VOXCPM_MODEL_REPO=openbmb/VoxCPM2 \
    PYTORCH_ENABLE_MPS_FALLBACK=1 \
    VOXCPM_DTYPE=auto \
    VOXCPM_OPTIMIZE=0

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
        libsndfile1 ffmpeg git \
    && rm -rf /var/lib/apt/lists/*

COPY voxcpm_service/backend-requirements.txt /app/requirements.txt
RUN pip install --upgrade pip && pip install -r /app/requirements.txt

COPY voxcpm_service /app/voxcpm_service

# Weights are cached under /models/hf (mount a volume so they download once).
VOLUME ["/models/hf"]
EXPOSE 8200

CMD ["python", "-m", "uvicorn", "voxcpm_service.server:app", \
     "--host", "0.0.0.0", "--port", "8200"]
