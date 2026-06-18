"""VoxCPM2 provider — a thin HTTP client to the isolated sidecar service.

VoxCPM2 (2B params, 30 languages, voice cloning + voice design) cannot share a
Python environment with the Nepali VITS stack: it needs torch>=2.5 + modern
numpy, which conflict with the main app's numpy==1.23.5 / Coqui TTS pins. So the
model lives in a separate process/container (``voxcpm_service/``) and this
provider only speaks HTTP to it. No heavy ML deps are imported here, so loading
this provider never threatens the working VITS/ASR stack.

It implements the same ``TTSProvider`` contract and returns the same
``{audio_content, sample_rate, latency_ms, error}`` dict shape as VITSProvider,
so the Celery task and /tts/status polling path are unchanged.
"""
import base64
import logging
from typing import Any, Dict, Optional

import httpx

from api.ml.base import TTSProvider
from api.utils.config import settings

logger = logging.getLogger(__name__)


class VoxCPMProvider(TTSProvider):
    """Routes synthesis to the VoxCPM2 sidecar over HTTP."""

    def __init__(self) -> None:
        super().__init__()
        self.base_url = settings.VOXCPM_SERVICE_URL.rstrip("/")
        self.timeout = float(settings.VOXCPM_TIMEOUT_SECONDS)
        self._sample_rate = 48000

    # ── lifecycle ────────────────────────────────────────────────────────────
    def load(self, config: Dict[str, Any]) -> None:
        """No weights load in-process — just confirm the sidecar is reachable.

        We do NOT block on full model readiness here: the sidecar warms the 2B
        model in the background. We record its reported sample rate if it is
        already up; otherwise we stay lazy and let infer() surface a clean
        'engine warming up' error.
        """
        self.base_url = (config.get("service_url") or self.base_url).rstrip("/")
        try:
            r = httpx.get(f"{self.base_url}/health", timeout=5.0)
            st = r.json()
            self._sample_rate = int(st.get("sample_rate", 48000))
            logger.info("VoxCPMProvider: sidecar at %s ready=%s device=%s",
                        self.base_url, st.get("ready"), st.get("device"))
        except Exception as exc:
            # Not fatal — the sidecar may still be starting. infer() will retry.
            logger.warning("VoxCPMProvider: sidecar %s not reachable yet (%s).",
                           self.base_url, exc)

    def health(self) -> Dict[str, Any]:
        try:
            return httpx.get(f"{self.base_url}/health", timeout=5.0).json()
        except Exception as exc:
            return {"ready": False, "error": f"sidecar unreachable: {exc}"}

    def unload(self) -> None:
        # Stateless client — nothing to free. The sidecar owns the weights.
        pass

    def train(self, config: Dict[str, Any]) -> None:
        raise NotImplementedError("VoxCPM training is not managed in-app.")

    # ── inference ────────────────────────────────────────────────────────────
    def infer(self, text: str, **kwargs) -> Dict[str, Any]:
        """Synthesize via the sidecar. Accepts the VITS-compatible kwargs plus
        VoxCPM-specific ones (mode, voice_design, style, reference audio…).

        Returns the standard provider dict; on any failure returns an error dict
        (never raises) so ModelRegistry warmup validation and the Celery refund
        path behave exactly as they do for VITS.
        """
        payload = {
            "text": text,
            "mode": kwargs.get("mode", "standard"),
            "voice_design": kwargs.get("voice_design"),
            "style": kwargs.get("style"),
            "reference_audio_b64": kwargs.get("reference_audio_b64"),
            "reference_text": kwargs.get("reference_text"),
            "cfg_value": float(kwargs.get("cfg_value", 2.0)),
            "inference_timesteps": int(kwargs.get("inference_timesteps", 10)),
            "normalize": bool(kwargs.get("normalize", True)),
            "denoise": kwargs.get("denoise"),
        }
        payload = {k: v for k, v in payload.items() if v is not None}

        try:
            r = httpx.post(f"{self.base_url}/generate", json=payload,
                           timeout=self.timeout)
        except httpx.TimeoutException as exc:
            # Reachable but generation ran past the timeout — common on CPU-only
            # hosts. Don't mislabel this as "unreachable".
            logger.error("VoxCPM sidecar timed out after %ss: %s", self.timeout, exc)
            return self._err("Multilingual engine is taking too long to generate "
                             "(it runs on CPU here). Use shorter text or fewer "
                             "inference steps, or run it on a GPU.")
        except Exception as exc:
            logger.error("VoxCPM sidecar request failed: %s", exc)
            return self._err("Multilingual engine unreachable. Is the VoxCPM "
                             "sidecar running?")

        if r.status_code == 503:
            return self._err("Multilingual engine is still warming up. "
                             "Try again in a moment.")
        if r.status_code >= 400:
            detail = self._detail(r)
            logger.error("VoxCPM sidecar error %s: %s", r.status_code, detail)
            return self._err(f"Multilingual synthesis failed: {detail}")

        data = r.json()
        audio_b64 = data.get("audio_b64")
        if not audio_b64:
            return self._err("Multilingual engine returned no audio.")

        self._sample_rate = int(data.get("sample_rate", self._sample_rate))
        return {
            "audio_content": base64.b64decode(audio_b64),
            "sample_rate": self._sample_rate,
            "latency_ms": float(data.get("latency_ms", 0.0)),
            "error": None,
        }

    @staticmethod
    def _detail(r: httpx.Response) -> str:
        try:
            return str(r.json().get("detail", r.text))[:200]
        except Exception:
            return r.text[:200]

    @staticmethod
    def _err(msg: str) -> Dict[str, Any]:
        return {"audio_content": None, "sample_rate": 0, "latency_ms": 0,
                "error": msg}
