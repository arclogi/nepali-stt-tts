"""Evaluate fine-tuned model on the test set with greedy and (optionally) KenLM decoding.

Reports WER and CER. Reads the LM artifact path from configs/training_config.yaml
(currently lm/nepali_4gram_unpruned.arpa). KenLM decoding is skipped automatically
if the artifact is missing.
"""
from __future__ import annotations

import json
import sys
from pathlib import Path

import numpy as np
import torch
from datasets import Audio, load_dataset
from jiwer import cer as compute_cer
from jiwer import wer as compute_wer
from tqdm import tqdm
from transformers import Wav2Vec2ForCTC, Wav2Vec2Processor

sys.path.insert(0, str(Path(__file__).resolve().parent))
from common import load_config, project_path


def greedy_decode(processor: Wav2Vec2Processor, logits: np.ndarray) -> str:
    pred_ids = np.argmax(logits, axis=-1)
    return processor.batch_decode(pred_ids[None, :])[0]


def _load_unigrams_utf8(arpa_path: Path) -> list:
    """Read \\1-grams: section as utf-8 (works around pyctcdecode's cp1252 default on Windows)."""
    unigrams: list = []
    in_unigrams = False
    with open(arpa_path, "r", encoding="utf-8") as f:
        for line in f:
            line = line.strip()
            if line == "\\1-grams:":
                in_unigrams = True
                continue
            if in_unigrams:
                if not line or line.startswith("\\"):
                    break
                parts = line.split("\t")
                if len(parts) >= 2:
                    unigrams.append(parts[1])
    return unigrams


def build_lm_decoder(processor: Wav2Vec2Processor, lm_path: Path, lm_cfg: dict):
    """Return a pyctcdecode BeamSearchDecoderCTC, or None if pyctcdecode/kenlm unavailable."""
    try:
        from pyctcdecode import build_ctcdecoder
    except ImportError:
        print("[eval] pyctcdecode not installed; skipping LM decoding")
        return None
    if not lm_path.exists():
        print(f"[eval] {lm_path} not found; skipping LM decoding")
        return None
    vocab_dict = processor.tokenizer.get_vocab()
    sorted_vocab = [tok for tok, _ in sorted(vocab_dict.items(), key=lambda kv: kv[1])]
    # pyctcdecode wants the blank/pad token as empty string and word-delimiter as ' '
    labels = []
    for tok in sorted_vocab:
        if tok == processor.tokenizer.pad_token:
            labels.append("")
        elif tok == processor.tokenizer.word_delimiter_token:
            labels.append(" ")
        else:
            labels.append(tok)
    kwargs = {
        "kenlm_model_path": str(lm_path),
        "alpha": lm_cfg.get("lm_alpha", 0.5),
        "beta": lm_cfg.get("lm_beta", 0.5),
    }
    if lm_path.suffix == ".arpa":
        kwargs["unigrams"] = _load_unigrams_utf8(lm_path)
    return build_ctcdecoder(labels, **kwargs)


def main() -> None:
    cfg = load_config()
    paths = cfg["paths"]
    data_cfg = cfg["data"]
    lm_cfg = cfg["lm"]

    final_dir = project_path(paths["final_model"])
    test_jsonl = project_path(paths["processed_data"]) / "test.jsonl"
    if not final_dir.exists():
        raise FileNotFoundError(f"Final model dir missing: {final_dir}")
    if not test_jsonl.exists():
        raise FileNotFoundError(f"Test set missing: {test_jsonl}")

    device = "cuda" if torch.cuda.is_available() else "cpu"
    print(f"[eval] device={device}")

    processor = Wav2Vec2Processor.from_pretrained(str(final_dir))
    model = Wav2Vec2ForCTC.from_pretrained(str(final_dir)).to(device)
    model.eval()

    ds = load_dataset("json", data_files={"test": str(test_jsonl)})["test"]
    ds = ds.cast_column("audio", Audio(sampling_rate=data_cfg["sample_rate"]))

    # Prefer .arpa so pyctcdecode can auto-extract unigrams (better beam search);
    # fall back to .bin if only that exists.
    lm_bin = project_path(paths["lm_binary"])
    lm_arpa = project_path(paths["lm_arpa"])
    lm_path = lm_arpa if lm_arpa.exists() else lm_bin
    lm_decoder = build_lm_decoder(processor, lm_path, lm_cfg)

    refs: list[str] = []
    greedy_hyps: list[str] = []
    lm_hyps: list[str] = []
    beam_width = lm_cfg.get("beam_width", 100)

    with torch.inference_mode():
        for sample in tqdm(ds, desc="eval", unit="utt"):
            audio = sample["audio"]
            inputs = processor(
                audio["array"],
                sampling_rate=audio["sampling_rate"],
                return_tensors="pt",
            )
            input_values = inputs.input_values.to(device)
            attention_mask = inputs.get("attention_mask")
            if attention_mask is not None:
                attention_mask = attention_mask.to(device)
            logits = model(input_values, attention_mask=attention_mask).logits
            logits_np = logits[0].detach().float().cpu().numpy()

            refs.append(sample["text"])
            greedy_hyps.append(greedy_decode(processor, logits_np))
            if lm_decoder is not None:
                lm_hyps.append(lm_decoder.decode(logits_np, beam_width=beam_width))

    print()
    print("=== Results ===")
    g_wer = compute_wer(refs, greedy_hyps)
    g_cer = compute_cer(refs, greedy_hyps)
    print(f"Greedy   WER = {g_wer:.4f}   CER = {g_cer:.4f}")
    summary = {"n": len(refs), "greedy": {"wer": g_wer, "cer": g_cer}}

    if lm_decoder is not None and lm_hyps:
        l_wer = compute_wer(refs, lm_hyps)
        l_cer = compute_cer(refs, lm_hyps)
        print(f"KenLM    WER = {l_wer:.4f}   CER = {l_cer:.4f}")
        summary["kenlm"] = {
            "wer": l_wer, "cer": l_cer,
            "alpha": lm_cfg.get("lm_alpha"), "beta": lm_cfg.get("lm_beta"),
            "beam_width": beam_width,
        }

    out_path = final_dir / "test_metrics.json"
    with open(out_path, "w", encoding="utf-8") as f:
        json.dump(summary, f, indent=2, ensure_ascii=False)
    print(f"[eval] wrote {out_path}")


if __name__ == "__main__":
    main()
