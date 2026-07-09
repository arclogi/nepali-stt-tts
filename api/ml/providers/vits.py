"""Multi-speaker Nepali TTS provider — VITS (6 trained speakers, 4 exposed voices).

The checkpoint is loaded the same way the standalone `tts_infer.py` bundle does:
`VitsConfig` -> `Vits.init_from_config` -> `load_state_dict`, then Coqui's
`synthesis()` is driven directly with a speaker id. Coqui's high-level
`Synthesizer` is intentionally not used — the bundled `speakers.json` is a
custom per-speaker stats manifest, not Coqui's speaker-id file format.

Speaker ids map to trained speaker-embedding rows in `model.pth` and must not
be renamed. The model was trained on 6 speakers; the production UI exposes 4
approved voices (Sita, Gita — female; Bibek, Prakash — male) via
`speaker_names.json`.
"""
import io
import os
import re
import json
import time
import hashlib
import logging
import threading
from pathlib import Path
from typing import Any, Dict, List, Optional

import numpy as np
import soundfile as sf
import torch

from api.ml.base import TTSProvider, clear_device_cache

logger = logging.getLogger(__name__)

# Per-voice inference tuning, keyed by the model's internal speaker id.
# Keys: length_scale, noise_scale, noise_scale_dp, sentence_pause (optional).
# Omit a voice to use _DEFAULT_TUNING. Tune one voice here without touching others.
_VOICE_TUNING = {
    "f_mfd_female": {"length_scale": 1.01, "noise_scale": 0.65, "noise_scale_dp": 0.667, "no_split": True, "enhance": True},  # Sita
    "f_nepf_0546":  {"length_scale": 1.01, "noise_scale": 0.65, "noise_scale_dp": 0.667, "no_split": True, "enhance": True},  # Gita
    "m_chitwan":    {"length_scale": 1.0, "noise_scale": 0.667, "noise_scale_dp": 0.8},  # Bibek
    "m_cv_a":       {"length_scale": 1.0, "noise_scale": 0.667, "noise_scale_dp": 0.8},  # Prakash
}
_DEFAULT_TUNING = {"length_scale": 1.0, "noise_scale": 0.667, "noise_scale_dp": 0.8}

DEFAULT_SENTENCE_PAUSE = 0.35   # silence inserted between sentences at । ॥ ! ?
DEFAULT_VOICE = "Sita"          # approved default female voice

# English acronyms → Nepali, so the character-level model can pronounce them.
_ACRONYM_MAP = {
    r'\bAPI\b': 'एपिआई', r'\bSMS\b': 'एसएमएस', r'\bAI\b': 'एआई',
    r'\bASR\b': 'एएसआर', r'\bTTS\b': 'टीटीएस', r'\bLab\b': 'ल्याब',
    r'\bApp\b': 'एप', r'\bWeb\b': 'वेब',
}

# Digits are spelled out — the model's character set omits ४ and ७.
_DIGIT_MAP = {
    '०': 'शून्य', '१': 'एक', '२': 'दुई', '३': 'तीन', '४': 'चार',
    '५': 'पाँच', '६': 'छ', '७': 'सात', '८': 'आठ', '९': 'नौ',
    '0': 'शून्य', '1': 'एक', '2': 'दुई', '3': 'तीन', '4': 'चार',
    '5': 'पाँच', '6': 'छ', '7': 'सात', '8': 'आठ', '9': 'नौ',
}

_NUKTA_MAP = {'ड़': 'ड', 'ढ़': 'ढ', 'फ़': 'फ', 'ज़': 'ज', 'ख़': 'ख', 'ग़': 'ग'}

_SENTENCE_SPLIT_RE = re.compile(r"([।॥!?\.])")

