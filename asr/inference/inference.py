"""Production inference for the Nepali ASR model.

Public surface:
    asr = ASR.load("models/final")
    result = asr.transcribe("path/to/audio.wav")
    # result: {"text": "...", "confidence": 0.93, "duration_s": 3.2,
    #          "rtf": 0.04, "chunks": [{"text": "...", "start": 0.0, "end": 3.2,
    #                                    "confidence": 0.93}]}

Handles:
- Arbitrary input sample rates (resampled to 16 kHz)
- Mono / stereo (downmixed to mono)
- Long audio (energy-based VAD splits into <= max_chunk_sec windows)
- Batched forward for chunks
- Greedy CTC decoding; KenLM hook (apply_lm) is wired but no-op until lm_binary present

Notes:
- Confidence = mean of per-frame top-1 softmax probability over non-blank frames
- RTF = wall-clock / audio duration (lower is better)
"""
from __future__ import annotations

import io
import sys
import time
from dataclasses import dataclass
from pathlib import Path
from typing import Iterable, List, Optional, Sequence, Tuple, Union

import numpy as np
import torch
import torch.nn.functional as F

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import normalize_text  # noqa: E402
from segmenter import NepaliWordSegmenter, default_wordlist_path  # noqa: E402

AudioInput = Union[str, Path, bytes, np.ndarray, Tuple[np.ndarray, int]]
TARGET_SR = 16_000
DEFAULT_MAX_CHUNK_SEC = 18.0  # below the 20s training cap, leaves margin
DEFAULT_MIN_CHUNK_SEC = 0.5
DEFAULT_VAD_FRAME_MS = 30
DEFAULT_VAD_ENERGY_DB = -40.0  # frames below this are silence
DEFAULT_MIN_SILENCE_MS = 300


@dataclass
class ChunkResult:
    text: str
    start: float
    end: float
    confidence: float


@dataclass
class TranscribeResult:
    text: str
    confidence: float
    duration_s: float
    rtf: float
    chunks: List[ChunkResult]

    def to_dict(self) -> dict:
        return {
            "text": self.text,
            "confidence": self.confidence,
            "duration_s": self.duration_s,
            "rtf": self.rtf,
            "chunks": [c.__dict__ for c in self.chunks],
        }


def _load_audio_to_mono16k(audio: AudioInput) -> Tuple[np.ndarray, float]:
    """Return (mono float32 array at 16 kHz, duration in seconds)."""
    import librosa
    import soundfile as sf

    if isinstance(audio, tuple):
        wav, sr = audio
        wav = np.asarray(wav, dtype=np.float32)
    elif isinstance(audio, np.ndarray):
        wav, sr = audio.astype(np.float32), TARGET_SR
    elif isinstance(audio, (bytes, bytearray)):
        wav, sr = sf.read(io.BytesIO(bytes(audio)), dtype="float32", always_2d=False)
    else:
        wav, sr = sf.read(str(audio), dtype="float32", always_2d=False)

    if wav.ndim == 2:
        wav = wav.mean(axis=1)
    wav = wav.astype(np.float32, copy=False)

    if sr != TARGET_SR:
        wav = librosa.resample(wav, orig_sr=sr, target_sr=TARGET_SR)

    return wav, len(wav) / TARGET_SR


