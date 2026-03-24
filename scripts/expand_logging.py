import sqlite3
import os
import sys

# Ensure project root is in path
sys.path.append(os.getcwd())

DB_PATH = 'database/arclogi.db'

def migrate_logging():
    print(f"Expanding logging schema at {DB_PATH}...")
    conn = sqlite3.connect(DB_PATH)
    cursor = conn.cursor()

    # 1. API Requests Table (Granular Routing)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS api_requests (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_email TEXT,
            method TEXT,
            path TEXT,
            status_code INTEGER,
            latency_ms REAL,
            ip_address TEXT,
            timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # 2. User Sessions Table (Time Spent)
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS user_sessions (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_email TEXT,
            session_start DATETIME DEFAULT CURRENT_TIMESTAMP,
            last_heartbeat DATETIME DEFAULT CURRENT_TIMESTAMP,
            duration_sec INTEGER DEFAULT 0,
            is_active BOOLEAN DEFAULT 1
        )
    ''')

    conn.commit()
    conn.close()
    print("Logging schema expanded.")

if __name__ == "__main__":
    migrate_logging()