# Latin → Devanagari phonetic transliteration (for names typed in English).
# Digraphs must be checked before single chars; dict order is preserved in 3.7+.
_LAT_CONS: Dict[str, str] = {
    'sh': 'श', 'ch': 'च', 'kh': 'ख', 'gh': 'ग', 'jh': 'झ',
    'th': 'थ', 'dh': 'ध', 'ph': 'फ', 'bh': 'भ', 'ng': 'ङ',
    'k': 'क', 'g': 'ग', 'c': 'क', 'j': 'ज', 't': 'त', 'd': 'द',
    'n': 'न', 'p': 'प', 'b': 'ब', 'm': 'म', 'y': 'य', 'r': 'र',
    'l': 'ल', 'v': 'व', 'w': 'व', 's': 'स', 'h': 'ह', 'f': 'फ',
    'z': 'ज', 'q': 'क', 'x': 'क्स',
}
_LAT_VOW_INDEP: Dict[str, str] = {
    'aa': 'आ', 'ee': 'ई', 'oo': 'ऊ',
    'a': 'अ', 'i': 'इ', 'u': 'उ', 'e': 'ए', 'o': 'ओ',
}
_LAT_VOW_MATRA: Dict[str, str] = {
    'aa': 'ा', 'ee': 'ी', 'oo': 'ू',
    'i': 'ि', 'u': 'ु', 'e': 'े', 'o': 'ो',
    # 'a' after a consonant is the inherent vowel — no matra written
}
_VIRAMA = '्'


def _transliterate_latin_word(word: str) -> str:
    """Convert an ASCII word to its Devanagari phonetic equivalent.

    Handles consonant clusters (virama insertion), vowel matras vs. independent
    forms, and common digraphs (sh, ch, th, dh, ph, bh …).
    Examples: kritish → क्रितिश, bibek → बिबेक, prakash → प्रकश.
    """
    s = word.lower()
    out: List[str] = []
    prev_cons = False
    i = 0
    while i < len(s):
        # Long-vowel digraphs (aa / ee / oo)
        two = s[i:i+2]
        if two in ('aa', 'ee', 'oo'):
            if prev_cons:
                out.append(_LAT_VOW_MATRA[two])
            else:
                out.append(_LAT_VOW_INDEP[two])
            prev_cons = False
            i += 2
            continue
        # Consonant digraphs
        if two in _LAT_CONS:
            if prev_cons:
                out.append(_VIRAMA)
            out.append(_LAT_CONS[two])
            prev_cons = True
            i += 2
            continue
        ch = s[i]
        if ch in ('a', 'i', 'u', 'e', 'o'):
            if prev_cons:
                if ch != 'a':          # inherent 'a' needs no matra
                    out.append(_LAT_VOW_MATRA[ch])
            else:
                out.append(_LAT_VOW_INDEP[ch])
            prev_cons = False
        elif ch in _LAT_CONS:
            if prev_cons:
                out.append(_VIRAMA)
            out.append(_LAT_CONS[ch])
            prev_cons = True
        # else: skip punctuation / unknown chars
        i += 1
    return ''.join(out)


def _stable_seed(text: str, speaker_id: str) -> int:
    """Derive a stable 31-bit seed from the request inputs.

    VITS sampling is stochastic (latent z + stochastic duration predictor), so
    without a fixed seed identical `(text, voice)` requests render different
    audio. We hash the *normalized* text + resolved speaker id with SHA-256
    (Python's built-in ``hash`` is salted per-process, so it can't be used for
    cross-process reproducibility). The 31-bit mask keeps the value inside
    torch's accepted seed range.
    """
    digest = hashlib.sha256(f"{speaker_id}\x00{text}".encode("utf-8")).digest()
    return int.from_bytes(digest[:8], "big") & 0x7FFFFFFF


def _seed_rng(seed: int) -> None:
    """Seed CPU (and CUDA, if present) torch RNGs for reproducible synthesis."""
    torch.manual_seed(seed)
    if torch.cuda.is_available():
        torch.cuda.manual_seed_all(seed)


