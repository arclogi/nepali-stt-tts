# asr/scripts/audio_processor.py
import json
import os
from transformers import Wav2Vec2Processor, Wav2Vec2FeatureExtractor, Wav2Vec2CTCTokenizer

def create_processor(vocab_path):
    """
    Creates a Wav2Vec2Processor from a custom vocabulary JSON file.
    """
    # 1. Instantiate the tokenizer
    # Wav2Vec2CTCTokenizer can take the path to vocab.json directly
    tokenizer = Wav2Vec2CTCTokenizer(
        vocab_path, 
        unk_token="[UNK]", 
        pad_token="[PAD]", 
        word_delimiter_token="|",
        bos_token="<s>",
        eos_token="</s>"
    )

    # 2. Instantiate the feature extractor
    feature_extractor = Wav2Vec2FeatureExtractor(
        feature_size=1, 
        sampling_rate=16000, 
        padding_value=0.0, 
        do_normalize=True, 
        return_attention_mask=True
    )

    # 3. Combine into a processor
    processor = Wav2Vec2Processor(feature_extractor=feature_extractor, tokenizer=tokenizer)

    return processor

if __name__ == "__main__":
    current_dir = os.getcwd()
    vocab_file = os.path.join(current_dir, 'asr', 'model', 'vocab.json')
    
    processor = create_processor(vocab_file)
    print("Wav2Vec2Processor created successfully using Wav2Vec2CTCTokenizer.")
