"""Production ASR provider — Nepali MMS-300M + KenLM 4-gram unpruned (v1.4.0).

Wraps the standalone `asr.inference.ASR` class behind the `ASRProvider`
interface used by the registry, Celery worker, and FastAPI router. The
provider keeps the legacy `infer(audio_bytes) -> {transcription, confidence,
latency_ms}` shape and adds the new fields (duration_s, rtf, chunks) that
the upgraded model exposes.
"""
import os
import sys
import time
import logging
from pathlib import Path
from typing import Any, Dict, Optional

import torch

sys.path.append(os.getcwd())

from api.ml.base import ASRProvider, clear_device_cache

logger = logging.getLogger(__name__)


def _resolve_lm_artifact(model_dir: Path, override: Optional[str] = None) -> Optional[Path]:
    """Locate the KenLM artifact next to the model.

    Search order:
      1. explicit override (env var or config)
      2. <model_dir>/../lm/nepali_4gram_unpruned.bin   (faster startup)
      3. <model_dir>/../lm/nepali_4gram_unpruned.arpa  (production v1.4.0)
      4. legacy: <project>/asr/model/nepali_lm.arpa
    """
    if override:
        p = Path(override).expanduser()
        return p if p.exists() else None

    bundle_root = model_dir.parent  # e.g. .../wav2vec2-mms300m-nepali
    for candidate in (
        bundle_root / "lm" / "nepali_4gram_unpruned.bin",
        bundle_root / "lm" / "nepali_4gram_unpruned.arpa",
    ):
        if candidate.exists():
            return candidate

    legacy = bundle_root.parent / "nepali_lm.arpa"
    if legacy.exists():
        return legacy
    return None


