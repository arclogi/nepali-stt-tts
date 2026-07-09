"""VoxCPM2 engine wrapper — all abilities behind one ``synthesize()`` call.

This module is the ONLY place that imports the heavy ``voxcpm`` package, so it
runs in its own isolated virtualenv (``.venv-voxcpm``, torch >= 2.5) and never
shares a Python environment with the main Gunj app (which pins numpy 1.23.5 +
Coqui TTS and would break under VoxCPM's torch >= 2.5 requirement).

Abilities exposed (see VoxCPM2 README):
  * standard   – plain multilingual TTS (30 languages, auto-detected, no tag)
  * design     – voice design from a natural-language description
  * clone      – controllable cloning (reference audio + optional style)
  * ultimate   – maximum-fidelity cloning (reference audio + its transcript)

The model auto-detects language from the script, so there is no language
parameter — the UI language picker is only a hint to the human.
"""
import io
import os
import time
import base64
import logging
import tempfile
import threading
from typing import Any, Dict, List, Optional

# Let unsupported MPS ops fall back to CPU instead of hard-crashing — set before
# torch is imported anywhere in this process.
os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")

import numpy as np
import soundfile as sf

logger = logging.getLogger("voxcpm.engine")

# Pinned VoxCPM2 release. Override for testing a different checkpoint.
MODEL_REPO = os.environ.get("VOXCPM_MODEL_REPO", "openbmb/VoxCPM2")
# ZipEnhancer denoiser is heavy and runs on CPU even under MPS; default off.
LOAD_DENOISER = os.environ.get("VOXCPM_LOAD_DENOISER", "0") == "1"

# Memory / performance knobs.
#   VOXCPM_DTYPE   – weight precision. Default "auto": float32 on MPS/CPU (the
#                    only reliable precision there — VoxCPM itself upcasts to
#                    float32 on MPS; half precision HANGS), and bfloat16 on
#                    CUDA. Override explicitly ("float16"/"bfloat16") only on a
#                    GPU host. A bad half-precision warm-up auto-falls back to
#                    float32 in place.
#   VOXCPM_OPTIMIZE – torch.compile. Only helps CUDA; on MPS/CPU it inflates
#                     memory and recompiles per input shape (the slow path).
#                     Default OFF; only honoured on CUDA.
DTYPE = os.environ.get("VOXCPM_DTYPE", "auto").lower()
OPTIMIZE = os.environ.get("VOXCPM_OPTIMIZE", "0") == "1"

_DTYPES = {
    "float16": "float16", "fp16": "float16", "half": "float16",
    "bfloat16": "bfloat16", "bf16": "bfloat16",
    "float32": "float32", "fp32": "float32", "full": "float32", "": "float32",
    "auto": "float32",
}


