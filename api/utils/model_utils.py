import os
import re
from pathlib import Path
import logging

logger = logging.getLogger(__name__)

def get_latest_checkpoint(model_dir: str) -> str:
    """
    Scans the given directory for VITS checkpoints and returns the best available.
    Priority order:
    1. best_model.pth (most stable, validated)
    2. best_model_*.pth (validated checkpoints)
    3. checkpoint_*.pth (training checkpoints - may be unstable)
    """
    path = Path(model_dir)
    if not path.exists():
        logger.warning(f"Model directory not found: {model_dir}")
        return str(path / "best_model.pth")

    # First priority: best_model.pth
    best_model = path / "best_model.pth"
    if best_model.exists():
        logger.info(f"Using best_model.pth (most stable)")
        return str(best_model)

    # Second priority: best_model_*.pth files
    best_models = list(path.glob("best_model_*.pth"))
    if best_models:
        # Get the one with highest step count
        pattern = re.compile(r"best_model_(\d+)\.pth")
        validated = []
        for f in best_models:
            match = pattern.match(f.name)
            if match:
                step = int(match.group(1))
                validated.append((step, str(f)))
        if validated:
            validated.sort(key=lambda x: x[0], reverse=True)
            logger.info(f"Using validated checkpoint: {validated[0][1]}")
            return validated[0][1]

    # Third priority: any checkpoint_*.pth
    checkpoints = []
    pattern = re.compile(r"checkpoint_(\d+)\.pth")
    for file in path.glob("checkpoint_*.pth"):
        match = pattern.match(file.name)
        if match:
            step = int(match.group(1))
            checkpoints.append((step, str(file)))
    
    if checkpoints:
        checkpoints.sort(key=lambda x: x[0], reverse=True)
        latest = checkpoints[0][1]
        logger.info(f"Using training checkpoint (unvalidated): {latest}")
        return latest

    # Fallback
    logger.warning(f"No valid checkpoints found in {model_dir}, using best_model.pth")
    return str(path / "best_model.pth")