class Wav2Vec2Provider(ASRProvider):
    """ASRProvider backed by the v1.4.0 MMS-300M acoustic model + KenLM decoder."""

    # Defaults baked in by the v1.4.0 release (see models/final/model_card.json).
    LM_ALPHA = 0.5
    LM_BETA = 0.5
    LM_BEAM_WIDTH = 100

    def __init__(self):
        super().__init__()
        self.asr = None  # asr.inference.ASR instance
        self.device: Optional[str] = None
        self.lm_path: Optional[Path] = None
        self.model_path: Optional[Path] = None

    # --- ASRProvider interface -------------------------------------------------

    def load(self, config: Dict[str, Any]) -> None:
        """Load the acoustic model and (optional) KenLM decoder.

        config:
            model_path  – path to <bundle>/final (Wav2Vec2 weights + tokenizer)
            device      – torch.device | str ("cuda"/"mps"/"cpu") – optional
            lm_binary   – override path to .arpa/.bin – optional
        """
        from asr.inference import ASR  # late import to keep module light

        raw_model_path = config.get("model_path") or ""
        model_path = Path(raw_model_path)
        if not model_path.exists():
            logger.error(
                "Wav2Vec2Provider: model directory %s does not exist. "
                "ASR will be disabled.", model_path,
            )
            return

        # Normalize device. The registry passes torch.device("mps"|"cuda"|"cpu").
        device_arg = config.get("device")
        if isinstance(device_arg, torch.device):
            device_str = device_arg.type
        elif isinstance(device_arg, str) and device_arg:
            device_str = device_arg
        else:
            device_str = "cuda" if torch.cuda.is_available() else "cpu"

        # Apple Silicon: MPS lacks half-precision kernels for some Wav2Vec2 ops.
        # The new inference path only enables AMP on CUDA, so MPS falls through
        # to fp32 automatically. Honor the standard PYTORCH_ENABLE_MPS_FALLBACK
        # safety net for any op that still routes to CPU.
        if device_str == "mps":
            os.environ.setdefault("PYTORCH_ENABLE_MPS_FALLBACK", "1")

        lm_override = os.environ.get("ASR_LM_BINARY") or config.get("lm_binary")
        lm_path = _resolve_lm_artifact(model_path, lm_override)

        # Efficiency knobs (env-driven, CPU). ASR_INT8=1 enables int8 dynamic
        # quantization (~1.8x faster CPU inference, quality-neutral). Beam width
        # is overridable for deployments that want to trade a little decode time.
        int8 = os.environ.get("ASR_INT8", "").lower() in ("1", "true", "yes")
        try:
            beam_width = int(os.environ.get("ASR_LM_BEAM_WIDTH") or self.LM_BEAM_WIDTH)
        except ValueError:
            beam_width = self.LM_BEAM_WIDTH

        logger.info(
            "Wav2Vec2Provider: loading MMS-300M from %s on %s (lm=%s, int8=%s, beam=%d)",
            model_path, device_str, lm_path.name if lm_path else "greedy-fallback", int8, beam_width,
        )

        t0 = time.time()
        try:
            self.asr = ASR.load(
                model_path,
                device=device_str,
                lm_binary=lm_path,
                lm_alpha=self.LM_ALPHA,
                lm_beta=self.LM_BETA,
                lm_beam_width=beam_width,
                int8=int8,
            )
        except Exception as exc:
            logger.exception("Wav2Vec2Provider: failed to load model: %s", exc)
            self.asr = None
            return

        self.device = self.asr.device
        self.lm_path = lm_path
        self.model_path = model_path

        decoder = "kenlm-4gram-unpruned" if self.asr.lm_decoder is not None else "greedy-ctc"
        logger.info(
            "Wav2Vec2Provider: ready in %.2fs · decoder=%s · amp=%s",
            time.time() - t0, decoder, self.asr.amp,
        )

    @property
    def model(self):
        """Backwards-compat property used by the service layer to gate readiness."""
        return getattr(self.asr, "model", None) if self.asr else None

    def infer(self, audio: bytes) -> Dict[str, Any]:
        start_time = time.time()
        if self.asr is None or self.asr.model is None:
            return {"transcription": "Error: Model not loaded.", "latency_ms": 0}

        try:
            result = self.asr.transcribe(audio)
        except Exception as exc:
            logger.exception("Wav2Vec2Provider: inference failed: %s", exc)
            return {
                "transcription": f"Internal Engine Error: {exc}",
                "latency_ms": int((time.time() - start_time) * 1000),
            }

        # NST-117 D2: no per-request clear_device_cache() — on CPU empty_cache()
        # is a no-op and the unconditional gc.collect() is a pure latency stall
        # that prevents no leak (inference tensors free via refcounting). Cache
        # clearing is retained on unload/hot-swap (see registry + unload()).
        return {
            "transcription": result.text,
            "confidence": round(float(result.confidence), 4),
            "latency_ms": int((time.time() - start_time) * 1000),
            "duration_s": round(float(result.duration_s), 3),
            "rtf": round(float(result.rtf), 4),
            "chunks": [
                {
                    "text": c.text,
                    "start": round(float(c.start), 3),
                    "end": round(float(c.end), 3),
                    "confidence": round(float(c.confidence), 4),
                }
                for c in result.chunks
            ],
        }

    def unload(self) -> None:
        if self.asr is not None:
            try:
                self.asr.model = None
                self.asr.processor = None
                self.asr.lm_decoder = None
            except Exception:
                pass
        self.asr = None
        self.device = None
        self.lm_path = None
        self.model_path = None
        clear_device_cache()

    # --- Training (kept from the previous provider so the MLOps pipeline still
    #     resolves; it is *not* the recommended retraining path for v1.4.0).
    def train(self, config: Dict[str, Any]) -> None:
        import glob
        import random

        import librosa  # type: ignore
        from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

        from api.ml.storage import ArtifactStorage

        job_id = config.get("job_id", "unknown")
        dataset_path = config.get("dataset_path")
        epochs = config.get("epochs", 3)
        batch_size = config.get("batch_size", 2)
        lr = config.get("learning_rate", 1e-4)
        device = config.get("device", "cpu")
        log_callback = config.get("log_callback")

        def stream_log(msg: str) -> None:
            if log_callback:
                log_callback(job_id, msg)
            logger.info("ASR_TRAIN: %s", msg)

        output_dir = os.path.join(os.getcwd(), "models", "asr", job_id)
        os.makedirs(output_dir, exist_ok=True)

        metadata = {}
        metadata_file = os.path.join(dataset_path, "line_index.tsv")
        if not os.path.exists(metadata_file):
            found = glob.glob(os.path.join(dataset_path, "**", "line_index.tsv"), recursive=True)
            if found:
                metadata_file = found[0]
        if os.path.exists(metadata_file):
            stream_log(f"Metadata index found: {metadata_file}. Parsing ground truth...")
            with open(metadata_file, "r", encoding="utf-8") as f:
                for line in f:
                    parts = line.strip().split("\t")
                    if len(parts) >= 2:
                        metadata[parts[0]] = parts[1]
        else:
            raise ValueError("Missing line_index.tsv for real training.")

        audio_files = []
        for ext in ("*.wav", "*.mp3", "*.flac"):
            audio_files.extend(glob.glob(os.path.join(dataset_path, "**", ext), recursive=True))

        mapped_data = []
        for f in audio_files:
            base_name = os.path.splitext(os.path.basename(f))[0]
            if base_name in metadata:
                mapped_data.append((f, metadata[base_name]))
        if not mapped_data:
            raise ValueError("Dataset mapping failed. Ensure line_index.tsv matches audio filenames.")

        stream_log(f"Dataset mapped: {len(mapped_data)} samples. Starting fine-tune on {device}...")

        base_model_path = ArtifactStorage.resolve_path(
            "asr/model/wav2vec2-mms300m-nepali/final"
        )
        processor = Wav2Vec2Processor.from_pretrained(base_model_path)
        model = Wav2Vec2ForCTC.from_pretrained(base_model_path).to(device)
        model.train()
        if device == "mps":
            os.environ["PYTORCH_ENABLE_MPS_FALLBACK"] = "1"

        optimizer = torch.optim.AdamW(model.parameters(), lr=lr)

        for epoch in range(epochs):
            total_epoch_loss = 0.0
            random.shuffle(mapped_data)

            for i in range(0, len(mapped_data), batch_size):
                batch_samples = mapped_data[i:i + batch_size]
                batch_inputs, batch_labels = [], []
                for f, text in batch_samples:
                    try:
                        speech, _ = librosa.load(f, sr=16000)
                        input_values = processor(
                            speech, sampling_rate=16000, return_tensors="pt"
                        ).input_values
                        labels = processor.tokenizer(text).input_ids
                        batch_inputs.append(input_values.squeeze(0))
                        batch_labels.append(torch.tensor(labels))
                    except Exception as exc:
                        logger.warning("Failed to process %s: %s", f, exc)

                if not batch_inputs:
                    continue

                max_input_len = max(x.shape[0] for x in batch_inputs)
                max_label_len = max(x.shape[0] for x in batch_labels)
                padded_inputs = torch.zeros(len(batch_inputs), max_input_len)
                padded_labels = torch.full(
                    (len(batch_labels), max_label_len), -100, dtype=torch.long
                )
                for j, x in enumerate(batch_inputs):
                    padded_inputs[j, : x.shape[0]] = x
                for j, x in enumerate(batch_labels):
                    padded_labels[j, : x.shape[0]] = x

                outputs = model(padded_inputs.to(device), labels=padded_labels.to(device))
                loss = outputs.loss
                if torch.isnan(loss):
                    stream_log("Warning: NaN loss detected. Skipping step.")
                    continue
                optimizer.zero_grad()
                loss.backward()
                optimizer.step()
                total_epoch_loss += loss.item()
                if (i // batch_size) % 5 == 0:
                    stream_log(
                        f"Epoch {epoch + 1}/{epochs} | Progress: {i}/{len(mapped_data)} "
                        f"| Batch Loss: {loss.item():.4f}"
                    )
                clear_device_cache()

            num_batches = max(1, len(mapped_data) // batch_size)
            avg_loss = total_epoch_loss / num_batches
            stream_log(f"Completed Epoch {epoch + 1}/{epochs} | Avg Loss: {avg_loss:.4f}")

        model.save_pretrained(output_dir)
        processor.save_pretrained(output_dir)
        stream_log(f"Fine-tuning complete. Weights at {output_dir}")
        return {"loss": round(avg_loss, 6)}
