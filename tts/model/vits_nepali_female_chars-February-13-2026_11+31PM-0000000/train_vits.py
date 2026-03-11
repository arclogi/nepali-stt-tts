import warnings
# Suppress all variations of the autocast deprecation warning
warnings.filterwarnings("ignore", message=".*torch.cuda.amp.autocast.*")
warnings.filterwarnings("ignore", message=".*torch.amp.autocast.*")
warnings.filterwarnings("ignore", category=FutureWarning)
warnings.filterwarnings("ignore", category=UserWarning)

import os
import glob
import sys
import torch
import torchaudio
import datetime
import re

from tqdm import tqdm

# --- 1. Custom Tqdm for Step Tracking ---
class LogTqdm(tqdm):
    def __init__(self, *args, **kwargs):
        kwargs.setdefault("mininterval", 1.0)
        kwargs.setdefault("ascii", True)
        super().__init__(*args, **kwargs)

# --- 2. Logger for File Logging ---
class Logger(object):
    def __init__(self, filename="training_log.txt"):
        self.terminal = sys.stdout
        self.log = open(filename, "w", encoding="utf-8")

    def write(self, message):
        self.terminal.write(message)
        self.log.write(message)
        self.log.flush()

    def flush(self):
        self.terminal.flush()
        self.log.flush()

# Redirect stdout and stderr
# sys.stdout = Logger()
# sys.stderr = sys.stdout

from trainer import Trainer, TrainerArgs
from TTS.tts.configs.shared_configs import BaseDatasetConfig, CharactersConfig
from TTS.tts.configs.vits_config import VitsConfig, VitsAudioConfig
from TTS.tts.models.vits import Vits
from TTS.tts.utils.text.tokenizer import TTSTokenizer
from TTS.utils.audio import AudioProcessor

# --- 2. Custom Formatter ---
def nepali_formatter(root_path, meta_file, **kwargs):
    txt_file = os.path.join(root_path, meta_file)
    items = []
    with open(txt_file, "r", encoding="utf-8") as ttf:
        for line in ttf:
            cols = line.strip().split("|")
            if len(cols) < 2:
                continue
            
            wav_file = os.path.join(root_path, "ne_np_female", "wavs_22k", cols[0] + ".wav")
            text = cols[1]
            
            if not os.path.exists(wav_file):
                continue
                
            items.append({
                "text": text,
                "audio_file": wav_file,
                "speaker_name": "ne_np_female",
                "root_path": root_path,
                "language": "ne",
                "audio_unique_name": cols[0]
            })
    return items

def find_latest_checkpoint(output_path, run_name):
    search_pattern = os.path.join(output_path, f"{run_name}-*")
    runs = glob.glob(search_pattern)
    if not runs:
        return None, None
    
    # Sort runs by modification time, newest first
    runs.sort(key=os.path.getmtime, reverse=True)
    
    for run_dir in runs:
        # Look for both regular checkpoints and best models
        checkpoints = glob.glob(os.path.join(run_dir, "checkpoint_*.pth"))
<<<<<<< Updated upstream:tts/scripts/train_vits.py
        if checkpoints:
            try:
                checkpoints.sort(key=lambda x: int(x.split('_')[-1].split('.')[0]), reverse=True)
                return run_dir, checkpoints[0]
            except:
=======
        best_models = glob.glob(os.path.join(run_dir, "best_model_*.pth"))
        
        all_ckpts = checkpoints + best_models
        
        if all_ckpts:
            try:
                # Sort by the step number in the filename
                all_ckpts.sort(key=lambda x: int(re.findall(r'\d+', os.path.basename(x))[-1]), reverse=True)
                return run_dir, all_ckpts[0]
            except Exception as e:
                print(f"Error parsing checkpoint number in {run_dir}: {e}")
>>>>>>> Stashed changes:tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000/train_vits.py
                continue
    return None, None

