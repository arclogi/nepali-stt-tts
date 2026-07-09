import psycopg2
import os
import sys

# Ensure we can import from api
sys.path.append(os.getcwd())
from api.utils.config import settings

def migrate():
    print(f"Migrating database at {settings.DATABASE_URL}...")
    conn = psycopg2.connect(settings.DATABASE_URL)
    cursor = conn.cursor()

    # 1. Training Jobs Table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS training_jobs (
        id TEXT PRIMARY KEY,
        model_type TEXT NOT NULL, -- 'asr' or 'tts'
        dataset_path TEXT NOT NULL,
        status TEXT DEFAULT 'pending', -- pending, training, completed, failed
        current_epoch INTEGER DEFAULT 0,
        total_epochs INTEGER DEFAULT 100,
        current_loss REAL,
        start_time TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        end_time TIMESTAMP,
        pid INTEGER, -- Process ID to allow cancellation
        logs TEXT,
        created_by TEXT
    )
    """)

    # 2. Add 'is_trainable' column to models tables if not exists (Optional, simplified for now)
    
    conn.commit()
    conn.close()
    print("Migration complete: 'training_jobs' table created.")

if __name__ == "__main__":
    migrate()
