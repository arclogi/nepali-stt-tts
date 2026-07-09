import psycopg2
import os
import sys

sys.path.append(os.getcwd())
from api.utils.config import settings

def migrate_v2():
    print(f"Migrating MLOps Schema v2 at {settings.DATABASE_URL}...")
    conn = psycopg2.connect(settings.DATABASE_URL)
    cursor = conn.cursor()

    # Safely add columns to model_versions
    columns_to_add = [
        ("provider", "TEXT", "'default'"),
        ("framework", "TEXT", "'pytorch'"),
        ("hyperparams_json", "TEXT", "NULL"),
        ("artifact_uri", "TEXT", "NULL"),
        ("config_path", "TEXT", "NULL"),
        ("checksum", "TEXT", "NULL"),
        ("device", "TEXT", "'cpu'"),
        ("lifecycle_state", "TEXT", "'staged'"),
        ("shadow_percentage", "INTEGER", "0")
    ]

    for col_name, col_type, default_val in columns_to_add:
        try:
            cursor.execute(f"ALTER TABLE model_versions ADD COLUMN {col_name} {col_type} DEFAULT {default_val}")
            print(f"Added column {col_name} to model_versions.")
            conn.commit()
        except Exception as e:
            conn.rollback()
            # Column likely already exists
            if "duplicate column name" in str(e).lower():
                print(f"Column {col_name} already exists.")
            else:
                print(f"Error adding {col_name}: {e}")

    # Create model_metrics table
    cursor.execute("""
    CREATE TABLE IF NOT EXISTS model_metrics (
        id SERIAL PRIMARY KEY,
        model_id TEXT NOT NULL,
        metric_name TEXT NOT NULL,
        metric_value REAL NOT NULL,
        dataset TEXT,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
    """)
    print("Created model_metrics table.")

    # Populate missing artifact_uri for existing models
    cursor.execute("UPDATE model_versions SET artifact_uri = file_path WHERE artifact_uri IS NULL")

    conn.commit()
    conn.close()
    print("Migration v2 complete.")

if __name__ == "__main__":
    migrate_v2()
