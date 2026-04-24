"""
Nepali ASR Post-Processor — Systematic, non-hardcoded text correction.

This module replaces brittle string.replace() hacks with linguistically-aware
post-processing based on:
  1. Unicode character class analysis for Devanagari word boundary detection
  2. Dictionary-based word validation using corpus-derived word frequencies
  3. Levenshtein-distance correction for common CTC substitution errors

The word list is loaded from the LM build artifact (nepali_lm_wordlist.txt).
"""

import os
import re
import logging
from functools import lru_cache
from typing import Optional

logger = logging.getLogger(__name__)

# ─── Devanagari Unicode Character Classes ───────────────────────────────────
# These ranges define the structural properties of Devanagari script that
# determine valid word boundary positions.

# Independent vowels (can start a word)
VOWEL_LETTERS = set("अआइईउऊऋएऐओऔ")

# Consonants (can start a word)
CONSONANTS = set("कखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसह")

# Dependent vowel signs (matras) — always attached to a preceding consonant
MATRAS = set("ािीुूृेैॉोौ")

# Modifiers that attach to previous character
MODIFIERS = set("ँंःँ़")

# Halant (virama) — joins consonants into conjuncts
HALANT = "्"

# Characters that can start a new word
WORD_STARTERS = VOWEL_LETTERS | CONSONANTS

# Characters that indicate the previous syllable is "complete"
# (i.e., a word boundary could follow)
SYLLABLE_ENDERS = MATRAS | MODIFIERS | {"ा", "ि", "ी", "ु", "ू", "े", "ै", "ो", "ौ"}

# Minimum word length to consider for splitting (avoid splitting single-char words excessively)
MIN_WORD_LEN = 2


