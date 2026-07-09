"""NST-117 D1 — strip optimizer/scaler/training state from the VITS checkpoint.

The production checkpoint ``tts/model/vits_nepali_multispeaker/model.pth`` ships
as a full *training* checkpoint: {config, model, optimizer, scaler, step, epoch,
date, model_loss}. Inference only ever reads the ``model`` key
(``api/ml/providers/vits.py``: ``state.get("model", state)``), so the optimizer
state — two Adam optimizers (GAN generator + discriminator), ~691 MB — and the
scaler/epoch metadata are loaded into RAM for nothing.

This one-off migration re-saves the checkpoint as ``{"model": <weights>}`` only
(~346 MB), backing up the original full checkpoint first (needed ONLY to resume
training, never for inference). The model tensors are bit-identical, so there is
zero inference-quality impact. Idempotent: a no-op if already stripped.

Usage:
    python scripts/strip_vits_checkpoint.py                 # strip the default checkpoint
    python scripts/strip_vits_checkpoint.py --dry-run       # report sizes, change nothing
    python scripts/strip_vits_checkpoint.py --checkpoint PATH --backup PATH

Run ONCE locally; the result must be copied to the VM separately (the deploy
rsync excludes tts/model). Keep the backup off the deployed box to reclaim disk.
"""
from __future__ import annotations

import argparse
import os
import sys
from pathlib import Path

import torch

sys.path.append(os.getcwd())
from api.utils.config import settings  # noqa: E402

# Keys that exist only to resume training — dropped for an inference-only file.
_TRAINING_KEYS = ("optimizer", "scaler", "step", "epoch", "date", "model_loss", "config")


def _mb(num_bytes: float) -> float:
    return round(num_bytes / (1024 * 1024), 1)


def _tensor_bytes(obj) -> int:
    """Rough resident size of the tensors reachable in a state_dict-like object."""
    total = 0
    if isinstance(obj, dict):
        for v in obj.values():
            total += _tensor_bytes(v)
    elif isinstance(obj, (list, tuple)):
        for v in obj:
            total += _tensor_bytes(v)
    elif torch.is_tensor(obj):
        total += obj.numel() * obj.element_size()
    return total


def main() -> int:
    ap = argparse.ArgumentParser(description="Strip training state from the VITS checkpoint (NST-117 D1)")
    ap.add_argument("--checkpoint", default=settings.TTS_CHECKPOINT_PATH)
    ap.add_argument("--backup", default="", help="backup path for the original (default: <ckpt>.full.bak)")
    ap.add_argument("--dry-run", action="store_true", help="report only; do not modify anything")
    args = ap.parse_args()

    ckpt = Path(args.checkpoint)
    if not ckpt.is_file():
        print(f"ERROR: checkpoint not found: {ckpt}", file=sys.stderr)
        return 2

    on_disk = ckpt.stat().st_size
    print(f"Checkpoint: {ckpt}  ({_mb(on_disk)} MB on disk)")
    state = torch.load(str(ckpt), map_location="cpu", weights_only=False)

    if not isinstance(state, dict) or "model" not in state:
        # Already a raw state_dict (no envelope) → nothing to strip.
        print("Checkpoint is a raw state_dict (no training envelope); already minimal. No action.")
        return 0

    present_training = [k for k in _TRAINING_KEYS if k in state]
    if not present_training:
        print("Checkpoint already contains only model weights; nothing to strip.")
        return 0

    model_bytes = _tensor_bytes(state["model"])
    strip_bytes = sum(_tensor_bytes(state[k]) for k in present_training)
    print(f"  model weights : {_mb(model_bytes)} MB (kept)")
    print(f"  training state: {_mb(strip_bytes)} MB across {present_training} (to drop)")

    if args.dry_run:
        print(f"DRY RUN: would write model-only checkpoint (~{_mb(model_bytes)} MB) and back up the original.")
        return 0

    backup = Path(args.backup) if args.backup else ckpt.with_suffix(ckpt.suffix + ".full.bak")
    if backup.exists():
        print(f"ERROR: backup already exists, refusing to overwrite: {backup}", file=sys.stderr)
        return 2

    # 1. Back up the original full training checkpoint (verify the copy).
    print(f"Backing up original → {backup}")
    import shutil
    shutil.copy2(str(ckpt), str(backup))
    if backup.stat().st_size != on_disk:
        print("ERROR: backup size mismatch; aborting before any change to the checkpoint.", file=sys.stderr)
        return 2

    # 2. Write the slimmed checkpoint (envelope preserved → loader unchanged).
    slim = {"model": state["model"]}
    print("Writing model-only checkpoint…")
    torch.save(slim, str(ckpt))
    new_size = ckpt.stat().st_size
    print(f"  new size: {_mb(new_size)} MB  (saved {_mb(on_disk - new_size)} MB)")

    # 3. Verify the slimmed file reloads exactly as the provider would consume it.
    reloaded = torch.load(str(ckpt), map_location="cpu", weights_only=False)
    weights = reloaded.get("model", reloaded)  # mirrors vits.py: state.get("model", state)
    if "emb_g.weight" not in weights:
        print("ERROR: speaker embedding 'emb_g.weight' missing after strip; restoring from backup.", file=sys.stderr)
        shutil.copy2(str(backup), str(ckpt))
        return 2
    if set(weights.keys()) != set(state["model"].keys()):
        print("ERROR: weight key set changed after strip; restoring from backup.", file=sys.stderr)
        shutil.copy2(str(backup), str(ckpt))
        return 2

    print("Verified: slimmed checkpoint loads and key set is identical to the original model weights.")
    print(f"Done. Original full checkpoint preserved at {backup} (move it off the deployed box to reclaim disk).")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
