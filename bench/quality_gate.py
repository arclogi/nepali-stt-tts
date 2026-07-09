"""NST-116 — quality-gate orchestrator.

Runs the ASR accuracy regression (D1) and the performance benchmark (D3),
diffs them against committed baselines, writes a JSON + Markdown report, and
exits non-zero if any threshold is breached — so it doubles as a CI gate.

  python -m bench.quality_gate --name my-change      # evaluate + gate
  python -m bench.quality_gate --update-baseline      # promote run to baseline
  python -m bench.quality_gate --skip-perf            # ASR only

Exit codes: 0 = pass (or baseline established), 1 = threshold breach, 2 = run error.
"""
from __future__ import annotations

import argparse
import json
import logging
from pathlib import Path
from typing import Dict, List, Optional, Tuple

from bench import _common as C
from bench import asr_eval, perf_bench

logger = logging.getLogger("bench.gate")

ASR_BASELINE = C.BASELINE_DIR / "asr_baseline.json"
PERF_BASELINE = C.BASELINE_DIR / "perf_baseline.json"


def _load_json(path: Path) -> Optional[dict]:
    if path.is_file():
        return json.loads(path.read_text(encoding="utf-8"))
    return None


def _pct_regression(baseline: float, candidate: float) -> float:
    """Percent change of candidate over baseline (positive = worse for lat/rss/rtf)."""
    if baseline <= 0:
        return 0.0
    return (candidate - baseline) / baseline * 100.0


# --- comparison ------------------------------------------------------------

def _check_asr(cand: dict, base: Optional[dict], th: dict) -> List[dict]:
    if base is None:
        return [{"metric": "asr.wer", "status": "NO_BASELINE",
                 "candidate": cand["wer_pct"], "detail": "no baseline; run --update-baseline"}]
    checks = []
    d_wer = round(cand["wer_pct"] - base["wer_pct"], 3)
    d_cer = round(cand["cer_pct"] - base["cer_pct"], 3)
    checks.append({
        "metric": "asr.wer_pp", "baseline": base["wer_pct"], "candidate": cand["wer_pct"],
        "delta": d_wer, "limit": th["asr_delta_wer_pp"],
        "status": "PASS" if d_wer <= th["asr_delta_wer_pp"] else "FAIL",
    })
    checks.append({
        "metric": "asr.cer_pp", "baseline": base["cer_pct"], "candidate": cand["cer_pct"],
        "delta": d_cer, "limit": th["asr_delta_cer_pp"],
        "status": "PASS" if d_cer <= th["asr_delta_cer_pp"] else "FAIL",
    })
    return checks


def _check_perf(cand: dict, base: Optional[dict], th: dict) -> List[dict]:
    if base is None:
        return [{"metric": "perf", "status": "NO_BASELINE",
                 "detail": "no baseline; run --update-baseline"}]
    checks: List[dict] = []
    base_svcs = base.get("services", {})
    for svc, m in cand.get("services", {}).items():
        b = base_svcs.get(svc)
        if not b:
            checks.append({"metric": f"{svc}.perf", "status": "NO_BASELINE",
                           "detail": f"no baseline for {svc}"})
            continue
        # Gated, reliable signals: median latency + RTF.
        for label, limit_key, cand_v, base_v in (
            (f"{svc}.p50_lat", "perf_lat_regression_pct",
             m["latency_s"]["p50"], b["latency_s"]["p50"]),
            (f"{svc}.rtf", "perf_rtf_regression_pct", m["rtf_mean"], b["rtf_mean"]),
        ):
            reg = round(_pct_regression(base_v, cand_v), 1)
            checks.append({
                "metric": label, "baseline": base_v, "candidate": cand_v,
                "regression_pct": reg, "limit_pct": th[limit_key],
                "status": "PASS" if reg <= th[limit_key] else "FAIL",
            })
        # Reported-only: p95 tail latency + peak RSS (noisy in a single process).
        for label, cand_v, base_v in (
            (f"{svc}.p95_lat", m["latency_s"]["p95"], b["latency_s"]["p95"]),
            (f"{svc}.peak_rss", m["peak_rss_mb"], b["peak_rss_mb"]),
        ):
            checks.append({
                "metric": label, "baseline": base_v, "candidate": cand_v,
                "regression_pct": round(_pct_regression(base_v, cand_v), 1),
                "status": "INFO",
            })
    return checks


# --- reporting -------------------------------------------------------------

