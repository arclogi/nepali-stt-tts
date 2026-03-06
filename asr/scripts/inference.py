# asr/scripts/inference.py
import os
import torch
import librosa
import argparse
import json
import numpy as np
from transformers import Wav2Vec2ForCTC
# Import create_processor from audio_processor.py
from asr.scripts.audio_processor import create_processor


def main():
    parser = argparse.ArgumentParser(description="Basic Wav2Vec2 CTC Inference Script")
    parser.add_argument("--audio", type=str, required=True, help="Path to audio file or directory")
    parser.add_argument("--model_path", type=str, default="asr/model/trained_model", help="Path to trained model")
    parser.add_argument("--vocab_path", type=str, default="asr/model/vocab.json", help="Path to vocabulary file")
    parser.add_argument("--output", type=str, default="asr/inference_results_greedy.txt", help="Path to save transcriptions")
    
    args = parser.parse_args()
    os.makedirs(os.path.dirname(args.output), exist_ok=True)

    # Device selection
    device = torch.device("mps" if torch.backends.mps.is_available() else "cuda" if torch.cuda.is_available() else "cpu")
    print(f"Using device: {device}")

    # Load processor and model
    print(f"Loading processor from {args.vocab_path}...")
    processor = create_processor(args.vocab_path) # Use the helper function
    print(f"Loading model from {args.model_path}...")
    model = Wav2Vec2ForCTC.from_pretrained(args.model_path).to(device)
    model.eval()

    audio_paths = []
    if os.path.isdir(args.audio):
        for root, _, files in os.walk(args.audio):
            for file in files:
                if file.endswith((".flac", ".wav", ".mp3", ".m4a")):
                    audio_paths.append(os.path.join(root, file))
    else:
        audio_paths = [args.audio]

    print(f"Found {len(audio_paths)} audio files.")
    
    with open(args.output, "w", encoding="utf-8") as f:
        for path in audio_paths:
            print(f"Transcribing {path}...")
            try:
                speech_array, sr = librosa.load(path, sr=16000)
                if sr != 16000:
                    speech_array = librosa.resample(speech_array, orig_sr=sr, target_sr=16000)

                inputs = processor(speech_array, sampling_rate=16000, return_tensors="pt", padding=True)
                
                with torch.no_grad():
                    logits = model(inputs.input_values.to(device)).logits
                
                predicted_ids = torch.argmax(logits, dim=-1)
                transcription = processor.batch_decode(predicted_ids)[0]
                
                f.write(f"{path}\t{transcription}\n")
                print(f"Result: {transcription}")
            except Exception as e:
                print(f"Error transcribing {path}: {e}")

    print(f"Transcriptions saved to {args.output}")

if __name__ == "__main__":
    main()