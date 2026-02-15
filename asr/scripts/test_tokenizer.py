# asr/scripts/test_tokenizer.py
import os
import json
import re
import sys

# Add the parent directory to sys.path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))

from transformers import Wav2Vec2Processor
from scripts.audio_processor import create_processor

if __name__ == "__main__":
    current_dir = os.getcwd()
    vocab_file = os.path.join(current_dir, 'asr', 'model', 'vocab.json')
    
    try:
        processor = create_processor(vocab_file)
        print("Wav2Vec2Processor and Tokenizer created successfully.")

        test_text_nepali = "हत्या, हिंसा र त्रासदीयुक्त वर्तमानहरू भोगेर १०० जना मरे । यो ॠग्वेदको पाठ हो।"
        
        nepali_chars_and_digits_and_punct = r'[\u0900-\u097F0-9\s!%.;?\\\u0964]' # Added danda \u0964
        
        normalized_test_text = test_text_nepali.lower()
        normalized_test_text = ''.join(c for c in normalized_test_text if re.match(nepali_chars_and_digits_and_punct, c))
        normalized_test_text = re.sub(r'\s+', ' ', normalized_test_text).strip()

        print(f"\nNormalized Test Text: {normalized_test_text}")

        input_ids = processor.tokenizer.encode(normalized_test_text, add_special_tokens=False)
        print(f"Encoded IDs: {input_ids}")

        # Use group_tokens=False to disable CTC grouping for round-trip testing
        decoded_text = processor.tokenizer.decode(input_ids, skip_special_tokens=True, group_tokens=False)
        print(f"Decoded Text (group_tokens=False): {decoded_text}")

        if normalized_test_text == decoded_text:
            print("\nTokenizer test PASSED: Round-trip consistency verified.")
        else:
            print("\nTokenizer test FAILED.")
            print(f"Normalized: '{normalized_test_text}'")
            print(f"Decoded:    '{decoded_text}'")
        
    except Exception as e:
        print(f"An error occurred: {e}")