class VoxCPMEngine:
    """Thread-safe singleton wrapper around the VoxCPM2 model.

    Generation is serialized with a lock: VoxCPM holds a single autoregressive
    state, so concurrent ``generate`` calls on one model corrupt each other.
    The sidecar therefore processes one synthesis at a time (a worker pool can
    be added later by running N sidecar replicas).
    """

    def __init__(self) -> None:
        self._model = None
        self._sample_rate = 48000
        self._lock = threading.Lock()
        self._ready = False
        self._error: Optional[str] = None
        self._device = "unknown"
        self._dtype_applied: Optional[str] = None

    # ── lifecycle ────────────────────────────────────────────────────────────
    @property
    def ready(self) -> bool:
        return self._ready

    def status(self) -> Dict[str, Any]:
        return {
            "ready": self._ready,
            "device": self._device,
            "model": MODEL_REPO,
            "sample_rate": self._sample_rate,
            "denoiser": LOAD_DENOISER,
            "dtype": self._dtype_applied,
            "error": self._error,
        }

    def load(self) -> None:
        """Load weights and run a validated warm-up. Idempotent."""
        if self._ready:
            return
        with self._lock:
            if self._ready:
                return
            try:
                from voxcpm import VoxCPM  # heavy import, isolated venv only
            except Exception as exc:  # pragma: no cover - env-dependent
                self._error = (
                    f"voxcpm package not importable: {exc}. Install it into "
                    f"the sidecar venv (pip install voxcpm)."
                )
                logger.error(self._error)
                raise

            t0 = time.time()
            self._device = self._detect_device()
            # torch.compile (optimize) only pays off on CUDA; on MPS/CPU it
            # inflates memory and recompiles per shape — keep it off there.
            optimize = OPTIMIZE and self._device == "cuda"
            # "auto" (default): DON'T cast — keep the library's native dtype
            # (it picks bf16 on CPU/CUDA, float32 on MPS). Forcing a dtype can
            # break generation on some models. Only an explicit VOXCPM_DTYPE
            # override casts, for advanced GPU tuning.
            requested = None if DTYPE in ("auto", "native", "", "none") else _DTYPES.get(DTYPE)
            logger.info("Loading VoxCPM %s on %s (denoiser=%s, optimize=%s, dtype=%s)...",
                        MODEL_REPO, self._device, LOAD_DENOISER, optimize, requested or "native")
            self._model = VoxCPM.from_pretrained(
                MODEL_REPO, load_denoiser=LOAD_DENOISER,
                optimize=optimize, device=self._device,
            )
            try:
                self._sample_rate = int(self._model.tts_model.sample_rate)
            except Exception:
                self._sample_rate = 48000

            # Optional explicit precision cast (advanced; default is no cast).
            applied = self._apply_dtype(requested) if requested else None
            self._empty_cache()
            logger.info("VoxCPM loaded in %.1fs (%d Hz, dtype=%s). Warming up...",
                        time.time() - t0, self._sample_rate, applied or "native")

            # Warm start: a real generate() so the first user request isn't the
            # cold path. Validate it produced audio before declaring ready.
            try:
                wav = self._warmup_generate()
            except Exception as warm_exc:
                # An explicit cast that breaks generation: surface a clear hint
                # to use the default (native) precision rather than failing dark.
                if applied:
                    logger.error("Warm-up failed with dtype=%s (%s). Set VOXCPM_DTYPE=auto "
                                 "to keep the model's native precision.", applied, warm_exc)
                raise
            if wav is None or len(np.asarray(wav).reshape(-1)) == 0:
                self._error = "warm-up produced no audio"
                raise RuntimeError(self._error)

            self._empty_cache()
            self._dtype_applied = applied or "native"
            self._ready = True
            self._error = None
            logger.info("VoxCPM warm-up validated; engine READY in %.1fs total (dtype=%s).",
                        time.time() - t0, self._dtype_applied)

    def _warmup_generate(self):
        return self._model.generate(text="Warm up test.", cfg_value=2.0,
                                    inference_timesteps=5)

    def _apply_dtype(self, name: str) -> Optional[str]:
        """Best-effort cast of the model's nn.Modules to ``name`` precision.

        Returns the dtype actually applied, or None if nothing was cast. Casting
        is in place and cheap (no reload), so it doubles as the float32 fallback.
        """
        import torch
        target = {"float16": torch.float16, "bfloat16": torch.bfloat16,
                  "float32": torch.float32}.get(name)
        if target is None:
            return None
        cast: List[str] = []
        for attr in ("tts_model", "model", "dit", "lm", "audio_vae", "vae"):
            mod = getattr(self._model, attr, None)
            if mod is not None and hasattr(mod, "to"):
                try:
                    mod.to(dtype=target)
                    cast.append(attr)
                    # Keep the model's own dtype record in sync so internal
                    # tensor creation matches the cast weights (avoids fp16/fp32
                    # mismatch errors mid-generation). Best-effort.
                    cfg = getattr(mod, "config", None)
                    if cfg is not None and hasattr(cfg, "dtype"):
                        try:
                            cfg.dtype = target
                        except Exception:
                            pass
                except Exception as exc:
                    logger.warning("dtype cast of %s -> %s failed: %s", attr, name, exc)
        return name if cast else None

    def _empty_cache(self) -> None:
        try:
            import torch, gc
            if torch.cuda.is_available():
                torch.cuda.empty_cache()
            elif torch.backends.mps.is_available():
                torch.mps.empty_cache()
            gc.collect()
        except Exception:
            pass

    def _detect_device(self) -> str:
        try:
            import torch
            if torch.cuda.is_available():
                return "cuda"
            if torch.backends.mps.is_available():
                return "mps"
        except Exception:
            pass
        return "cpu"

    # ── inference ────────────────────────────────────────────────────────────
    def synthesize(
        self,
        text: str,
        mode: str = "standard",
        voice_design: Optional[str] = None,
        style: Optional[str] = None,
        reference_audio_b64: Optional[str] = None,
        reference_text: Optional[str] = None,
        cfg_value: float = 2.0,
        inference_timesteps: int = 10,
        normalize: bool = True,
        denoise: Optional[bool] = None,
    ) -> Dict[str, Any]:
        """Run one synthesis covering every VoxCPM2 mode. Returns WAV + metadata."""
        if not self._ready:
            raise RuntimeError(self._error or "engine not ready")

        # Voice design / controllable style is expressed as a parenthetical
        # prefix on the text — a VoxCPM2 capability. On models without the
        # voice-design feature the model would literally SPEAK the description
        # (e.g. "(a young woman...)"), so only prepend it for VoxCPM2; otherwise
        # drop it so it's never voiced.
        prefix = (voice_design or style or "").strip()
        if prefix and "voxcpm2" in (MODEL_REPO or "").lower():
            if not prefix.startswith("("):
                prefix = f"({prefix})"
            final_text = f"{prefix}{text}"
        else:
            final_text = text

        gen_kwargs: Dict[str, Any] = {
            "text": final_text,
            "cfg_value": float(cfg_value),
            "inference_timesteps": int(inference_timesteps),
        }

        ref_path = None
        try:
            if mode in ("clone", "ultimate") and reference_audio_b64:
                ref_path = self._write_ref_wav(reference_audio_b64)
                # prompt_wav_path (+ prompt_text) is the UNIVERSAL cloning input —
                # it works across VoxCPM model variants, including VoxCPM2.
                gen_kwargs["prompt_wav_path"] = ref_path
                if reference_text:
                    gen_kwargs["prompt_text"] = reference_text
                # reference_wav_path (style-controllable cloning) is VoxCPM2-only;
                # other variants raise "only supported with VoxCPM2 models", so
                # add it only when the VoxCPM2 model is loaded.
                if "voxcpm2" in (MODEL_REPO or "").lower():
                    gen_kwargs["reference_wav_path"] = ref_path

            with self._lock:
                t0 = time.time()
                wav = self._generate(gen_kwargs, normalize=normalize, denoise=denoise)
                latency_ms = (time.time() - t0) * 1000.0

            wav = np.asarray(wav, dtype=np.float32).reshape(-1)
            if wav.size == 0:
                raise RuntimeError("synthesis produced no audio")

            buf = io.BytesIO()
            sf.write(buf, wav, self._sample_rate, format="WAV", subtype="PCM_16")
            return {
                "audio_b64": base64.b64encode(buf.getvalue()).decode("ascii"),
                "sample_rate": self._sample_rate,
                "latency_ms": round(latency_ms, 2),
                "mode": mode,
            }
        finally:
            if ref_path and os.path.exists(ref_path):
                try:
                    os.remove(ref_path)
                except OSError:
                    pass
            # Release the allocator pool so resident memory doesn't creep up
            # across requests (important for the 2B model on a shared Mac).
            self._empty_cache()

    def _generate(self, gen_kwargs: Dict[str, Any], normalize: bool,
                  denoise: Optional[bool]) -> np.ndarray:
        """Call model.generate, tolerating version differences in optional args.

        Older/newer VoxCPM builds accept slightly different optional kwargs
        (normalize, denoise). We try the richest call and progressively drop
        unsupported kwargs rather than hard-failing on a TypeError.
        """
        attempts = [dict(gen_kwargs)]
        rich = dict(gen_kwargs)
        if normalize is not None:
            rich["normalize"] = normalize
        if denoise is not None:
            rich["denoise"] = denoise
        if rich != gen_kwargs:
            attempts.insert(0, rich)

        last_exc: Optional[Exception] = None
        for kwargs in attempts:
            try:
                return self._model.generate(**kwargs)
            except TypeError as exc:
                last_exc = exc
                logger.warning("generate() rejected kwargs %s (%s); retrying leaner.",
                               sorted(set(kwargs) - set(gen_kwargs)), exc)
        raise last_exc or RuntimeError("generate failed")

    def _write_ref_wav(self, b64: str) -> str:
        raw = base64.b64decode(b64)
        fd, path = tempfile.mkstemp(suffix=".wav", prefix="voxcpm_ref_")
        os.close(fd)
        # Re-encode through soundfile so any input container becomes a clean
        # mono 16-bit WAV the model can read.
        data, sr = sf.read(io.BytesIO(raw))
        if data.ndim > 1:
            data = data.mean(axis=1)
        sf.write(path, data, sr, format="WAV", subtype="PCM_16")
        return path


engine = VoxCPMEngine()
