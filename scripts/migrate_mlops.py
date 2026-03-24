import sqlite3
import os
import sys

# Ensure we can import from api
sys.path.append(os.getcwd())
from api.utils.config import settings

def migrate():
    print(f"Migrating MLOps Schema at {settings.DATABASE_PATH}...")
    conn = sqlite3.connect(settings.DATABASE_PATH)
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
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP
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
        is_active BOOLEAN DEFAULT 0, -- Only one active per type
        status TEXT DEFAULT 'staged', -- staged, production, archived, discarded
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY(parent_job_id) REFERENCES training_jobs(id)
    )
    """)

    # 3. Seed Initial Production Models
    # ASR Model
    cursor.execute("SELECT id FROM model_versions WHERE model_type = 'asr' AND is_active = 1")
    if not cursor.fetchone():
        cursor.execute("""
            INSERT INTO model_versions 
            (id, model_type, version_tag, file_path, config_path, is_active, status) 
            VALUES ('5b6664ca-ea5f-4c47-ace0-4bca3c01334d', 'asr', 'v1.0.0-prod', '/app/asr/model/wav2vec2-xlsr-nepali/final', '/app/asr/model/wav2vec2-xlsr-nepali/final/vocab.json', 1, 'production')
        """)
        print("Seeded production ASR model version.")

    # TTS Model
    cursor.execute("SELECT id FROM model_versions WHERE model_type = 'tts' AND is_active = 1")
    if not cursor.fetchone():
        cursor.execute("""
            INSERT INTO model_versions 
            (id, model_type, version_tag, file_path, config_path, is_active, status) 
            VALUES ('cf7ad3e6-179e-44ca-a970-bdd783b350ee', 'tts', 'v1.0.0-prod', '/app/tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000/best_model.pth', '/app/tts/model/vits_nepali_female_chars-February-13-2026_11+31PM-0000000/config.json', 1, 'production')
        """)
        print("Seeded production TTS model version.")

    conn.commit()
    conn.close()
    print("Migration complete: MLOps tables initialized and seeded.")

if __name__ == "__main__":
    migrate()
