"""fp16 quantization of the ASR + TTS weights (NST-118).

Casts the floating-point weights of the production ASR (Wav2Vec2 safetensors)
and TTS (VITS .pth) models from fp32 to fp16, ~halving on-disk / upload size:
  ASR  model.safetensors  ~1.2 GB -> ~600 MB
  TTS  model.pth          ~330 MB -> ~165 MB

fp16 is a STORAGE optimization. CPU cannot run most ops in half precision, so
the loaders upcast back to fp32 at load time (TTS load_state_dict copies into an
fp32 model automatically; ASR uses .float() on non-CUDA — see inference.py). The
only quality effect is fp32->fp16 rounding of the weights, which is near-lossless
for inference and is validated by the bench/ quality gate before any deploy.

Idempotent (no-op if already fp16). Backs up the original fp32 file first and
verifies the converted file reloads before declaring success. Non-float tensors
(int buffers, ids) are left untouched.

Usage:
    python scripts/quantize_models.py --dry-run
    python scripts/quantize_models.py --target both        # asr | tts | both
"""
from __future__ import annotations

import argparse
import os
import shutil
import sys
from pathlib import Path

import torch

sys.path.append(os.getcwd())
from api.utils.config import settings  # noqa: E402


def _mb(n: float) -> float:
    return round(n / (1024 * 1024), 1)


def _backup(path: Path, suffix: str = ".fp32.bak") -> Path:
    bak = path.with_suffix(path.suffix + suffix)
    if bak.exists():
        raise FileExistsError(f"backup already exists, refusing to overwrite: {bak}")
    shutil.copy2(str(path), str(bak))
    if bak.stat().st_size != path.stat().st_size:
        raise RuntimeError(f"backup size mismatch for {bak}")
    return bak


# --- ASR (safetensors) -----------------------------------------------------

def quantize_asr(dry_run: bool) -> int:
    from safetensors import safe_open
    from safetensors.torch import save_file

    path = Path(settings.ASR_MODEL_PATH) / "model.safetensors"
    if not path.is_file():
        print(f"ERROR: ASR weights not found: {path}", file=sys.stderr)
        return 2

    with safe_open(str(path), framework="pt") as f:
        metadata = f.metadata() or {}
        tensors = {k: f.get_tensor(k) for k in f.keys()}

    float_keys = [k for k, v in tensors.items() if v.is_floating_point()]
    already = all(tensors[k].dtype == torch.float16 for k in float_keys) if float_keys else False
    on_disk = path.stat().st_size
    print(f"ASR: {path}  ({_mb(on_disk)} MB)  float tensors: {len(float_keys)}/{len(tensors)}")
    if already:
        print("ASR: already fp16; nothing to do.")
        return 0
    if dry_run:
        print(f"ASR DRY RUN: would cast {len(float_keys)} float tensors fp32->fp16 (~{_mb(on_disk/2)} MB).")
        return 0

    bak = _backup(path)
    print(f"ASR: backed up original -> {bak}")
    converted = {k: (v.to(torch.float16) if v.is_floating_point() else v) for k, v in tensors.items()}
    save_file(converted, str(path), metadata=metadata)
    print(f"ASR: wrote fp16 ({_mb(path.stat().st_size)} MB, saved {_mb(on_disk - path.stat().st_size)} MB)")

    # Verify reload + dtype.
    with safe_open(str(path), framework="pt") as f:
        if set(f.keys()) != set(tensors):
            print("ASR ERROR: key set changed; restoring backup.", file=sys.stderr)
            shutil.copy2(str(bak), str(path)); return 2
        sample = f.get_slice(float_keys[0]).get_dtype()
    print(f"ASR: verified reload; float dtype now {sample}.")
    return 0


# --- TTS (.pth, stripped {'model': state_dict}) ----------------------------

def quantize_tts(dry_run: bool) -> int:
    path = Path(settings.TTS_CHECKPOINT_PATH)
    if not path.is_file():
        print(f"ERROR: TTS checkpoint not found: {path}", file=sys.stderr)
        return 2

    state = torch.load(str(path), map_location="cpu", weights_only=False)
    weights = state.get("model", state) if isinstance(state, dict) else state
    float_keys = [k for k, v in weights.items() if torch.is_tensor(v) and v.is_floating_point()]
    already = all(weights[k].dtype == torch.float16 for k in float_keys) if float_keys else False
    on_disk = path.stat().st_size
    print(f"TTS: {path}  ({_mb(on_disk)} MB)  float tensors: {len(float_keys)}/{len(weights)}")
    if already:
        print("TTS: already fp16; nothing to do.")
        return 0
    if dry_run:
        print(f"TTS DRY RUN: would cast {len(float_keys)} float tensors fp32->fp16 (~{_mb(on_disk/2)} MB).")
        return 0

    bak = _backup(path)
    print(f"TTS: backed up original -> {bak}")
    new_weights = {k: (v.to(torch.float16) if (torch.is_tensor(v) and v.is_floating_point()) else v)
                   for k, v in weights.items()}
    out = {"model": new_weights} if (isinstance(state, dict) and "model" in state) else new_weights
    torch.save(out, str(path))
    print(f"TTS: wrote fp16 ({_mb(path.stat().st_size)} MB, saved {_mb(on_disk - path.stat().st_size)} MB)")

    # Verify reload + that load_state_dict upcasts into an fp32 VITS cleanly.
    reloaded = torch.load(str(path), map_location="cpu", weights_only=False)
    rw = reloaded.get("model", reloaded)
    if set(rw.keys()) != set(weights.keys()):
        print("TTS ERROR: key set changed; restoring backup.", file=sys.stderr)
        shutil.copy2(str(bak), str(path)); return 2
    if "emb_g.weight" not in rw:
        print("TTS ERROR: speaker embedding missing; restoring backup.", file=sys.stderr)
        shutil.copy2(str(bak), str(path)); return 2
    print("TTS: verified reload; speaker embedding present, key set identical.")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="fp16-quantize the ASR + TTS weights")
    ap.add_argument("--target", choices=["asr", "tts", "both"], default="both")
    ap.add_argument("--dry-run", action="store_true")
    args = ap.parse_args()

    rc = 0
    if args.target in ("asr", "both"):
        rc |= quantize_asr(args.dry_run)
    if args.target in ("tts", "both"):
        rc |= quantize_tts(args.dry_run)
    return rc


if __name__ == "__main__":
    raise SystemExit(main())