def _pedalboard_enhance(wav: np.ndarray, sr: int) -> np.ndarray:
    """Apply a studio vocal chain via Spotify pedalboard to reduce the AI quality.

    Chain: HPF → mud cut → nasal cut → presence boost → air shelf
           → de-esser → compression → subtle reverb → limiter

    All values are tuned for a female Nepali voice synthesised at 22050 Hz.
    The wet reverb level (0.04) is intentionally low — barely audible on its own
    but removes the "perfectly dry booth" quality that betrays synthesis.
    """
    try:
        from pedalboard import (
            Pedalboard, HighpassFilter, PeakFilter, HighShelfFilter,
            Compressor, Gain, LowShelfFilter, Limiter,
        )
    except ImportError:
        return wav  # graceful fallback — no pedalboard, return unchanged

    board = Pedalboard([
        HighpassFilter(cutoff_frequency_hz=80.0),
        LowShelfFilter(cutoff_frequency_hz=200.0, gain_db=-1.5),   # remove boom
        PeakFilter(cutoff_frequency_hz=320.0,  gain_db=-2.5, q=1.4),  # mud / box
        PeakFilter(cutoff_frequency_hz=900.0,  gain_db=-1.5, q=2.0),  # nasal hollow
        PeakFilter(cutoff_frequency_hz=3500.0, gain_db=+2.5, q=1.2),  # presence / intelligibility
        PeakFilter(cutoff_frequency_hz=6500.0, gain_db=-2.0, q=2.5),  # female de-ess (harsh sibilants)
        HighShelfFilter(cutoff_frequency_hz=10000.0, gain_db=+2.5),   # air / breath
        Compressor(threshold_db=-18.0, ratio=2.5, attack_ms=15.0, release_ms=80.0),
        Gain(gain_db=1.5),
        Limiter(threshold_db=-1.0, release_ms=100.0),
    ])
    # pedalboard expects shape (channels, samples) as float32
    audio_2d = wav.reshape(1, -1).astype(np.float32)
    processed = board(audio_2d, sr)
    return processed.reshape(-1)


def _apply_sentence_fades(wav: np.ndarray, fade_samples: int) -> np.ndarray:
    """Fade-in at start and fade-out at end of a sentence chunk.

    Hard-cutting stitched chunks produces audible seams because the VITS
    model generates a brief leading/trailing silence whose amplitude envelope
    doesn't match the adjacent chunk. Applying a short linear fade to each
    chunk before stitching smooths those transitions.
    """
    if len(wav) < 2 * fade_samples + 1:
        return wav
    out = wav.copy()
    ramp = np.linspace(0.0, 1.0, fade_samples, dtype=np.float32)
    out[:fade_samples] *= ramp
    out[-fade_samples:] *= ramp[::-1]
    return out


def _crossfade_stitch(chunks: List[np.ndarray], cf_samples: int) -> np.ndarray:
    """Stitch sentence chunks using a linear crossfade overlap.

    Instead of hard-cutting with silence between sentences, the end of chunk[i]
    fades out while the start of chunk[i+1] fades in and both are mixed over
    cf_samples. This preserves per-sentence prosody (each chunk synthesised as
    a complete utterance) while removing the audible amplitude reset at joints.
    The overlap region is the model's natural trailing/leading silence, so the
    perceived pause at each boundary stays at roughly half the model's own pause
    rather than doubling up with added silence.
    """
    if not chunks:
        return np.zeros(1, dtype=np.float32)
    if len(chunks) == 1:
        return chunks[0]

    fade_out = np.linspace(1.0, 0.0, cf_samples, dtype=np.float32)
    fade_in  = np.linspace(0.0, 1.0, cf_samples, dtype=np.float32)

    result = chunks[0].copy()
    for nxt in chunks[1:]:
        if len(result) < cf_samples or len(nxt) < cf_samples:
            result = np.concatenate([result, nxt])
            continue
        overlap = result[-cf_samples:] * fade_out + nxt[:cf_samples] * fade_in
        result = np.concatenate([result[:-cf_samples], overlap, nxt[cf_samples:]])
    return result.astype(np.float32)


def _split_sentences(text: str) -> List[str]:
    """Split Nepali text on danda/double-danda and ! ? . — terminator kept."""
    parts = _SENTENCE_SPLIT_RE.split(text)
    sents, buf = [], ""
    for p in parts:
        buf += p
        if p in "।॥!?.":
            if buf.strip():
                sents.append(buf.strip())
            buf = ""
    if buf.strip():
        sents.append(buf.strip())
    return sents or [text]


