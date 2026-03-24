import abc
import logging
import torch
from typing import Any, Dict

logger = logging.getLogger(__name__)


def get_optimal_device() -> torch.device:
    """Selects the best available hardware device."""
    if torch.cuda.is_available():
        logger.info("Hardware Selection: CUDA GPU detected.")
        return torch.device("cuda")
    elif torch.backends.mps.is_available() and torch.backends.mps.is_built():
        logger.info("Hardware Selection: Apple Silicon MPS detected.")
        return torch.device("mps")
    else:
        logger.info("Hardware Selection: CPU fallback.")
        return torch.device("cpu")


def clear_device_cache():
    """Clears GPU/MPS memory to prevent OOM errors during hot-swaps."""
    if torch.cuda.is_available():
        torch.cuda.empty_cache()
    elif torch.backends.mps.is_available() and torch.backends.mps.is_built():
        torch.mps.empty_cache()
    import gc
    gc.collect()


class ASRProvider(abc.ABC):
    def __init__(self):
        self.model_id = None

    @abc.abstractmethod
    def load(self, config: Dict[str, Any]) -> None:
        """Loads the model into memory based on config."""
        pass

    @abc.abstractmethod
    def infer(self, audio: bytes) -> Dict[str, Any]:
        """Performs inference on audio bytes."""
        pass

    @abc.abstractmethod
    def train(self, config: Dict[str, Any]) -> None:
        """Initiates training loop."""
        pass

    @abc.abstractmethod
    def unload(self) -> None:
        """Unloads the model and frees memory."""
        pass


class TTSProvider(abc.ABC):
    def __init__(self):
        self.model_id = None

    @abc.abstractmethod
    def load(self, config: Dict[str, Any]) -> None:
        """Loads the model into memory based on config."""
        pass

    @abc.abstractmethod
    def infer(self, text: str, **kwargs) -> Dict[str, Any]:
        """Performs inference on text."""
        pass

    @abc.abstractmethod
    def train(self, config: Dict[str, Any]) -> None:
        """Initiates training loop."""
        pass

    @abc.abstractmethod
    def unload(self) -> None:
        """Unloads the model and frees memory."""
        pass