def _energy_vad_segments(
    wav: np.ndarray,
    sr: int = TARGET_SR,
    frame_ms: int = DEFAULT_VAD_FRAME_MS,
    energy_db: float = DEFAULT_VAD_ENERGY_DB,
    min_silence_ms: int = DEFAULT_MIN_SILENCE_MS,
    max_chunk_sec: float = DEFAULT_MAX_CHUNK_SEC,
    min_chunk_sec: float = DEFAULT_MIN_CHUNK_SEC,
) -> List[Tuple[int, int]]:
    """Cheap energy-based VAD that returns voiced (start, end) sample ranges.

    Splits long voiced runs at the longest silence below max_chunk_sec. If a
    voiced run is still too long after that, hard-cuts at max_chunk_sec.
    """
    if len(wav) <= int(max_chunk_sec * sr):
        return [(0, len(wav))]

    frame = max(1, int(sr * frame_ms / 1000))
    n_frames = len(wav) // frame
    if n_frames == 0:
        return [(0, len(wav))]

    trimmed = wav[: n_frames * frame].reshape(n_frames, frame)
    rms = np.sqrt(np.mean(trimmed.astype(np.float64) ** 2, axis=1) + 1e-12)
    db = 20.0 * np.log10(rms + 1e-12)
    voiced = db >= energy_db

    min_sil_frames = max(1, min_silence_ms // frame_ms)
    segments: List[List[int]] = []
    in_seg = False
    seg_start = 0
    silence_run = 0
    for i, v in enumerate(voiced):
        if v:
            if not in_seg:
                seg_start = i
                in_seg = True
            silence_run = 0
        else:
            if in_seg:
                silence_run += 1
                if silence_run >= min_sil_frames:
                    segments.append([seg_start, i - silence_run + 1])
                    in_seg = False
                    silence_run = 0
    if in_seg:
        segments.append([seg_start, n_frames])

    if not segments:
        return [(0, len(wav))]

    out: List[Tuple[int, int]] = []
    max_chunk_frames = int(max_chunk_sec * sr / frame)
    min_chunk_frames = max(1, int(min_chunk_sec * sr / frame))

    for s_f, e_f in segments:
        cur = s_f
        while e_f - cur > max_chunk_frames:
            cur_end = cur + max_chunk_frames
            out.append((cur * frame, cur_end * frame))
            cur = cur_end
        if e_f - cur >= min_chunk_frames:
            out.append((cur * frame, e_f * frame))
        elif out:
            ps, pe = out[-1]
            out[-1] = (ps, e_f * frame)

    if not out:
        out = [(0, len(wav))]
    return out


def _group_chunks_for_batching(
    wav: np.ndarray, segments: Sequence[Tuple[int, int]], batch_max_sec: float
) -> List[List[int]]:
    """Group segment indices into batches whose padded length stays bounded."""
    if not segments:
        return []
    order = sorted(range(len(segments)), key=lambda i: segments[i][1] - segments[i][0])
    batches: List[List[int]] = []
    cur: List[int] = []
    cur_max = 0
    budget = batch_max_sec * TARGET_SR
    for i in order:
        s, e = segments[i]
        L = e - s
        new_max = max(cur_max, L)
        if cur and (len(cur) + 1) * new_max > budget:
            batches.append(cur)
            cur = [i]
            cur_max = L
        else:
            cur.append(i)
            cur_max = new_max
    if cur:
        batches.append(cur)
    return batches


class ASR:
    def __init__(
        self,
        model,
        processor,
        device: str,
        lm_decoder=None,
        lm_alpha: float = 0.5,
        lm_beta: float = 0.5,
        lm_beam_width: int = 100,
        amp: bool = False,
        segmenter: Optional[NepaliWordSegmenter] = None,
    ):
        self.model = model
        self.processor = processor
        self.device = device
        self.lm_decoder = lm_decoder
        self.lm_alpha = lm_alpha
        self.lm_beta = lm_beta
        self.lm_beam_width = lm_beam_width
        self.amp = amp
        self.segmenter = segmenter

    @classmethod
    def load(
        cls,
        model_dir: Union[str, Path],
        device: Optional[str] = None,
        lm_binary: Optional[Union[str, Path]] = None,
        lm_alpha: float = 0.5,
        lm_beta: float = 0.5,
        lm_beam_width: int = 100,
        amp: Optional[bool] = None,
        wordlist: Optional[Union[str, Path]] = None,
        int8: bool = False,
    ) -> "ASR":
        from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

        model_dir = Path(model_dir)
        if device is None:
            device = "cuda" if torch.cuda.is_available() else "cpu"
        if amp is None:
            amp = device == "cuda"

        processor = Wav2Vec2Processor.from_pretrained(str(model_dir))
        model = Wav2Vec2ForCTC.from_pretrained(str(model_dir))
        # fp16-stored weights (NST-118 quantization) must run as fp32 off-CUDA —
        # CPU/MPS lack half-precision kernels for most ops. from_pretrained
        # already loads fp32 by default; this makes the upcast explicit so a
        # half checkpoint can never reach a CPU op. On CUDA we leave dtype as
        # loaded (AMP handles half there).
        if device != "cuda":
            model = model.float()
        model.to(device).eval()

        # Optional int8 dynamic quantization of the transformer Linear layers —
        # ~1.8x faster CPU inference, quality-neutral (measured ΔWER 0.000pp,
        # byte-identical transcripts). CPU-only: skipped on CUDA (use AMP there),
        # and on MPS (no quantized kernels). Needs an fbgemm/qnnpack engine.
        if int8 and device == "cpu":
            engines = torch.backends.quantized.supported_engines
            if "fbgemm" in engines:
                torch.backends.quantized.engine = "fbgemm"
            elif "qnnpack" in engines:
                torch.backends.quantized.engine = "qnnpack"
            # in place: a copy would hold the ~1.2 GB fp32 weights twice.
            torch.quantization.quantize_dynamic(
                model, {torch.nn.Linear}, dtype=torch.qint8, inplace=True
            )

        lm_decoder = None
        if lm_binary is not None and Path(lm_binary).exists():
            lm_decoder = _build_lm_decoder(processor, Path(lm_binary), lm_alpha, lm_beta)

        # Optional dictionary segmenter — splits LM concatenations like
        # "विविधतापूनअर" → "विविधता पूनअर". Defaults to the bundled wordlist.
        wl_path = Path(wordlist) if wordlist is not None else default_wordlist_path()
        segmenter = NepaliWordSegmenter(wl_path) if wl_path.exists() else None

        inst = cls(
            model=model,
            processor=processor,
            device=device,
            lm_decoder=lm_decoder,
            lm_alpha=lm_alpha,
            lm_beta=lm_beta,
            lm_beam_width=lm_beam_width,
            segmenter=segmenter if segmenter and segmenter.ready else None,
        )
        inst.amp = amp
        return inst

    @torch.inference_mode()
    def _forward_batch(self, segs: List[np.ndarray]) -> List[np.ndarray]:
        """Run a single padded batch and return per-segment trimmed logits (numpy)."""
        proc = self.processor(
            segs,
            sampling_rate=TARGET_SR,
            return_tensors="pt",
            padding=True,
            return_attention_mask=True,
        )
        input_values = proc.input_values.to(self.device)
        attention_mask = proc.attention_mask.to(self.device)
        if self.amp and self.device == "cuda":
            with torch.autocast(device_type="cuda", dtype=torch.float16):
                out = self.model(input_values, attention_mask=attention_mask).logits
        else:
            out = self.model(input_values, attention_mask=attention_mask).logits
        out = out.float().cpu().numpy()

        # Trim padding from each row's logits using the model's stride
        input_lens = proc.attention_mask.sum(dim=1).cpu().numpy()
        feat_lens = self.model._get_feat_extract_output_lengths(
            torch.tensor(input_lens, dtype=torch.long)
        ).numpy()
        return [out[i, : feat_lens[i], :] for i in range(out.shape[0])]

    def _decode(self, logits: np.ndarray) -> Tuple[str, float]:
        if self.lm_decoder is not None:
            text = self.lm_decoder.decode(logits, beam_width=self.lm_beam_width)
            text = normalize_text(text)
        else:
            pred_ids = np.argmax(logits, axis=-1)
            text = self.processor.batch_decode(pred_ids[None, :])[0]
            text = normalize_text(text)

        if self.segmenter is not None and text:
            text = self.segmenter.segment_text(text)

        # Confidence over non-blank frames; blank id is the pad/CTC blank in Wav2Vec2
        blank_id = self.processor.tokenizer.pad_token_id
        ids = np.argmax(logits, axis=-1)
        non_blank = ids != blank_id
        if non_blank.any():
            probs = _softmax_top1(logits[non_blank])
            conf = float(probs.mean())
        else:
            conf = 0.0
        return text, conf

    def transcribe(
        self,
        audio: AudioInput,
        max_chunk_sec: float = DEFAULT_MAX_CHUNK_SEC,
        batch_max_sec: float = 60.0,
    ) -> TranscribeResult:
        t0 = time.time()
        wav, duration = _load_audio_to_mono16k(audio)

        segments = _energy_vad_segments(wav, max_chunk_sec=max_chunk_sec)
        seg_arrays = [wav[s:e] for s, e in segments]
        batches = _group_chunks_for_batching(wav, segments, batch_max_sec)

        chunk_logits: List[Optional[np.ndarray]] = [None] * len(segments)
        for batch in batches:
            outs = self._forward_batch([seg_arrays[i] for i in batch])
            for idx, lg in zip(batch, outs):
                chunk_logits[idx] = lg

        chunks: List[ChunkResult] = []
        for (s, e), lg in zip(segments, chunk_logits):
            text, conf = self._decode(lg)
            chunks.append(
                ChunkResult(text=text, start=s / TARGET_SR, end=e / TARGET_SR, confidence=conf)
            )

        full_text = " ".join(c.text for c in chunks if c.text).strip()
        full_text = normalize_text(full_text)
        if chunks:
            weights = np.array([c.end - c.start for c in chunks], dtype=np.float64)
            confs = np.array([c.confidence for c in chunks], dtype=np.float64)
            mean_conf = float((confs * weights).sum() / max(weights.sum(), 1e-9))
        else:
            mean_conf = 0.0

        elapsed = time.time() - t0
        return TranscribeResult(
            text=full_text,
            confidence=mean_conf,
            duration_s=duration,
            rtf=elapsed / max(duration, 1e-9),
            chunks=chunks,
        )

    def transcribe_batch(
        self,
        audios: Iterable[AudioInput],
        max_chunk_sec: float = DEFAULT_MAX_CHUNK_SEC,
        batch_max_sec: float = 60.0,
    ) -> List[TranscribeResult]:
        return [self.transcribe(a, max_chunk_sec, batch_max_sec) for a in audios]


def _softmax_top1(logits: np.ndarray) -> np.ndarray:
    m = logits.max(axis=-1, keepdims=True)
    e = np.exp(logits - m)
    s = e.sum(axis=-1, keepdims=True)
    p = e / s
    return p.max(axis=-1)


def _build_lm_decoder(processor, lm_path: Path, alpha: float, beta: float):
    try:
        from pyctcdecode import build_ctcdecoder
    except ImportError:
        return None
    vocab_dict = processor.tokenizer.get_vocab()
    sorted_vocab = [tok for tok, _ in sorted(vocab_dict.items(), key=lambda kv: kv[1])]
    labels = []
    for tok in sorted_vocab:
        if tok == processor.tokenizer.pad_token:
            labels.append("")
        elif tok == processor.tokenizer.word_delimiter_token:
            labels.append(" ")
        else:
            labels.append(tok)
    # Supply the unigram set to pyctcdecode. It can only auto-extract unigrams
    # from a .arpa, never a .bin — and without them .bin decoding is measurably
    # worse (NST-118: +0.33 pp WER on a 300-utt sample, past the NST-116 gate's
    # 0.3 pp tolerance). So for a .bin we read the unigrams from the sibling
    # .arpa when present (same corpus) — giving .bin's fast startup AND .arpa's
    # decode quality. We also pre-extract for .arpa itself because pyctcdecode's
    # default open() is cp1252 on Windows and corrupts Devanagari.
    kwargs = {"kenlm_model_path": str(lm_path), "alpha": alpha, "beta": beta}
    unigram_src = None
    if lm_path.suffix == ".arpa":
        unigram_src = lm_path
    elif lm_path.suffix == ".bin":
        sibling = lm_path.with_suffix(".arpa")
        if sibling.exists():
            unigram_src = sibling
    if unigram_src is not None:
        kwargs["unigrams"] = _load_unigrams_utf8(unigram_src)
    return build_ctcdecoder(labels, **kwargs)


def _load_unigrams_utf8(arpa_path: Path) -> list:
    """Read the 1-grams section of a KenLM ARPA file as utf-8."""
    unigrams: list = []
    in_unigrams = False
    with open(arpa_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line == "\\1-grams:":
                in_unigrams = True
                continue
            if in_unigrams:
                if not line or line.startswith("\\"):
                    break
                parts = line.split("\t")
                if len(parts) >= 2:
                    unigrams.append(parts[1])
    return unigrams


if __name__ == "__main__":
    import argparse
    import json

    parser = argparse.ArgumentParser(description="Transcribe an audio file with the Nepali ASR model.")
    parser.add_argument("audio", help="Path to audio (any format soundfile supports)")
    parser.add_argument("--model-dir", default="models/final")
    parser.add_argument("--lm-binary", default=None)
    parser.add_argument("--device", default=None)
    parser.add_argument("--max-chunk-sec", type=float, default=DEFAULT_MAX_CHUNK_SEC)
    args = parser.parse_args()

    asr = ASR.load(
        Path(args.model_dir),
        device=args.device,
        lm_binary=Path(args.lm_binary) if args.lm_binary else None,
    )
    result = asr.transcribe(args.audio, max_chunk_sec=args.max_chunk_sec)
    print(json.dumps(result.to_dict(), ensure_ascii=False, indent=2))