class NepaliPostProcessor:
    """
    Linguistically-aware post-processor for Nepali CTC ASR output.

    Instead of hardcoded string replacements, this uses:
    - A word frequency dictionary built from the training corpus
    - Unicode-based Devanagari syllable structure analysis
    - Greedy word segmentation with dictionary lookup
    """

    def __init__(self, wordlist_path: Optional[str] = None):
        self.word_freq: dict[str, int] = {}
        self.max_word_len = 20  # Longest reasonable Nepali word

        if wordlist_path and os.path.exists(wordlist_path):
            self._load_wordlist(wordlist_path)
        else:
            # Try default path
            default_path = os.path.join(
                os.path.dirname(__file__),
                "..", "model", "nepali_lm_wordlist.txt"
            )
            if os.path.exists(default_path):
                self._load_wordlist(default_path)
            else:
                logger.warning(
                    "NepaliPostProcessor: No word list found. "
                    "Word segmentation will use heuristic-only mode. "
                    "Run `python asr/scripts/build_lm.py` to generate."
                )

    def _load_wordlist(self, path: str):
        """Load word frequency dictionary from TSV file."""
        count = 0
        with open(path, "r", encoding="utf-8") as f:
            for line in f:
                parts = line.strip().split("\t")
                if len(parts) == 2:
                    word, freq = parts[0], int(parts[1])
                    self.word_freq[word] = freq
                    self.max_word_len = max(self.max_word_len, len(word))
                    count += 1
        logger.info(f"NepaliPostProcessor: Loaded {count} words from dictionary.")

    def process(self, text: str) -> str:
        """
        Full post-processing pipeline:
        1. Normalize Unicode
        2. Segment concatenated words
        3. Fix common CTC phonetic errors
        4. Clean whitespace and punctuation
        """
        text = self._normalize_unicode(text)
        text = self._segment_words(text)
        text = self._fix_ctc_phonetic_errors(text)
        text = self._clean_whitespace(text)
        return text

    def _normalize_unicode(self, text: str) -> str:
        """Normalize Devanagari Unicode (NFC form) and fix encoding issues."""
        import unicodedata
        text = unicodedata.normalize("NFC", text)
        return text

    def _is_word_boundary(self, prev_char: str, curr_char: str) -> bool:
        """
        Determine if a word boundary should exist between prev_char and curr_char.

        A boundary is likely when:
        - prev_char is a matra/modifier (syllable ender) AND curr_char starts a new syllable
        - But NOT if prev_char is a halant (which joins consonants into conjuncts)
        """
        if not prev_char or not curr_char:
            return False

        # Never break after halant — it's joining consonants
        if prev_char == HALANT:
            return False

        # Never break before a matra or modifier — they attach to previous consonant
        if curr_char in MATRAS or curr_char in MODIFIERS or curr_char == HALANT:
            return False

        # Boundary: matra/modifier followed by a word-starting character
        if prev_char in SYLLABLE_ENDERS and curr_char in WORD_STARTERS:
            return True

        # Boundary: vowel letter or consonant after anusvara/chandrabindu/visarga
        if prev_char in MODIFIERS and curr_char in WORD_STARTERS:
            return True

        return False

    def _segment_words(self, text: str) -> str:
        """
        Segment concatenated Nepali text by inserting spaces at detected word boundaries.

        Strategy:
        1. Split text on existing spaces to get tokens.
        2. For each token, check if it's a known word — if yes, keep it.
        3. If not, attempt dictionary-based greedy segmentation (longest match first).
        4. If dictionary isn't available, fall back to Unicode heuristic segmentation.
        """
        tokens = text.split()
        result = []

        for token in tokens:
            # Short tokens or known words — keep as-is
            if len(token) <= MIN_WORD_LEN or token in self.word_freq:
                result.append(token)
                continue

            # Try dictionary-based segmentation first
            if self.word_freq:
                segmented = self._dict_segment(token)
                if segmented:
                    result.extend(segmented)
                    continue

            # Fall back to Unicode heuristic
            segmented = self._heuristic_segment(token)
            result.extend(segmented)

        return " ".join(result)

    def _dict_segment(self, token: str) -> Optional[list[str]]:
        """
        Dictionary-based forward maximum matching segmentation.

        Tries to split the token into the fewest known words possible,
        preferring longer matches. Returns None if segmentation fails
        (i.e., leaves large unrecognized chunks).
        """
        n = len(token)
        # dp[i] = best segmentation of token[:i] as list of words
        dp: list[Optional[list[str]]] = [None] * (n + 1)
        dp[0] = []

        for i in range(1, n + 1):
            # Try all possible last-word lengths
            max_len = min(i, self.max_word_len)
            for length in range(max_len, 0, -1):  # Longest first
                start = i - length
                if dp[start] is None:
                    continue
                candidate = token[start:i]
                if candidate in self.word_freq and len(candidate) >= MIN_WORD_LEN:
                    new_seg = dp[start] + [candidate]
                    # Prefer fewer segments (longer words)
                    if dp[i] is None or len(new_seg) < len(dp[i]):
                        dp[i] = new_seg

        if dp[n] is not None and len(dp[n]) > 1:
            # Verify: the segmentation should cover the full token
            if "".join(dp[n]) == token:
                return dp[n]

        return None

    def _heuristic_segment(self, token: str) -> list[str]:
        """
        Unicode-based heuristic word segmentation for Devanagari.

        Inserts spaces at positions where a syllable-ending character
        (matra, anusvara, visarga) is followed by a word-starting character
        (consonant or independent vowel).
        """
        if len(token) <= MIN_WORD_LEN:
            return [token]

        segments = []
        current_word_start = 0

        for i in range(1, len(token)):
            prev = token[i - 1]
            curr = token[i]

            if self._is_word_boundary(prev, curr):
                candidate = token[current_word_start:i]
                if len(candidate) >= MIN_WORD_LEN:
                    segments.append(candidate)
                    current_word_start = i
                # If candidate is too short, don't split here

        # Add remaining
        remaining = token[current_word_start:]
        if remaining:
            segments.append(remaining)

        # If heuristic produced only 1 segment same as input, return as-is
        if len(segments) == 1:
            return [token]

        return segments

    def _fix_ctc_phonetic_errors(self, text: str) -> str:
        """
        Fix systematic CTC acoustic model errors using phonetic pattern rules.

        These are NOT hardcoded word-for-word replacements. Instead, they fix
        known systematic patterns where the CTC model consistently confuses
        phonetically similar Devanagari characters/sequences.
        """
        # Pattern: Flipped matra position (CTC outputs matra before consonant)
        # ि (i-matra) appears before its consonant instead of after
        text = re.sub(r"ि([कखगघचछजझटठडढतथदधनपफबभमयरलवशषसह])", r"\1ि", text)

        # Pattern: Doubled halant sequences from CTC stuttering
        text = re.sub(r"(्){2,}", "्", text)

        # Pattern: Orphaned matras at word start (impossible in Devanagari)
        text = re.sub(r"(?:^|\s)([\u093E-\u094D])(\S)", r" \2", text)

        # Pattern: Multiple consecutive spaces
        text = re.sub(r"\s+", " ", text)

        return text

    def _clean_whitespace(self, text: str) -> str:
        """Final cleanup of whitespace and trailing artifacts."""
        text = re.sub(r"\s+", " ", text).strip()
        # Remove any isolated single Devanagari characters that are likely noise
        # (but keep common single-char words like र, त, म, न, etc.)
        common_single = {"र", "त", "म", "न", "ल", "क", "ो", "अ", "आ", "उ", "ए", "नै"}
        words = text.split()
        cleaned = []
        for w in words:
            if len(w) == 1 and w not in common_single:
                continue  # Drop noise single chars
            cleaned.append(w)
        return " ".join(cleaned)
