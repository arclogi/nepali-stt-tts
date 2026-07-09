import psycopg2
import os
import sys

# Ensure we can import from api
sys.path.append(os.getcwd())
from api.utils.config import settings

def migrate():
    print(f"Migrating MLOps Schema at {settings.DATABASE_URL}...")
    conn = psycopg2.connect(settings.DATABASE_URL)
    cursor = conn.cursor()

    # 1. Datasets Registry
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS datasets (
        id TEXT PRIMARY KEY,
        name TEXT NOT NULL,
        description TEXT,
        path TEXT NOT NULL,
        format TEXT DEFAULT 'wav_folder', -- wav_folder, csv_manifest, zip
        sample_count INTEGER,
        size_bytes INTEGER,
        uploaded_by TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """)

    # 2. Model Registry (Versioning)
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS model_versions (
        id TEXT PRIMARY KEY,
        model_type TEXT NOT NULL, -- 'asr' or 'tts'
        version_tag TEXT NOT NULL, -- e.g. 'v1.0.5-candidate'
        file_path TEXT NOT NULL,
        config_path TEXT, -- Used for TTS config or ASR vocab
        parent_job_id TEXT, -- Link to training_jobs
        metrics_json TEXT, -- JSON blob: {"wer": 0.15, "loss": 0.02}
        is_active BOOLEAN DEFAULT FALSE, -- Only one active per type
        status TEXT DEFAULT 'staged', -- staged, production, archived, discarded
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(parent_job_id) REFERENCES training_jobs(id)
    )
    """)

    # 3. Seed Initial Production Models
    # ASR Model — v1.4.0 MMS-300M + KenLM 4-gram unpruned
    cursor.execute("SELECT id FROM model_versions WHERE model_type = 'asr' AND is_active = TRUE")
    if not cursor.fetchone():
        import json as _json
        _asr_metrics = _json.dumps({
            "wer": 0.0901, "cer": 0.0235, "decoder": "kenlm-4gram-unpruned",
            "lm_alpha": 0.5, "lm_beta": 0.5, "beam_width": 100, "test_n": 3947,
            "greedy_wer": 0.1954, "greedy_cer": 0.0436, "base_model": "facebook/mms-300m",
        })
        cursor.execute("""
            INSERT INTO model_versions
            (id, model_type, version_tag, file_path, config_path, metrics_json, is_active, status)
            VALUES ('5b6664ca-ea5f-4c47-ace0-4bca3c01334d', 'asr', 'v1.4.0-mms300m-kenlm',
                    'asr/model/wav2vec2-mms300m-nepali/final',
                    'asr/model/wav2vec2-mms300m-nepali/final/vocab.json',
                    %s, TRUE, 'production')
        """, (_asr_metrics,))
        print("Seeded production ASR model version (v1.4.0 MMS-300M + KenLM).")

    # TTS Model — multi-speaker Nepali VITS (arclogi-vits-v1)
    cursor.execute("SELECT id FROM model_versions WHERE model_type = 'tts' AND is_active = TRUE")
    if not cursor.fetchone():
        import json as _json
        _tts_metrics = _json.dumps({
            "architecture": "VITS multi-speaker",
            "speakers_trained": 6, "voices_exposed": 4,
            "sample_rate": 22050, "params": 86402732,
        })
        cursor.execute("""
            INSERT INTO model_versions
            (id, model_type, version_tag, file_path, config_path, metrics_json, is_active, status)
            VALUES ('cf7ad3e6-179e-44ca-a970-bdd783b350ee', 'tts', 'arclogi-vits-v1',
                    'tts/model/vits_nepali_multispeaker/model.pth',
                    'tts/model/vits_nepali_multispeaker/config.json',
                    %s, TRUE, 'production')
        """, (_tts_metrics,))
        print("Seeded production TTS model version (arclogi-vits-v1 multi-speaker VITS).")

    conn.commit()
    conn.close()
    print("Migration complete: MLOps tables initialized and seeded.")

if __name__ == "__main__":
    migrate()
