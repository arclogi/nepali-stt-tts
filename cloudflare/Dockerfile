# Gunj backend, CPU only: API + Celery workers + Redis in one container.
# Built for Cloudflare Containers; the same image runs on any Docker host.
# VoxCPM2 and model training are not included.
#
# Build from the repository root, with the model weights in place (README.md):
#   docker build --platform linux/amd64 -f cloudflare/Dockerfile -t gunj-api .
FROM ubuntu:24.04 AS builder

RUN apt-get update && apt-get install -y --no-install-recommends \
        build-essential cmake python3-dev python3-venv ca-certificates \
        libboost-program-options-dev libboost-system-dev libboost-thread-dev \
        zlib1g-dev libbz2-dev liblzma-dev \
    && rm -rf /var/lib/apt/lists/*

# The default PyTorch wheels bundle several GB of CUDA libraries.
ARG TORCH_INDEX_URL=https://download.pytorch.org/whl/cpu
ENV PIP_NO_CACHE_DIR=1 PIP_DISABLE_PIP_VERSION_CHECK=1

COPY backend-requirements.txt cloudflare/constraints.txt /build/
RUN python3 -m venv /opt/venv \
    && /opt/venv/bin/pip install -c /build/constraints.txt \
        --index-url "$TORCH_INDEX_URL" torch torchaudio \
    && grep -vE '^(torch|torchaudio|pytest)' /build/backend-requirements.txt > /build/requirements.txt \
    && /opt/venv/bin/pip install -c /build/constraints.txt -r /build/requirements.txt

FROM ubuntu:24.04

RUN apt-get update && apt-get install -y --no-install-recommends \
        python3 redis-server ffmpeg libsndfile1 espeak-ng tini ca-certificates \
    && rm -rf /var/lib/apt/lists/* \
    && useradd --create-home --uid 1001 gunj

COPY --from=builder /opt/venv /opt/venv

ENV PATH=/opt/venv/bin:$PATH \
    PYTHONUNBUFFERED=1 \
    PYTHONPATH=/app \
    DOCKER_ENV=production \
    DEVICE=cpu \
    ASR_INT8=true \
    HF_HUB_OFFLINE=1

WORKDIR /app
# Weights change rarely, so they sit in their own layers below the code.
COPY --chown=gunj asr/model/ ./asr/model/
COPY --chown=gunj tts/model/ ./tts/model/
COPY --chown=gunj asr/__init__.py ./asr/
COPY --chown=gunj asr/inference/ ./asr/inference/
COPY --chown=gunj scripts/ ./scripts/
COPY --chown=gunj cloudflare/start.sh cloudflare/prepare_db.sh cloudflare/preflight.py ./cloudflare/
COPY --chown=gunj api/ ./api/
RUN mkdir -p data logs && chown gunj /app data logs

USER gunj
EXPOSE 8000
ENTRYPOINT ["/usr/bin/tini", "--"]
CMD ["/app/cloudflare/start.sh"]
