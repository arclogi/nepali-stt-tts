import psycopg2
import uuid
import os
import sys

# Ensure project root is in path
sys.path.append(os.getcwd())
from api.utils.config import settings

def seed_models():
    print(f"Seeding default models into {settings.DATABASE_URL}...")
    conn = psycopg2.connect(settings.DATABASE_URL)
    cursor = conn.cursor()

    # Default ASR Model
    asr_id = str(uuid.uuid4())
    cursor.execute("SELECT id FROM model_versions WHERE model_type = 'asr' AND is_active = TRUE")
    if not cursor.fetchone():
        cursor.execute("""
            INSERT INTO model_versions 
            (id, model_type, version_tag, file_path, artifact_uri, config_path, provider, is_active, status, lifecycle_state) 
            VALUES (%s, 'asr', 'v1.0.0-prod', %s, %s, %s, 'default', TRUE, 'production', 'production')
        """, (asr_id, settings.ASR_MODEL_PATH, settings.ASR_MODEL_PATH, settings.ASR_VOCAB_PATH))
        print(f"Seeded default ASR model: {asr_id}")

    # Default TTS Model
    tts_id = str(uuid.uuid4())
    cursor.execute("SELECT id FROM model_versions WHERE model_type = 'tts' AND is_active = TRUE")
    if not cursor.fetchone():
        cursor.execute("""
            INSERT INTO model_versions 
            (id, model_type, version_tag, file_path, artifact_uri, config_path, provider, is_active, status, lifecycle_state) 
            VALUES (%s, 'tts', 'v1.0.0-prod', %s, %s, %s, 'default', TRUE, 'production', 'production')
        """, (tts_id, settings.TTS_CHECKPOINT_PATH, settings.TTS_CHECKPOINT_PATH, settings.TTS_CONFIG_PATH))
        print(f"Seeded default TTS model: {tts_id}")

    conn.commit()
    conn.close()
    print("Seeding complete.")

if __name__ == "__main__":
    seed_models()
