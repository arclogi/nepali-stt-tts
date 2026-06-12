"""Shared helpers: config loader, paths, Devanagari normalization."""
from __future__ import annotations

import json
import re
import sys
import unicodedata
from pathlib import Path
from typing import Any, Dict

import yaml

# Windows console defaults to cp1252 — reconfigure to UTF-8 so Devanagari prints/logs
# don't crash with UnicodeEncodeError.
for _stream_name in ("stdout", "stderr"):
    _stream = getattr(sys, _stream_name, None)
    if _stream is not None and hasattr(_stream, "reconfigure"):
        try:
            _stream.reconfigure(encoding="utf-8", errors="replace")
        except (OSError, ValueError):
            pass

PROJECT_ROOT = Path(__file__).resolve().parent.parent


def load_config(path: str | Path = "configs/training_config.yaml") -> Dict[str, Any]:
    cfg_path = PROJECT_ROOT / path if not Path(path).is_absolute() else Path(path)
    with open(cfg_path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def project_path(rel: str | Path) -> Path:
    p = Path(rel)
    return p if p.is_absolute() else PROJECT_ROOT / p


# Devanagari Unicode block: U+0900 - U+097F (letters, marks, halant, digits)
_DEVANAGARI_RE = re.compile(r"[ऀ-ॿ]")
# Danda and double-danda are punctuation in Devanagari range; replace with space
_DANDA_RE = re.compile(r"[।॥]")
_WS_RE = re.compile(r"\s+")

# ─── Devanagari structural fixups (post-LM, lossless) ─────────────────────────
# These patterns only correct *invalid* Unicode sequences that CTC can emit but
# never appear in well-formed Devanagari training text. KenLM beam search
# operates at the word level and cannot fix character-level malformations
# inside a chosen word, so applying them here is strictly additive to the
# decoder output.

_HALANT = "्"
_VIRAMA_RUN_RE = re.compile(_HALANT + "{2,}")
# Dependent vowel signs (matras) and modifiers — must follow a base character
_DEPENDENT_RE = re.compile(r"[ा-ॏं-ः़॑-॔]")
# A run of the SAME dependent combining mark (matra / anusvara / visarga /
# nukta / vedic accent). CTC stutter can emit "काा" or "मांं" exactly as it
# emits halant runs — no well-formed Nepali word carries the same combining
# mark twice in a row, so collapsing identical runs to one is lossless and
# cannot match (and therefore cannot regress against) reference text.
_REPEAT_MARK_RE = re.compile(r"([ा-ॏं-ः़॑-॔])\1+")
# Orphan dependent vowel/modifier at start of a token (after whitespace or BOS)
_ORPHAN_DEPENDENT_RE = re.compile(
    r"(^|\s)([ा-ॏं-ः़॑-॔])"
)
# Halant immediately before whitespace — invalid: halant must join two
# consonants, never end a word. Strip the dangling halant.
_DANGLING_HALANT_RE = re.compile(_HALANT + r"(\s|$)")


def polish_devanagari(text: str) -> str:
    """Apply structurally-safe Devanagari character-level corrections.

    Fixes only patterns that are *invalid* under the Devanagari writing system:
    runs of halants (CTC stutter), orphaned matras at word starts, dangling
    halants before whitespace. Does NOT modify word boundaries or apply
    dictionary corrections — KenLM beam search already handles those.
    """
    if not text:
        return text
    t = _VIRAMA_RUN_RE.sub(_HALANT, text)
    # Collapse stuttered combining marks (matra/anusvara/nukta/accent runs).
    t = _REPEAT_MARK_RE.sub(r"\1", t)
    t = _ORPHAN_DEPENDENT_RE.sub(r"\1", t)
    t = _DANGLING_HALANT_RE.sub(r"\1", t)
    t = _WS_RE.sub(" ", t).strip()
    return t


def normalize_text(text: str) -> str:
    """Keep Devanagari letters/marks/halant/digits + whitespace; drop everything else.

    Devanagari digits (०-९) are kept because TSV transcriptions match the audio (e.g.
    "००७ मिलको" is pronounced as Nepali numerals + words). Stripping them would
    cause CTC alignment mismatch.

    The output is then passed through ``polish_devanagari`` which fixes
    structurally-invalid Devanagari sequences (orphan matras, halant runs,
    dangling halants). These are safe to apply post-LM — KenLM operates at
    the word level and cannot correct intra-word Unicode malformations.
    """
    if text is None:
        return ""
    t = unicodedata.normalize("NFC", text)
    t = _DANDA_RE.sub(" ", t)
    out = []
    for ch in t:
        if _DEVANAGARI_RE.match(ch) or ch.isspace():
            out.append(ch)
        else:
            out.append(" ")
    t = "".join(out)
    t = _WS_RE.sub(" ", t).strip()
    return polish_devanagari(t)


def fileid_to_relpath(file_id: str, ext: str = ".flac") -> str:
    """Map FileID like '4aa1fdca33' to 'asr_nepali/data/4a/4aa1fdca33.flac'."""
    if len(file_id) < 2:
        raise ValueError(f"FileID too short: {file_id!r}")
    return f"asr_nepali/data/{file_id[:2]}/{file_id}{ext}"


def read_jsonl(path: str | Path):
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line:
                yield json.loads(line)


def write_jsonl(path: str | Path, records):
    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    with open(path, "w", encoding="utf-8") as f:
        for rec in records:
            f.write(json.dumps(rec, ensure_ascii=False) + "\n")
