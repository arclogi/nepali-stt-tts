"""NST-116 D3 — performance & resource benchmark for ASR and TTS.

Captures median/p95 latency, real-time factor (RTF), throughput, and peak RSS
for each service. Uses ``psutil`` for peak memory (portable across macOS and the
Linux VM, unlike ``/usr/bin/time -v``). TTS *timing* is benchmarked here; TTS
*quality* (MCD) is D2 and out of scope for this pass.

Run standalone:  python -m bench.perf_bench --name candidate
"""
from __future__ import annotations

import argparse
import io
import json
import logging
import time
import wave
from pathlib import Path
from typing import Dict, List, Optional

from bench import _common as C

logger = logging.getLogger("bench.perf")


def _bench_asr(cfg: dict) -> Optional[Dict]:
    a, p = cfg["asr"], cfg["perf"]
    model_dir = C.resolve(a["model_dir"])
    if not (model_dir / "model.safetensors").is_file():
        logger.warning("perf: ASR weights missing at %s; skipping ASR perf.", model_dir)
        return None

    C.ensure_import_paths()
    from asr.inference import ASR  # noqa: E402

    data_root = C.resolve(a["data_root"])
    ext = a.get("audio_ext", ".flac")
    rows = C.read_refs(C.resolve(a["refs"]))
    clips: List[Path] = []
    for utt_id, _spk, _text in rows:
        clip = C.audio_path_for(utt_id, data_root, ext)
        if clip.is_file():
            clips.append(clip)
        if len(clips) >= int(p["asr"].get("max_clips", 10)):
            break
    if not clips:
        logger.warning("perf: no ASR audio clips available; skipping ASR perf.")
        return None

    lm = C.resolve(a["lm_binary"])
    lm = lm if lm.exists() else (lm.with_suffix(".arpa") if lm.with_suffix(".arpa").exists() else None)
    device = p.get("device", "cpu")
    asr = ASR.load(str(model_dir), device=device, lm_binary=str(lm) if lm else None)

    iters = int(p["asr"]["iterations"])
    warmup = int(p["asr"]["warmup"])
    rss = C.PeakRSS()
    latencies: List[float] = []
    rtfs: List[float] = []
    audio_secs = 0.0

    total = warmup + iters
    for i in range(total):
        clip = clips[i % len(clips)]
        t0 = time.time()
        result = asr.transcribe(str(clip))
        dt = time.time() - t0
        rss.sample()
        if i >= warmup:
            latencies.append(dt)
            rtfs.append(result.rtf)
            audio_secs += result.duration_s

    lat = C.percentiles(latencies)
    return {
        "service": "asr",
        "device": device,
        "iterations": iters,
        "latency_s": {k: round(v, 4) for k, v in lat.items()},
        "rtf_mean": round(sum(rtfs) / len(rtfs), 4) if rtfs else 0.0,
        "throughput_audio_x": round(audio_secs / sum(latencies), 3) if latencies else 0.0,
        "peak_rss_mb": C.mb(rss.peak),
    }


def _wav_duration(wav_bytes: bytes) -> float:
    with wave.open(io.BytesIO(wav_bytes), "rb") as w:
        frames, rate = w.getnframes(), w.getframerate()
    return frames / rate if rate else 0.0


def _bench_tts(cfg: dict) -> Optional[Dict]:
    from api.utils.config import settings
    p = cfg["perf"]
    tts_cfg = cfg.get("tts", {})

    checkpoint = tts_cfg.get("checkpoint") or settings.TTS_CHECKPOINT_PATH
    config_path = tts_cfg.get("config") or settings.TTS_CONFIG_PATH
    if not (Path(checkpoint).is_file() and Path(config_path).is_file()):
        logger.warning("perf: TTS weights/config missing; skipping TTS perf.")
        return None

    from api.ml.providers.vits import VITSProvider
    device = p.get("device", "cpu")
    provider = VITSProvider()
    provider.load({"model_path": checkpoint, "config_path": config_path, "device": device})

    voices = p["tts"]["voices"]
    sentence = p["tts"]["sentence"]
    iters = int(p["tts"]["iterations"])
    warmup = int(p["tts"]["warmup"])
    rss = C.PeakRSS()
    latencies: List[float] = []
    rtfs: List[float] = []

    total = warmup + iters
    for i in range(total):
        voice = voices[i % len(voices)]
        t0 = time.time()
        out = provider.infer(sentence, voice=voice)
        dt = time.time() - t0
        rss.sample()
        if out.get("error"):
            logger.warning("perf: TTS synth error on voice %s: %s", voice, out["error"])
            continue
        if i >= warmup:
            latencies.append(dt)
            dur = _wav_duration(out["audio_content"]) if out.get("audio_content") else 0.0
            if dur > 0:
                rtfs.append(dt / dur)

    if not latencies:
        logger.warning("perf: no successful TTS syntheses; skipping TTS perf.")
        return None

    lat = C.percentiles(latencies)
    return {
        "service": "tts",
        "device": device,
        "iterations": len(latencies),
        "voices": voices,
        "latency_s": {k: round(v, 4) for k, v in lat.items()},
        "rtf_mean": round(sum(rtfs) / len(rtfs), 4) if rtfs else 0.0,
        "throughput_synth_per_s": round(len(latencies) / sum(latencies), 3),
        "peak_rss_mb": C.mb(rss.peak),
    }


def benchmark(config: Optional[dict] = None, name: str = "candidate") -> Dict:
    cfg = config or C.load_config()
    services = {}
    asr = _bench_asr(cfg)
    if asr:
        services["asr"] = asr
    tts = _bench_tts(cfg)
    if tts:
        services["tts"] = tts
    if not services:
        raise RuntimeError("perf: neither ASR nor TTS could be benchmarked (artifacts missing).")
    return {"kind": "performance", "name": name, "timestamp": C.now_iso(), "services": services}


def main() -> int:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    ap = argparse.ArgumentParser(description="Performance/resource benchmark (NST-116 D3)")
    ap.add_argument("--name", default="candidate")
    ap.add_argument("--out", default="")
    args = ap.parse_args()

    metrics = benchmark(name=args.name)
    out = Path(args.out) if args.out else (C.REPORT_DIR / f"perf_{args.name}.json")
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(json.dumps(metrics, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Wrote {out}")
    for svc, m in metrics["services"].items():
        print(f"  {svc}: p50={m['latency_s']['p50']}s p95={m['latency_s']['p95']}s "
              f"rtf={m['rtf_mean']} rss={m['peak_rss_mb']}MB")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
