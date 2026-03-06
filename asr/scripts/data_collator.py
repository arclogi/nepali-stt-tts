# asr/scripts/data_collator.py
import torch
import librosa
from dataclasses import dataclass
from typing import Any, Dict, List, Union

@dataclass
class DataCollatorCTCWithPadding:
    """
    Data Collator for CTC models. This collator processes a batch of raw audio files
    into a format suitable for CTC training by loading the audio on-the-fly and 
    padding the features.
    """
    processor: Any

    def __call__(self, features: List[Dict[str, Union[List[int], torch.Tensor, str]]]) -> Dict[str, torch.Tensor]:
        # features is a list of dicts with "path" and "labels"
        
        input_values = []
        for feature in features:
            audio_path = feature["path"]
            # Load and resample audio manually
            audio_array, _ = librosa.load(audio_path, sr=16000)
            input_value = self.processor(audio_array, sampling_rate=16000).input_values[0]
            input_values.append({"input_values": input_value})

        # first treat the audio inputs by padding to the longest sample in the batch
        batch = self.processor.feature_extractor.pad(
            input_values,
            padding=True,
            return_tensors="pt",
        )

        # get the input length and ensure that the waveform is long enough
        batch["input_length"] = torch.tensor([len(iv["input_values"]) for iv in input_values])

        # second, process the labels by padding the labels to the longest sample in the batch
        label_features = [{"input_ids": feature["labels"]} for feature in features]
        labels_batch = self.processor.tokenizer.pad(
            label_features,
            padding=True,
            return_tensors="pt",
        )

        # replace padding with -100 to ignore padded tokens in loss calculation
        labels = labels_batch["input_ids"].masked_fill(
            labels_batch.attention_mask.ne(1), -100
        )

        batch["labels"] = labels
        return batch

