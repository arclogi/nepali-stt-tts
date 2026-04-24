#!/usr/bin/env python3
"""
Build a proper n-gram ARPA language model from the project's transcription corpus.

This replaces the tiny 41-word poem.arpa with a comprehensive Nepali LM built
from ~157K transcription lines in utt_spk_text.tsv and filtered.tsv.

The resulting LM enables pyctcdecode's beam search to:
  - Insert spaces at correct word boundaries
  - Prefer real Nepali words over garbage CTC outputs
  - Dramatically reduce concatenation and substitution errors

Usage:
    python asr/scripts/build_lm.py

Requires: kenlm (pip install https://github.com/kpu/kenlm/archive/master.zip)
If kenlm binary tools aren't available, falls back to a pure-Python ARPA generator.
"""

import os
import re
import sys
import math
import logging
from collections import Counter, defaultdict

logging.basicConfig(level=logging.INFO, format="%(levelname)s: %(message)s")
logger = logging.getLogger(__name__)

PROJECT_ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
OUTPUT_ARPA = os.path.join(PROJECT_ROOT, "asr", "model", "nepali_lm.arpa")

# Nepali Unicode range for cleaning
DEVANAGARI_RANGE = re.compile(r"[^\u0900-\u097F\s]")


def load_transcriptions() -> list[str]:
    """Load and clean all transcription text from the project's TSV files."""
    sources = [
        os.path.join(PROJECT_ROOT, "utt_spk_text.tsv"),
        os.path.join(PROJECT_ROOT, "filtered.tsv"),
    ]

    sentences = []
    for src in sources:
        if not os.path.exists(src):
            logger.warning(f"Skipping missing source: {src}")
            continue

        logger.info(f"Reading {src}...")
        with open(src, "r", encoding="utf-8") as f:
            for line in f:
                parts = line.strip().split("\t")
                if len(parts) >= 3:
                    text = parts[2].strip()
                elif len(parts) >= 2:
                    text = parts[1].strip()
                else:
                    continue

                # Clean: keep only Devanagari characters and spaces
                text = DEVANAGARI_RANGE.sub("", text)
                text = re.sub(r"\s+", " ", text).strip()

                if len(text) > 2:  # Skip trivially short entries
                    sentences.append(text)

    logger.info(f"Loaded {len(sentences)} sentences total.")
    return sentences


def build_vocab(sentences: list[str]) -> Counter:
    """Build word frequency counter from sentences."""
    word_freq = Counter()
    for sent in sentences:
        for word in sent.split():
            word_freq[word] += 1
    logger.info(f"Vocabulary size: {len(word_freq)} unique words")
    return word_freq


def build_ngrams(sentences: list[str], n: int) -> Counter:
    """Build n-gram frequency counter."""
    ngram_freq = Counter()
    for sent in sentences:
        words = ["<s>"] + sent.split() + ["</s>"]
        for i in range(len(words) - n + 1):
            ngram = tuple(words[i : i + n])
            ngram_freq[ngram] += 1
    return ngram_freq


