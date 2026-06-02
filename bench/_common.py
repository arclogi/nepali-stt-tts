"""Shared helpers for the quality-gate benchmarks (paths, config, stats, RSS)."""
from __future__ import annotations

import os
import sys
import time
from pathlib import Path
from typing import Dict, List, Optional, Tuple

import numpy as np

PROJECT_ROOT = Path(__file__).resolve().parent.parent
BENCH_DIR = PROJECT_ROOT / "bench"
BASELINE_DIR = BENCH_DIR / "baselines"
REPORT_DIR = BENCH_DIR / "reports"


def ensure_import_paths() -> None:
    """Put the project root and the standalone ASR package on sys.path.

    The standalone library uses bare imports (``from common import ...``), so
    ``asr/inference`` must be importable directly — this mirrors what
    ``api/ml/providers/wav2vec2.py`` does before ``from asr.inference import ASR``.
    """
    for p in (str(PROJECT_ROOT), str(PROJECT_ROOT / "asr" / "inference")):
        if p not in sys.path:
            sys.path.insert(0, p)


def load_config(path: Optional[Path] = None) -> dict:
    import yaml
    cfg_path = path or (BENCH_DIR / "config.yaml")
    with open(cfg_path, "r", encoding="utf-8") as f:
        return yaml.safe_load(f)


def resolve(path_str: str) -> Path:
    """Resolve a config path (relative to the project root) to an absolute Path."""
    p = Path(path_str)
    return p if p.is_absolute() else (PROJECT_ROOT / p)


def audio_path_for(utt_id: str, data_root: Path, ext: str) -> Path:
    """Map an utterance id to its audio file: <data_root>/<id[:2]>/<id><ext>."""
    return data_root / utt_id[:2] / f"{utt_id}{ext}"


def read_refs(refs_path: Path) -> List[Tuple[str, str, str]]:
    """Read the frozen regression set as a list of (utt_id, speaker, text)."""
    rows: List[Tuple[str, str, str]] = []
    with open(refs_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\n")
            if not line or line.startswith("#"):
                continue
            parts = line.split("\t")
            if len(parts) < 3:
                continue
            rows.append((parts[0], parts[1], parts[2]))
    return rows


def percentiles(samples: List[float]) -> Dict[str, float]:
    """Median / p95 / mean / min / max for a list of latency samples (seconds)."""
    if not samples:
        return {"p50": 0.0, "p95": 0.0, "mean": 0.0, "min": 0.0, "max": 0.0}
    arr = np.asarray(samples, dtype=np.float64)
    return {
        "p50": float(np.percentile(arr, 50)),
        "p95": float(np.percentile(arr, 95)),
        "mean": float(arr.mean()),
        "min": float(arr.min()),
        "max": float(arr.max()),
    }


class PeakRSS:
    """Track peak resident-set-size (bytes) sampled across a benchmark run.

    ``/usr/bin/time -v`` reports this on Linux but is absent on macOS; psutil is
    portable across the dev Mac and the production VM.
    """

    def __init__(self) -> None:
        import psutil
        self._proc = psutil.Process(os.getpid())
        self.peak = self._proc.memory_info().rss

    def sample(self) -> int:
        rss = self._proc.memory_info().rss
        if rss > self.peak:
            self.peak = rss
        return self.peak


def now_iso() -> str:
    return time.strftime("%Y-%m-%dT%H:%M:%S", time.localtime())


def mb(num_bytes: float) -> float:
    return round(num_bytes / (1024 * 1024), 1)
