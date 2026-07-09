"""Compare ASR decoding with the KenLM .bin vs .arpa artifact.

Motivation (NST-118 follow-up): pyctcdecode can auto-extract unigrams from a
.arpa but not from a .bin, and warns that .bin decoding "might be a lot worse."
This holds the acoustic model + audio constant and varies only the LM artifact,
so any WER/CER difference is purely the decoder/unigram effect — independent of
train/test overlap in the sample.

    python scripts/compare_lm_bin_vs_arpa.py --n 300
"""
from __future__ import annotations

import argparse
import random
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "asr" / "inference"))

from bench import _common as C  # noqa: E402


def _sample(n: int, seed: int):
    data_root = C.PROJECT_ROOT / "data"
    rows = []
    with open(C.PROJECT_ROOT / "filtered.tsv", encoding="utf-8") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) >= 3:
                rows.append((p[0], p[1], p[2]))
    rows = [r for r in rows if (data_root / r[0][:2] / f"{r[0]}.flac").is_file()]
    random.Random(seed).shuffle(rows)
    return rows[:n], data_root


def _eval(lm_path, rows, data_root, normalize_text):
    from asr.inference import ASR
    asr = ASR.load(
        str(C.PROJECT_ROOT / "asr/model/wav2vec2-mms300m-nepali/final"),
        device="cpu", lm_binary=str(lm_path) if lm_path else None,
    )
    refs, hyps = [], []
    for utt, _spk, text in rows:
        clip = data_root / utt[:2] / f"{utt}.flac"
        refs.append(normalize_text(text))
        hyps.append(normalize_text(asr.transcribe(str(clip)).text))
    return refs, hyps


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=300)
    ap.add_argument("--seed", type=int, default=42)
    args = ap.parse_args()

    from jiwer import wer as W, cer as Cr
    C.ensure_import_paths()
    from common import normalize_text  # noqa: E402

    rows, data_root = _sample(args.n, args.seed)
    print(f"Sample: {len(rows)} utterances (seed={args.seed})")

    lm_dir = C.PROJECT_ROOT / "asr/model/wav2vec2-mms300m-nepali/lm"
    bin_path, arpa_path = lm_dir / "nepali_4gram_unpruned.bin", lm_dir / "nepali_4gram_unpruned.arpa"

    print("Decoding with .bin …")
    refs, hyps_bin = _eval(bin_path, rows, data_root, normalize_text)
    print("Decoding with .arpa …")
    _, hyps_arpa = _eval(arpa_path, rows, data_root, normalize_text)

    wer_bin, cer_bin = W(refs, hyps_bin) * 100, Cr(refs, hyps_bin) * 100
    wer_arpa, cer_arpa = W(refs, hyps_arpa) * 100, Cr(refs, hyps_arpa) * 100
    disagree = sum(1 for a, b in zip(hyps_bin, hyps_arpa) if a != b)

    print("\n  artifact   WER%     CER%")
    print(f"  .bin      {wer_bin:6.3f}  {cer_bin:6.3f}")
    print(f"  .arpa     {wer_arpa:6.3f}  {cer_arpa:6.3f}")
    print(f"  Δ(bin-arpa) WER={wer_bin-wer_arpa:+.3f}pp  CER={cer_bin-cer_arpa:+.3f}pp")
    print(f"  hypotheses differing between bin/arpa: {disagree}/{len(rows)}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
