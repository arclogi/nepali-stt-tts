"""NST-116 — ASR/TTS quality-gate & regression-benchmark framework.

A single entrypoint (``python -m bench.quality_gate``) runs the ASR accuracy
regression (D1) and the performance/resource benchmark (D3), diffs the results
against committed baselines under ``bench/baselines/``, and exits non-zero when
any configured threshold is breached. TTS *quality* regression (D2: MCD /
listening) is intentionally out of scope for this pass and lands later.
"""
