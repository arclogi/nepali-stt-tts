"""NST-116 D1 — ASR accuracy regression evaluation.

Transcribes the frozen ``bench/refs.tsv`` set with the production decoder
(MMS-300M + KenLM) and reports corpus WER/CER under the same Nepali text
normalization used at inference time, so reference and hypothesis are scored
on equal footing.

Run standalone:  python -m bench.asr_eval --name candidate
Returns a metrics dict when called as evaluate(); the gate consumes that.
"""
from __future__ import annotations

import argparse
import json
import logging
from pathlib import Path
from typing import Dict, List, Optional

from bench import _common as C

logger = logging.getLogger("bench.asr")


def _resolve_lm(lm_cfg: str) -> Optional[Path]:
    """Prefer the configured .bin, fall back to .arpa, else None (greedy)."""
    primary = C.resolve(lm_cfg)
    if primary.exists():
        return primary
    arpa = primary.with_suffix(".arpa")
    if arpa.exists():
        logger.warning("ASR eval: %s missing, falling back to %s", primary.name, arpa.name)
        return arpa
    logger.warning("ASR eval: no KenLM artifact found; using greedy decoding.")
    return None


def evaluate(config: Optional[dict] = None, name: str = "candidate") -> Dict:
    from jiwer import wer as compute_wer
    from jiwer import cer as compute_cer

    cfg = config or C.load_config()
    a = cfg["asr"]

    C.ensure_import_paths()
    from asr.inference import ASR  # noqa: E402
    from common import normalize_text  # noqa: E402  (asr/inference/common.py)

    model_dir = C.resolve(a["model_dir"])
    if not (model_dir / "model.safetensors").is_file():
        raise FileNotFoundError(f"ASR weights missing at {model_dir}/model.safetensors")

    refs_path = C.resolve(a["refs"])
    rows = C.read_refs(refs_path)
    if not rows:
        raise RuntimeError(f"No reference rows found in {refs_path}")

    data_root = C.resolve(a["data_root"])
    ext = a.get("audio_ext", ".flac")
    lm_binary = _resolve_lm(a["lm_binary"])

    logger.info("ASR eval: loading model from %s (lm=%s)", model_dir, lm_binary and lm_binary.name)
    asr = ASR.load(str(model_dir), device="cpu", lm_binary=str(lm_binary) if lm_binary else None)

    refs: List[str] = []
    hyps: List[str] = []
    per_utt: List[Dict] = []
    missing: List[str] = []

    for utt_id, spk, text in rows:
        clip = C.audio_path_for(utt_id, data_root, ext)
        if not clip.is_file():
            missing.append(utt_id)
            continue
        ref = normalize_text(text)
        result = asr.transcribe(str(clip))
        hyp = normalize_text(result.text)
        refs.append(ref)
        hyps.append(hyp)
        # Per-utterance WER/CER aids triage of which clips regressed.
        u_wer = float(compute_wer(ref, hyp)) if ref else 0.0
        u_cer = float(compute_cer(ref, hyp)) if ref else 0.0
        per_utt.append({"utt_id": utt_id, "spk": spk, "wer": round(u_wer, 4),
                        "cer": round(u_cer, 4), "rtf": round(result.rtf, 4)})

    if not refs:
        raise RuntimeError(
            f"None of the {len(rows)} reference clips were found under {data_root}. "
            "Audio is gitignored — ensure data/ is populated locally."
        )
    if missing:
        logger.warning("ASR eval: %d/%d clips missing on disk (skipped): %s",
                       len(missing), len(rows), ", ".join(missing[:8]) + ("…" if len(missing) > 8 else ""))

    corpus_wer = float(compute_wer(refs, hyps))
    corpus_cer = float(compute_cer(refs, hyps))

    metrics = {
        "kind": "asr_accuracy",
        "name": name,
        "timestamp": C.now_iso(),
        "n_total": len(rows),
        "n_scored": len(refs),
        "n_missing": len(missing),
        "decoder": "kenlm" if lm_binary else "greedy",
        "wer": round(corpus_wer, 4),
        "cer": round(corpus_cer, 4),
        "wer_pct": round(corpus_wer * 100, 3),
        "cer_pct": round(corpus_cer * 100, 3),
        "per_utt": per_utt,
    }
    logger.info("ASR eval: WER=%.3f%% CER=%.3f%% (n=%d)",
                metrics["wer_pct"], metrics["cer_pct"], len(refs))
    return metrics


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    ap = argparse.ArgumentParser(description="ASR accuracy regression eval (NST-116 D1)")
    ap.add_argument("--name", default="candidate", help="label for this run")
    ap.add_argument("--out", default="", help="write metrics JSON to this path")
    args = ap.parse_args()

    metrics = evaluate(name=args.name)
    out = Path(args.out) if args.out else (C.REPORT_DIR / f"asr_{args.name}.json")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {out}  (WER={metrics['wer_pct']}%  CER={metrics['cer_pct']}%  n={metrics['n_scored']})")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