def _render_markdown(report: dict) -> str:
    lines = [
        f"# Quality Gate — {report['name']}",
        "",
        f"- Generated: {report['timestamp']}",
        f"- Result: **{report['result']}**",
        "",
        "| Metric | Baseline | Candidate | Δ / Reg% | Limit | Status |",
        "|---|---|---|---|---|---|",
    ]
    for c in report["checks"]:
        delta = c.get("delta", c.get("regression_pct", "—"))
        limit = c.get("limit", c.get("limit_pct", "—"))
        lines.append(
            f"| {c['metric']} | {c.get('baseline', '—')} | {c.get('candidate', '—')} "
            f"| {delta} | {limit} | {c['status']} |"
        )
    return "\n".join(lines) + "\n"


def run_gate(name: str, skip_asr: bool, skip_perf: bool,
             update_baseline: bool, config_path: Optional[Path]) -> int:
    cfg = C.load_config(config_path)
    th = cfg["thresholds"]
    C.REPORT_DIR.mkdir(parents=True, exist_ok=True)
    C.BASELINE_DIR.mkdir(parents=True, exist_ok=True)

    checks: List[dict] = []
    asr_metrics: Optional[dict] = None
    perf_metrics: Optional[dict] = None

    if not skip_asr:
        logger.info("Gate: running ASR accuracy eval…")
        asr_metrics = asr_eval.evaluate(cfg, name=name)
        (C.REPORT_DIR / f"asr_{name}.json").write_text(
            json.dumps(asr_metrics, ensure_ascii=False, indent=2), encoding="utf-8")
        checks += _check_asr(asr_metrics, _load_json(ASR_BASELINE), th)

    if not skip_asr and not skip_perf:
        # Drop the eval model before the perf phase loads its own, so peak-RSS
        # numbers aren't inflated by a leftover model the GC hasn't reclaimed.
        import gc
        gc.collect()

    if not skip_perf:
        logger.info("Gate: running performance benchmark…")
        perf_metrics = perf_bench.benchmark(cfg, name=name)
        (C.REPORT_DIR / f"perf_{name}.json").write_text(
            json.dumps(perf_metrics, ensure_ascii=False, indent=2), encoding="utf-8")
        checks += _check_perf(perf_metrics, _load_json(PERF_BASELINE), th)

    failed = [c for c in checks if c["status"] == "FAIL"]
    no_base = [c for c in checks if c["status"] == "NO_BASELINE"]
    result = "FAIL" if failed else ("ESTABLISH_BASELINE" if no_base else "PASS")

    report = {"name": name, "timestamp": C.now_iso(), "result": result, "checks": checks}
    (C.REPORT_DIR / f"gate_{name}.json").write_text(
        json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")
    md = _render_markdown(report)
    (C.REPORT_DIR / f"gate_{name}.md").write_text(md, encoding="utf-8")
    print("\n" + md)

    if update_baseline:
        if asr_metrics is not None:
            ASR_BASELINE.write_text(json.dumps(asr_metrics, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"Updated baseline: {ASR_BASELINE}")
        if perf_metrics is not None:
            PERF_BASELINE.write_text(json.dumps(perf_metrics, ensure_ascii=False, indent=2), encoding="utf-8")
            print(f"Updated baseline: {PERF_BASELINE}")
        return 0

    if failed:
        print(f"\nQUALITY GATE FAILED: {len(failed)} check(s) breached threshold.")
        return 1
    if no_base:
        print("\nNo baseline present. Re-run with --update-baseline to establish one.")
        return 0
    print("\nQUALITY GATE PASSED.")
    return 0


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    ap = argparse.ArgumentParser(description="ASR/TTS quality gate (NST-116)")
    ap.add_argument("--name", default="candidate", help="label for this run")
    ap.add_argument("--skip-asr", action="store_true")
    ap.add_argument("--skip-perf", action="store_true")
    ap.add_argument("--update-baseline", action="store_true",
                    help="promote this run's metrics to the committed baseline")
    ap.add_argument("--config", default="", help="path to an alternate config.yaml")
    args = ap.parse_args()

    try:
        return run_gate(
            name=args.name, skip_asr=args.skip_asr, skip_perf=args.skip_perf,
            update_baseline=args.update_baseline,
            config_path=Path(args.config) if args.config else None,
        )
    except Exception as exc:  # surfacing run errors distinctly from gate failures
        logger.exception("Quality gate run error: %s", exc)
        return 2


if __name__ == "__main__":
    raise SystemExit(main())