def train():
    output_path = "output"
    if not os.path.exists(output_path):
        os.makedirs(output_path)
        
    dataset_path = os.getcwd()
    train_meta = "metadata_train.csv"
    val_meta = "metadata_val.csv"
    run_name = "vits_nepali_female_chars"

    print(f"[{datetime.datetime.now()}] Initializing Training Environment (Character Mode)...")

    # Hardware Check
    use_cuda = False
    if torch.backends.mps.is_available():
        print(">> MPS (Metal Performance Shaders) is available!")
        os.environ["PYTORCH_ENABLE_MPS_FALLBACK"] = "1"
    elif torch.cuda.is_available():
        print(">> CUDA is available.")
        use_cuda = True

    # Resume Logic
    latest_run_dir, latest_ckpt = find_latest_checkpoint(output_path, run_name)
    restore_path = None
    if latest_run_dir and latest_ckpt:
        print(f">> Resuming from: {latest_run_dir}")
        restore_path = latest_ckpt

    # Configuration
    target_steps = 200000
    batch_size = 32
    
    # Load samples first to calculate steps
    train_samples = nepali_formatter(dataset_path, train_meta)
    eval_samples = nepali_formatter(dataset_path, val_meta)
    
    num_train_samples = len(train_samples)
    steps_per_epoch = num_train_samples // batch_size
    required_epochs = (target_steps // steps_per_epoch) + 1

    print(f"Dataset Size: {num_train_samples} samples")
    print(f"Steps per Epoch: {steps_per_epoch}")
    print(f"Target Total Steps: {target_steps}")
    print(f"Calculated Epochs: {required_epochs}")

    # Config
    dataset_config = BaseDatasetConfig(
        formatter="nepali_formatter",
        meta_file_train=train_meta,
        meta_file_val=val_meta,
        path=dataset_path,
        language="ne", 
    )

    audio_config = VitsAudioConfig(
        sample_rate=22050,
        win_length=1024,
        hop_length=256,
        num_mels=80,
        mel_fmin=0,
        mel_fmax=8000,
    )

    characters_config = CharactersConfig(
        characters="ँंःअआइईउऊऋएऐओऔकखगघङचछजझञटठडढणतथदधनपफबभमयरलवशषसहािीुूृेैोौ्ॠ",
        punctuations="।,.?!()",
        pad="_",
        eos="~",
        bos="^",
        blank=" ",
    )

    config = VitsConfig(
        audio=audio_config,
        run_name=run_name,
        batch_size=batch_size,
        eval_batch_size=8,
        batch_group_size=batch_size,
        num_loader_workers=8,
        num_eval_loader_workers=4,
        run_eval=True,
        test_delay_epochs=-1,
        epochs=required_epochs,
        text_cleaner="basic_cleaners",
        use_phonemes=False, # DISABLED PHONEMES
        phoneme_cache_path=os.path.join(output_path, "phoneme_cache"),
        phonemizer="espeak",
        phoneme_language="ne",
        compute_input_seq_cache=True,
        print_step=25,
        print_eval=True,
        mixed_precision=True,
        output_path=output_path,
        datasets=[dataset_config],
        characters=characters_config,
        save_step=5000,
        test_sentences=[]
    )

    # Audio Processor
    ap = AudioProcessor.init_from_config(config)

    # Tokenizer
    tokenizer, config = TTSTokenizer.init_from_config(config)

    print(f"Training Samples: {len(train_samples)}")
    print(f"Validation Samples: {len(eval_samples)}")

    # Model
    model = Vits(config, ap, tokenizer, speaker_manager=None) # type: ignore

    # Trainer
    trainer = Trainer(
        TrainerArgs(
            restore_path=restore_path if restore_path is not None else "",
        ),
        config,
        output_path,
        model=model,
        train_samples=train_samples,
        eval_samples=eval_samples,
    )
    
    print("Starting training loop with IPA Phonemes...")
    trainer.fit()

if __name__ == "__main__":
    try:
        train()
    except KeyboardInterrupt:
        print("\nTraining interrupted by user.")
    except Exception as e:
        print(f"\nAn error occurred: {e}")
        raise