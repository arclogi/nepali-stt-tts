import psycopg2
import os
import sys

# Ensure project root is in path
sys.path.append(os.getcwd())

DB_PATH = 'database/arclogi.db'

def migrate_2fa():
    print(f"Adding 2FA support to {DB_PATH}...")
    conn = psycopg2.connect(DB_PATH)
    cursor = conn.cursor()

    try:
        cursor.execute('ALTER TABLE users ADD COLUMN totp_secret TEXT')
        print("Added 'totp_secret' column.")
    except Exception:
        conn.rollback()
        print("'totp_secret' column already exists.")

    conn.commit()
    conn.close()
    print("2FA Migration complete.")

if __name__ == "__main__":
    migrate_2fa()
