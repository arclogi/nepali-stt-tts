import psycopg2
import os
import sys

# Ensure project root is in path
sys.path.append(os.getcwd())

DB_PATH = 'database/arclogi.db'

def migrate_logging():
    print(f"Expanding logging schema at {DB_PATH}...")
    conn = psycopg2.connect(DB_PATH)
    cursor = conn.cursor()

    # 1. API Requests Table (Granular Routing)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS api_requests (
            id SERIAL PRIMARY KEY,
            user_email TEXT,
            method TEXT,
            path TEXT,
            status_code INTEGER,
            latency_ms REAL,
            ip_address TEXT,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # 2. User Sessions Table (Time Spent)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS user_sessions (
            id SERIAL PRIMARY KEY,
            user_email TEXT,
            session_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_heartbeat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            duration_sec INTEGER DEFAULT 0,
            is_active BOOLEAN DEFAULT TRUE
        )
    ''')

    conn.commit()
    conn.close()
    print("Logging schema expanded.")

if __name__ == "__main__":
    migrate_logging()
