# Quality Gate & Regression Benchmarks (NST-116)

A single command runs the ASR accuracy regression (D1) and the performance /
resource benchmark (D3), diffs the results against committed baselines, and
fails on any threshold breach. TTS *quality* regression (D2: MCD / listening)
is not implemented yet.

## Run

```bash
# from project root, in the Python 3.10 env that runs the app (conda ASR / .venv)
python -m bench.quality_gate --name my-change        # evaluate + gate
python -m bench.quality_gate --update-baseline       # establish/refresh baseline
python -m bench.quality_gate --skip-perf             # ASR accuracy only
python -m bench.asr_eval --name foo                  # ASR eval in isolation
python -m bench.perf_bench --name foo                # perf bench in isolation
```

Exit codes: `0` pass (or baseline established), `1` threshold breach, `2` run error.

## What it measures

| Gate | Metrics | Threshold (see `config.yaml`) |
|---|---|---|
| ASR accuracy (D1) | corpus WER, CER over `refs.tsv` | ΔWER ≤ +0.3 pp, ΔCER ≤ +0.3 pp |
| Performance (D3) | **p50 latency, RTF** (gated); p95 latency, peak RSS, throughput (reported) — ASR + TTS | ≤ +30% regression |

Latency is gated on the **median (p50)**, which is stable run-to-run; the p95
tail and peak RSS are captured and shown but **not** gated, because in a single
combined process they're too noisy (GC timing, ASR+TTS sharing one address
space) to fail a build on. Reliable RSS gating would need per-service subprocess
isolation — tracked as future work.

## Files

- `config.yaml` — paths, thresholds, iteration counts (edit here).
- `refs.tsv` — **frozen** 50-utterance ASR regression set. Carved from
  `filtered.tsv`; **overlaps training data**, so it detects *deltas* between
  builds rather than serving as a held-out accuracy benchmark. Audio is read
  from the gitignored `data/<id[:2]>/<id>.flac`.
- `baselines/*.json` — committed baseline metrics (versioned for trend tracking).
- `reports/` — per-run JSON + Markdown reports (gitignored).

## Requirements

Needs the ASR weights (`asr/model/...`), KenLM artifact, the TTS checkpoint
(`tts/model/...`), and the local `data/` audio. None are in git — that's why the
GitHub Actions workflow (`.github/workflows/quality-gate.yml`) is a disabled
`workflow_dispatch` stub meant for a self-hosted runner with the artifacts
mounted. In practice the gate runs locally or on the VM.
