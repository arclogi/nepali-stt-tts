import psycopg2
import os
import sys

sys.path.append(os.getcwd())
from api.utils.config import settings

def migrate():
    db_path = settings.DATABASE_URL
    
    # Ensure database directory exists
    os.makedirs(os.path.dirname(db_path), exist_ok=True)

    conn = psycopg2.connect(db_path)
    cursor = conn.cursor()

    try:
        # 1. Create user_history table
        print("Creating user_history table...")
        cursor.execute('''
            CREATE TABLE IF NOT EXISTS user_history (
                id SERIAL PRIMARY KEY,
                user_email TEXT NOT NULL,
                service TEXT NOT NULL, -- 'asr' or 'tts'
                content TEXT NOT NULL,
                timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        ''')
        
        # 2. Add indexes for performance
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_history_user ON user_history(user_email)')
        cursor.execute('CREATE INDEX IF NOT EXISTS idx_history_timestamp ON user_history(timestamp)')
        
        conn.commit()
        print("Migration COMPLETED: user_history table established.")
        
    except Exception as e:
        conn.rollback()
        print(f"Migration FAILED: {e}")
        conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    migrate()