class VITSProvider(TTSProvider):
    """TTSProvider backed by the multi-speaker Nepali VITS checkpoint."""

    def __init__(self):
        super().__init__()
        self.model = None
        self.synthesizer = None   # mirrors `model`; consumed by the readiness gate
        self.config = None
        self.device = "cpu"
        self.sample_rate = 22050
        self.spk = None
        self._alias: Dict[str, str] = {}
        self._voices_meta: List[Dict[str, Any]] = []
        self._allowed_chars = ""
        # Serializes the set-then-infer of shared model scale attributes so two
        # concurrent synthesis calls in one process can't clobber each other's
        # length/noise scales (audit M).
        self._infer_lock = threading.Lock()

    # --- TTSProvider interface -------------------------------------------------

    def load(self, config: Dict[str, Any]) -> None:
        """Load the VITS checkpoint, speaker map, and voice manifest.

        config:
            model_path  – path to model.pth
            config_path – path to config.json (speakers.json / speaker_names.json
                           / nepali_characters.json are resolved next to it)
            device      – torch.device | str — optional
        """
        from TTS.tts.configs.vits_config import VitsConfig
        from TTS.tts.models.vits import Vits
        from TTS.tts.utils.speakers import SpeakerManager
        from TTS.utils.audio import AudioProcessor

        model_path = config.get("model_path") or ""
        config_path = config.get("config_path") or ""
        if not os.path.isfile(model_path):
            raise FileNotFoundError(f"VITSProvider: model file {model_path} does not exist.")
        if not os.path.isfile(config_path):
            raise FileNotFoundError(f"VITSProvider: config file {config_path} does not exist.")

        device_arg = config.get("device")
        if isinstance(device_arg, torch.device):
            device_str = device_arg.type
        elif isinstance(device_arg, str) and device_arg:
            device_str = device_arg
        else:
            device_str = "cuda" if torch.cuda.is_available() else "cpu"
        # VITS synthesis runs fp32; route MPS to CPU (incomplete half kernels).
        self.device = "cuda" if (device_str == "cuda" and torch.cuda.is_available()) else "cpu"

        model_dir = Path(config_path).parent
        speakers_path = model_dir / "speakers.json"
        names_path = model_dir / "speaker_names.json"
        chars_path = model_dir / "nepali_characters.json"

        logger.info("VITSProvider: loading multi-speaker VITS from %s on %s", model_path, self.device)
        t0 = time.time()

        self.config = VitsConfig()
        self.config.load_json(str(config_path))
        self.sample_rate = self.config.audio.sample_rate

        # speakers.json key order defines the trained speaker-embedding indices.
        with open(speakers_path, "r", encoding="utf-8") as f:
            speakers_dict = json.load(f)
        self.spk = SpeakerManager()
        self.spk.name_to_id = {k: i for i, k in enumerate(speakers_dict.keys())}
        self.config.model_args.num_speakers = len(self.spk.name_to_id)

        # Friendly-name aliases — "Sita", "सीता", and "f_mfd_female" all resolve.
        self._alias = {sid: sid for sid in self.spk.name_to_id}
        self._voices_meta = []
        if names_path.exists():
            with open(names_path, "r", encoding="utf-8") as f:
                voices = json.load(f).get("voices", [])
            for v in voices:
                sid = v.get("speaker_id")
                if sid not in self.spk.name_to_id:
                    continue
                self._voices_meta.append(v)
                for key in (v.get("name_en"), v.get("name_ne")):
                    if key:
                        self._alias[key.lower()] = sid

        # Allowed input characters — anything else is dropped before synthesis.
        if chars_path.exists():
            with open(chars_path, "r", encoding="utf-8") as f:
                chars = json.load(f)
            self._allowed_chars = chars.get("characters", "") + chars.get("punctuations", "") + " "
        else:
            self._allowed_chars = (
                self.config.characters.characters + self.config.characters.punctuations + " "
            )

        try:
            AudioProcessor.init_from_config(self.config)
            self.model = Vits.init_from_config(self.config)
            self.model.speaker_manager = self.spk
            state = torch.load(str(model_path), map_location=self.device, weights_only=False)
            self.model.load_state_dict(state.get("model", state), strict=False)
            self.model.eval().to(self.device)
        except Exception as exc:
            logger.exception("VITSProvider: failed to load model: %s", exc)
            self.model = None
            self.synthesizer = None
            raise

        self.synthesizer = self.model
        logger.info(
            "VITSProvider: ready in %.2fs · %d speakers · %d voices · %s · %d Hz",
            time.time() - t0, len(self.spk.name_to_id), len(self._voices_meta),
            self.device, self.sample_rate,
        )

    def voices(self) -> List[Dict[str, Any]]:
        """Selectable voices for the web-UI picker."""
        if self._voices_meta:
            return self._voices_meta
        return [{"speaker_id": s, "name_en": s} for s in (self.spk.name_to_id or {})]

    def normalize_nepali_text(self, text: str) -> str:
        """Expand acronyms/digits and strip characters the model never saw."""
        for pattern, repl in _ACRONYM_MAP.items():
            text = re.sub(pattern, repl, text, flags=re.IGNORECASE)

        # Ensure each line ends with a terminator so the model closes cleanly.
        lines = []
        for line in text.splitlines():
            line = line.strip()
            if not line:
                continue
            if line[-1] not in "।॥,.?!":
                line += " ।"
            lines.append(line)
        text = " ".join(lines)

        for d, w in _DIGIT_MAP.items():
            text = text.replace(d, f" {w} ")
        for k, v in _NUKTA_MAP.items():
            text = text.replace(k, v)
        text = text.replace("़", "")  # stray combining nukta

        # Transliterate any remaining ASCII words (e.g. names typed in English)
        # after acronym expansion so recognised terms like API are already gone.
        text = re.sub(r'[A-Za-z]+', lambda m: _transliterate_latin_word(m.group(0)), text)

        sanitized = "".join(c for c in text if c in self._allowed_chars)
        return re.sub(r"\s+", " ", sanitized).strip()

    def _resolve_speaker(self, voice: Optional[str]) -> tuple[int, str]:
        """Map a friendly voice name / Nepali name / raw id to (embedding index, speaker id)."""
        name = (voice or DEFAULT_VOICE).strip()
        sid = self._alias.get(name) or self._alias.get(name.lower())
        if sid is None:
            logger.warning("VITSProvider: unknown voice '%s' — falling back to %s", voice, DEFAULT_VOICE)
            sid = self._alias.get(DEFAULT_VOICE.lower())
        return self.spk.name_to_id[sid], sid

    def _synth_chunk(self, text: str, sid: int, length_scale: float,
                     noise_scale: float, noise_scale_dp: float) -> np.ndarray:
        from TTS.tts.utils.synthesis import synthesis

        # length_scale / inference_noise_scale* are attributes on the shared
        # model instance. Hold the lock across the set AND the inference so a
        # concurrent call can't overwrite the scales mid-synthesis (audit M).
        with self._infer_lock:
            if hasattr(self.model, "length_scale"):
                self.model.length_scale = length_scale
            if hasattr(self.model, "inference_noise_scale"):
                self.model.inference_noise_scale = noise_scale
            if hasattr(self.model, "inference_noise_scale_dp"):
                self.model.inference_noise_scale_dp = noise_scale_dp

            with torch.no_grad():
                out = synthesis(
                    model=self.model, text=text, CONFIG=self.config,
                    use_cuda=(self.device == "cuda"), speaker_id=sid,
                    style_wav=None, style_text=None, use_griffin_lim=False,
                    do_trim_silence=False, d_vector=None, language_id=None,
                )
        wav = np.asarray(out["wav"], dtype=np.float32)
        return wav.squeeze() if wav.ndim > 1 else wav

    def infer(self, text: str, **kwargs) -> Dict[str, Any]:
        start = time.time()
        if self.model is None:
            return {"audio_content": None, "latency_ms": 0, "sample_rate": 0,
                    "error": "TTS model not loaded."}

        voice = kwargs.get("voice") or DEFAULT_VOICE
        try:
            tempo = float(kwargs.get("tempo") or 1.0)
            pitch = float(kwargs.get("pitch") or 0.0)
        except (TypeError, ValueError):
            tempo, pitch = 1.0, 0.0

        clean = self.normalize_nepali_text(text or "")
        if not clean:
            return {"audio_content": None, "latency_ms": 0, "sample_rate": 0,
                    "error": "Text contains no synthesizable Nepali characters."}

        try:
            sid, speaker_id = self._resolve_speaker(voice)

            # Per-voice tuning; tempo > 1 speeds speech up (lower length_scale).
            tuning = _VOICE_TUNING.get(speaker_id, _DEFAULT_TUNING)
            scales = dict(
                length_scale=tuning["length_scale"] / max(tempo, 0.25),
                noise_scale=tuning["noise_scale"],
                noise_scale_dp=tuning["noise_scale_dp"],
            )

            # Deterministic output: derive a stable seed from the normalized
            # text + speaker so identical requests reproduce byte-identical
            # audio (README contract). Re-seeding per chunk with base+i keeps
            # each sentence reproducible regardless of how many precede it.
            base_seed = _stable_seed(clean, speaker_id)

            _seed_rng(base_seed)
            if tuning.get("no_split"):
                wav = self._synth_chunk(clean, sid, **scales)
            else:
                sents = _split_sentences(clean)
                fade_samples = int(tuning.get("fade_ms", 0) * self.sample_rate / 1000)
                chunks: List[np.ndarray] = []
                for i, s in enumerate(sents):
                    _seed_rng(base_seed + i)
                    chunk = self._synth_chunk(s, sid, **scales)
                    if fade_samples:
                        chunk = _apply_sentence_fades(chunk, fade_samples)
                    chunks.append(chunk)
                cf_ms = tuning.get("crossfade_ms", 0)
                if cf_ms > 0:
                    # Crossfade stitching: overlap adjacent sentence chunks by
                    # cf_ms milliseconds so boundaries blend rather than hard-cut.
                    # No added silence gap — the model's own trailing/leading
                    # silence provides the natural pause at each sentence boundary.
                    cf_samples = int(cf_ms * self.sample_rate / 1000)
                    wav = _crossfade_stitch(chunks, cf_samples)
                else:
                    pause_sec = tuning.get("sentence_pause", DEFAULT_SENTENCE_PAUSE)
                    gap = np.zeros(int(pause_sec * self.sample_rate), dtype=np.float32)
                    parts: List[np.ndarray] = []
                    for i, chunk in enumerate(chunks):
                        parts.append(chunk)
                        if i < len(chunks) - 1:
                            parts.append(gap)
                    wav = np.concatenate(parts).astype(np.float32) if parts else np.zeros(1, np.float32)

            if tuning.get("enhance"):
                wav = _pedalboard_enhance(wav, self.sample_rate)

            if abs(pitch) > 0.01:
                import librosa
                wav = librosa.effects.pitch_shift(
                    y=np.ascontiguousarray(wav, dtype=np.float32),
                    sr=self.sample_rate, n_steps=pitch, res_type="soxr_vhq",
                )

            # Clip-safety only — never boost; keep the model's natural level
            # (an artificial loudness boost made the voice sound harsher).
            peak = float(np.max(np.abs(wav))) if wav.size else 0.0
            if peak > 0.99:
                wav = wav * (0.99 / peak)

            buf = io.BytesIO()
            sf.write(buf, wav, self.sample_rate, format="WAV", subtype="PCM_16")
            buf.seek(0)
            # NST-117 D2: no per-request clear_device_cache() — see vits.unload()
            # and the registry hot-swap paths, which still clear on lifecycle
            # events. On CPU/MPS the per-request call only added a gc.collect()
            # stall without preventing any leak.

            return {
                "audio_content": buf.read(),
                "latency_ms": int((time.time() - start) * 1000),
                "sample_rate": self.sample_rate,
                "error": None,
            }
        except Exception as exc:
            logger.exception("VITSProvider: synthesis failed: %s", exc)
            return {"audio_content": None, "latency_ms": int((time.time() - start) * 1000),
                    "sample_rate": 0, "error": str(exc)}

    def train(self, config: Dict[str, Any]) -> None:
        raise NotImplementedError(
            "TTS fine-tuning is not implemented. The multi-speaker Nepali VITS "
            "voice model ships pre-trained; retraining runs offline."
        )

    def unload(self) -> None:
        self.model = None
        self.synthesizer = None
        self.spk = None
        clear_device_cache()