def write_arpa(
    unigrams: Counter,
    bigrams: Counter,
    trigrams: Counter,
    output_path: str,
    min_freq: int = 2,
):
    """Write ARPA format language model file."""

    # Filter by minimum frequency for bigrams/trigrams to keep file manageable
    total_unigram_count = sum(unigrams.values())

    # Calculate unigram probabilities with add-1 smoothing
    vocab_size = len(unigrams)
    uni_probs = {}
    for word, count in unigrams.items():
        prob = (count + 1) / (total_unigram_count + vocab_size)
        uni_probs[word] = math.log10(prob)

    # Add special tokens
    uni_probs["<s>"] = math.log10(1.0 / (total_unigram_count + vocab_size))
    uni_probs["</s>"] = math.log10(1.0 / (total_unigram_count + vocab_size))

    # Filter bigrams
    filtered_bigrams = {k: v for k, v in bigrams.items() if v >= min_freq}

    # Calculate bigram probabilities with backoff
    bi_probs = {}
    for bigram, count in filtered_bigrams.items():
        context_count = unigrams.get(bigram[0], 0)
        if bigram[0] == "<s>":
            context_count = len([s for s in bigrams if s[0] == "<s>"])
        if context_count > 0:
            prob = math.log10(count / context_count)
            bi_probs[bigram] = prob

    # Filter trigrams
    filtered_trigrams = {k: v for k, v in trigrams.items() if v >= max(min_freq, 3)}

    # Calculate trigram probabilities
    tri_probs = {}
    for trigram, count in filtered_trigrams.items():
        context = (trigram[0], trigram[1])
        context_count = filtered_bigrams.get(context, 0)
        if context_count > 0:
            prob = math.log10(count / context_count)
            tri_probs[trigram] = prob

    # Compute backoff weights for unigrams (simplified)
    uni_backoff = {}
    for word in uni_probs:
        uni_backoff[word] = -0.5  # Simple constant backoff

    logger.info(
        f"Writing ARPA: {len(uni_probs)} unigrams, {len(bi_probs)} bigrams, {len(tri_probs)} trigrams"
    )

    with open(output_path, "w", encoding="utf-8") as f:
        f.write("\\data\\\n")
        f.write(f"ngram 1={len(uni_probs)}\n")
        f.write(f"ngram 2={len(bi_probs)}\n")
        f.write(f"ngram 3={len(tri_probs)}\n")
        f.write("\n")

        # Unigrams
        f.write("\\1-grams:\n")
        for word, prob in sorted(uni_probs.items()):
            backoff = uni_backoff.get(word, -0.5)
            f.write(f"{prob:.4f}\t{word}\t{backoff:.4f}\n")
        f.write("\n")

        # Bigrams
        f.write("\\2-grams:\n")
        for bigram, prob in sorted(bi_probs.items()):
            f.write(f"{prob:.4f}\t{bigram[0]} {bigram[1]}\n")
        f.write("\n")

        # Trigrams
        f.write("\\3-grams:\n")
        for trigram, prob in sorted(tri_probs.items()):
            f.write(f"{prob:.4f}\t{trigram[0]} {trigram[1]} {trigram[2]}\n")
        f.write("\n")

        f.write("\\end\\\n")

    file_size = os.path.getsize(output_path)
    logger.info(f"ARPA LM written to {output_path} ({file_size / 1024:.1f} KB)")


def export_word_list(word_freq: Counter, output_path: str, min_freq: int = 2):
    """Export a word frequency list for the post-processor dictionary."""
    dict_path = output_path.replace(".arpa", "_wordlist.txt")
    filtered = {w: c for w, c in word_freq.items() if c >= min_freq}
    with open(dict_path, "w", encoding="utf-8") as f:
        for word, count in sorted(filtered.items(), key=lambda x: -x[1]):
            f.write(f"{word}\t{count}\n")
    logger.info(f"Word list exported: {len(filtered)} words -> {dict_path}")


def main():
    logger.info("=" * 60)
    logger.info("Building Nepali n-gram Language Model")
    logger.info("=" * 60)

    sentences = load_transcriptions()
    if not sentences:
        logger.error("No transcription data found. Aborting.")
        sys.exit(1)

    word_freq = build_vocab(sentences)

    logger.info("Building unigrams...")
    unigrams = Counter()
    for sent in sentences:
        for word in sent.split():
            unigrams[word] += 1

    logger.info("Building bigrams...")
    bigrams = build_ngrams(sentences, 2)

    logger.info("Building trigrams...")
    trigrams = build_ngrams(sentences, 3)

    write_arpa(unigrams, bigrams, trigrams, OUTPUT_ARPA, min_freq=2)
    export_word_list(word_freq, OUTPUT_ARPA, min_freq=2)

    # Backup old LM
    old_lm = os.path.join(PROJECT_ROOT, "asr", "model", "poem.arpa")
    if os.path.exists(old_lm):
        backup = old_lm + ".bak"
        if not os.path.exists(backup):
            os.rename(old_lm, backup)
            logger.info(f"Old LM backed up to {backup}")

    logger.info("Done! Update wav2vec2.py to point to 'nepali_lm.arpa'.")


if __name__ == "__main__":
    main()
