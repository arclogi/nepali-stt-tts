"""Measure ASR efficiency levers: KenLM beam width + int8 dynamic quantization.

Decode (KenLM beam search) dominates CPU latency on real speech; the acoustic
forward pass is the rest. This sweeps beam width and tries int8 dynamic
quantization of the Linear layers, reporting WER/CER (hardware-independent) and
relative wall-time so we can pick the fastest config within the NST-116 gate's
ΔWER ≤ 0.3 pp tolerance.

    python scripts/asr_efficiency_sweep.py --n 200
"""
from __future__ import annotations

import argparse
import random
import sys
import time
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))
sys.path.insert(0, str(Path(__file__).resolve().parent.parent / "asr" / "inference"))

from bench import _common as C  # noqa: E402


def _sample(n, seed):
    data_root = C.PROJECT_ROOT / "data"
    rows = []
    with open(C.PROJECT_ROOT / "filtered.tsv", encoding="utf-8") as f:
        for line in f:
            p = line.rstrip("\n").split("\t")
            if len(p) >= 3 and (data_root / p[0][:2] / f"{p[0]}.flac").is_file():
                rows.append(p[:3])
    random.Random(seed).shuffle(rows)
    return rows[:n], data_root


def _run(asr, rows, data_root, normalize_text):
    refs, hyps, audio_s = [], [], 0.0
    t0 = time.time()
    for utt, _spk, text in rows:
        r = asr.transcribe(str(data_root / utt[:2] / f"{utt}.flac"))
        refs.append(normalize_text(text)); hyps.append(normalize_text(r.text)); audio_s += r.duration_s
    return refs, hyps, time.time() - t0, audio_s


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--n", type=int, default=200)
    ap.add_argument("--seed", type=int, default=42)
    ap.add_argument("--beams", default="100,50,25,10")
    args = ap.parse_args()

    from jiwer import wer as W, cer as Cr
    import torch
    C.ensure_import_paths()
    from common import normalize_text  # noqa: E402
    from asr.inference import ASR  # noqa: E402

    rows, data_root = _sample(args.n, args.seed)
    MD = str(C.PROJECT_ROOT / "asr/model/wav2vec2-mms300m-nepali/final")
    LM = str(C.PROJECT_ROOT / "asr/model/wav2vec2-mms300m-nepali/lm/nepali_4gram_unpruned.bin")
    print(f"Sample: {len(rows)} utts\n")

    asr = ASR.load(MD, device="cpu", lm_binary=LM)
    print(f"{'config':<26} {'WER%':>7} {'CER%':>7} {'time(s)':>8} {'RTF':>7} {'speedup':>8}")
    base_t = None
    base_wer = None
    for beam in [int(b) for b in args.beams.split(",")]:
        asr.lm_beam_width = beam
        refs, hyps, dt, audio = _run(asr, rows, data_root, normalize_text)
        wer, cer = W(refs, hyps) * 100, Cr(refs, hyps) * 100
        if base_t is None:
            base_t, base_wer = dt, wer
        print(f"{'beam='+str(beam):<26} {wer:7.3f} {cer:7.3f} {dt:8.2f} {dt/audio:7.3f} {base_t/dt:7.2f}x"
              + (f"  (ΔWER {wer-base_wer:+.3f}pp)" if beam != int(args.beams.split(',')[0]) else "  (baseline)"))

    # int8 dynamic quantization of Linear layers (CPU forward speedup), beam=100
    asr.lm_beam_width = 100
    asr.model = torch.quantization.quantize_dynamic(asr.model, {torch.nn.Linear}, dtype=torch.qint8)
    refs, hyps, dt, audio = _run(asr, rows, data_root, normalize_text)
    wer, cer = W(refs, hyps) * 100, Cr(refs, hyps) * 100
    print(f"{'int8 + beam=100':<26} {wer:7.3f} {cer:7.3f} {dt:8.2f} {dt/audio:7.3f} {base_t/dt:7.2f}x"
          + f"  (ΔWER {wer-base_wer:+.3f}pp)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
