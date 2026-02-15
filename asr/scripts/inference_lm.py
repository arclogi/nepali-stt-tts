# asr/scripts/inference_lm.py
import os
import torch
import librosa
import argparse
import json
import numpy as np
from transformers import Wav2Vec2ForCTC
from pyctcdecode import build_ctcdecoder
import jiwer # Import jiwer for WER calculation

# Import create_processor from audio_processor.py
from asr.scripts.audio_processor import create_processor

def calculate_wer(reference, hypothesis):
    """
    Calculates the Word Error Rate (WER) between a reference and a hypothesis.
    
    Args:
        reference (str): The true transcription.
        hypothesis (str): The model's predicted transcription.
        
    Returns:
        float: The Word Error Rate.
    """
    error = jiwer.wer(reference, hypothesis)
    return error

def load_unigrams(corpus_path):
    print("Loading unigrams from corpus...")
    unigrams = set()
    with open(corpus_path, "r", encoding="utf-8") as f:
        for line in f:
            words = line.strip().split()
            unigrams.update(words)
    return sorted(list(unigrams))


def main():
    parser = argparse.ArgumentParser(description="Inference script with LM-boosted decoding")
    parser.add_argument("--audio", type=str, required=True, help="Path to audio file or directory")
    parser.add_argument("--model_path", type=str, default="asr/model/trained_model", help="Path to trained model")
    parser.add_argument("--vocab_path", type=str, default="asr/model/vocab.json", help="Path to vocabulary file")
    parser.add_argument("--corpus", type=str, default="asr/dataset/lm_corpus.txt", help="Path to text corpus for unigrams")
    parser.add_argument("--lm_path", type=str, default="asr/model/lm_5gram.arpa", help="Path to KenLM model (arpa or binary)")
    parser.add_argument("--output", type=str, default="asr/inference_results_lm.txt", help="Path to save transcriptions")
    parser.add_argument("--alpha", type=float, default=0.5, help="LM weight")
    parser.add_argument("--beta", type=float, default=1.0, help="Word weight")
    parser.add_argument("--hotword_weight", type=float, default=10.0, help="Weight for hotwords")
    parser.add_argument("--beam_width", type=int, default=100, help="Beam width for decoding")
    parser.add_argument("--reference_text", type=str, default=None, help="Reference text for WER calculation")
    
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

    # Prepare labels for pyctcdecode
    vocab_dict = processor.tokenizer.get_vocab()
    
    pyctcdecode_labels = [""] * model.config.vocab_size 

    for token_str, token_id in vocab_dict.items():
        if token_id >= model.config.vocab_size:
            continue
            
        if token_id == processor.tokenizer.pad_token_id:
            pyctcdecode_labels[token_id] = ""
        elif token_str == "|":
            pyctcdecode_labels[token_id] = " "
        else:
            pyctcdecode_labels[token_id] = token_str

    print(f"Processor vocabulary size: {model.config.vocab_size}")
    print(f"pyctcdecode labels size: {len(pyctcdecode_labels)}")
    
    # Load unigrams for boosted decoding
    unigrams = load_unigrams(args.corpus)
    print(f"Loaded {len(unigrams)} unique words for dictionary boosting.")

    # Hotwords list (words from the poem)
    hotwords = [
        "हत्या", "हिंसा", "त्रासदीयुक्त", "वर्तमानहरू", "भोगेर",
        "युद्ध", "रक्तपात", "आर्तनादहरू", "खेपेर",
        "थाकेको", "आतङ्कित", "विश्वप्राङ्गणमा",
        "आजित", "भएर", "अत्यासलाग्दो", "बिपनासित",
        "सपनामा", "राहतको", "परिवेश", "भेटिए", "हुने",
        "बिपनालोकको", "निराशा", "मेटिए", "हुने"
    ]

    # Build decoder
    decoder = build_ctcdecoder(
        pyctcdecode_labels, 
        kenlm_model_path=args.lm_path,
        unigrams=unigrams,
        alpha=args.alpha,
        beta=args.beta
    )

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
                    logits = model(inputs.input_values.to(device)).logits[0].cpu().numpy()
                
                # Decode with pyctcdecode
                text = decoder.decode(logits, hotwords=hotwords, hotword_weight=args.hotword_weight, beam_width=args.beam_width)
                
                f.write(f"{path}\t{text}\n")
                print(f"Result: {text}")

                if args.reference_text:
                    wer = calculate_wer(args.reference_text, text)
                    print(f"Word Error Rate (WER): {wer:.2f}")

            except Exception as e:
                print(f"Error transcribing {path}: {e}")

    print(f"Transcriptions saved to {args.output}")

if __name__ == "__main__":
    main()