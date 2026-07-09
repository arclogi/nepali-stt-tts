"""Dictionary-based Nepali word segmenter for post-decoding.

KenLM beam search inserts word boundaries based on n-gram likelihood, but
when the acoustic model produces a long stretch with no clear silence and
the LM has weak coverage of the underlying vocabulary, multiple words can
be emitted as a single token (e.g. "विविधतापूनअरसंस्थकृतिक" instead of
"विविधतापूर्ण र सांस्कृतिक"). This segmenter splits such concatenations
back into known dictionary words via forward dynamic programming.

Strictly *additive*: only tokens that (a) are not already in the
dictionary and (b) admit a clean segmentation into multiple known words
are touched. Anything else passes through verbatim.
"""
from __future__ import annotations

import logging
from pathlib import Path
from typing import Dict, List, Optional, Sequence

logger = logging.getLogger(__name__)

# Single-char Nepali words that are valid (high-frequency function words).
# Tokens of length 1 outside this set are likely CTC noise — but we still
# leave them alone here; dropping them is a separate, more aggressive call.
_VALID_SINGLE_CHARS = frozenset({"र", "त", "म", "न", "ल", "क", "ो", "अ", "आ", "उ", "ए", "स", "द", "ब", "ह"})

_MIN_SEG_LEN = 4  # don't split tokens shorter than this (function words live alone)
_MIN_PIECE_LEN = 3  # each piece must be at least this long; 2-char pieces are
# almost always coincidental syllable matches in the wordlist tail and produce
# garbage covers like "दे शक दि को" for "देशकदिको".

# Cap on average piece length: if a "valid" cover averages too few characters
# per piece it's almost certainly a noise cover; reject and keep the original
# token. Empirically 4.0 catches the bad covers without dropping good ones.
_MIN_AVG_PIECE_LEN = 3.5


class NepaliWordSegmenter:
    """Forward-DP word segmenter against a frequency-ranked Nepali wordlist."""

    def __init__(self, wordlist_path: Optional[Path] = None):
        self.word_freq: Dict[str, int] = {}
        self.max_word_len = 0
        if wordlist_path is not None:
            self._load(Path(wordlist_path))

    @property
    def ready(self) -> bool:
        return bool(self.word_freq)

    def _load(self, path: Path) -> None:
        if not path.exists():
            logger.info("NepaliWordSegmenter: wordlist not found at %s; segmenter inactive.", path)
            return
        try:
            with path.open("r", encoding="utf-8") as f:
                for line in f:
                    parts = line.rstrip("\n").split("\t")
                    if len(parts) < 2:
                        continue
                    word = parts[0]
                    if not word:
                        continue
                    try:
                        freq = int(parts[1])
                    except ValueError:
                        continue
                    self.word_freq[word] = freq
                    if len(word) > self.max_word_len:
                        self.max_word_len = len(word)
        except OSError as exc:
            logger.warning("NepaliWordSegmenter: failed to read %s: %s", path, exc)
            self.word_freq = {}
            self.max_word_len = 0
            return
        # Cap to a sensible upper bound to keep DP cheap even if the corpus
        # contains pathologically long entries.
        self.max_word_len = min(self.max_word_len, 24)
        logger.info(
            "NepaliWordSegmenter: loaded %d words (max_len=%d).",
            len(self.word_freq), self.max_word_len,
        )

    def segment_text(self, text: str) -> str:
        if not text or not self.word_freq:
            return text
        tokens = text.split()
        out: List[str] = []
        for tok in tokens:
            if len(tok) <= _MIN_SEG_LEN or tok in self.word_freq:
                out.append(tok)
                continue
            pieces = self._dp_segment(tok)
            if pieces is not None and len(pieces) > 1:
                out.extend(pieces)
            else:
                out.append(tok)
        return " ".join(out)

    def _dp_segment(self, token: str) -> Optional[Sequence[str]]:
        """Return a multi-word split of ``token`` covering it with known words.

        Strategy: minimise number of pieces (= prefer longer matches), break
        ties by the highest summed log-frequency of the chosen words. Returns
        None if no clean cover exists or the only cover is the full token.
        """
        n = len(token)
        # dp[i] = (num_pieces, neg_score, pieces) for token[:i]; lower is better
        dp: List[Optional[tuple]] = [None] * (n + 1)
        dp[0] = (0, 0.0, ())

        for i in range(1, n + 1):
            best: Optional[tuple] = None
            upper = min(i, self.max_word_len)
            for length in range(upper, _MIN_PIECE_LEN - 1, -1):
                start = i - length
                if dp[start] is None:
                    continue
                cand = token[start:i]
                freq = self.word_freq.get(cand)
                if not freq:
                    continue
                if length == 1 and cand not in _VALID_SINGLE_CHARS:
                    continue
                pieces, neg_score, prev = dp[start]
                # Prefer fewer pieces; among equal, prefer higher freq sum
                cand_neg = neg_score - _log_freq(freq)
                key = (pieces + 1, cand_neg)
                if best is None or key < (best[0], best[1]):
                    best = (pieces + 1, cand_neg, prev + (cand,))
            dp[i] = best

        full = dp[n]
        if full is None:
            return None
        pieces = full[2]
        if len(pieces) <= 1:
            return None
        if "".join(pieces) != token:
            return None
        # Reject covers that are too fragmented relative to token length
        avg = sum(len(p) for p in pieces) / len(pieces)
        if avg < _MIN_AVG_PIECE_LEN:
            return None
        return pieces


def _log_freq(freq: int) -> float:
    # Cheap log without importing math.log into hot loop; freq is bounded.
    # Using bit_length as a proxy keeps the comparison stable enough.
    return float(freq.bit_length())


def default_wordlist_path() -> Path:
    """Best-effort default location of the Nepali wordlist."""
    here = Path(__file__).resolve()
    # Sibling of the asr/ package: asr/model/nepali_lm_wordlist.txt
    return here.parent.parent / "model" / "nepali_lm_wordlist.txt"
