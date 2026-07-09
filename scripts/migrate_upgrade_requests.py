import psycopg2, os, sys
sys.path.append(os.getcwd())
from api.utils.config import settings

def migrate():
    conn = psycopg2.connect(settings.DATABASE_URL)
    c = conn.cursor()
    try:
        c.execute('''
            CREATE TABLE IF NOT EXISTS upgrade_requests (
                id            SERIAL PRIMARY KEY,
                user_email    TEXT NOT NULL,
                tier          TEXT NOT NULL,
                billing_cycle TEXT NOT NULL,
                amount_npr    INTEGER NOT NULL,
                payment_method TEXT NOT NULL,
                wallet_number TEXT,
                transaction_id TEXT,
                depositor_name TEXT,
                voucher_number TEXT,
                reference_id  TEXT,
                note          TEXT,
                receipt_path  TEXT,
                status        TEXT NOT NULL DEFAULT 'pending',
                created_at    TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                reviewed_at   TIMESTAMP,
                reviewed_by   TEXT
            )
        ''')
        c.execute('CREATE INDEX IF NOT EXISTS idx_ur_email  ON upgrade_requests(user_email)')
        c.execute('CREATE INDEX IF NOT EXISTS idx_ur_status ON upgrade_requests(status)')
        conn.commit()
        print("Migration COMPLETED: upgrade_requests table ready.")
    except Exception as e:
        conn.rollback()
        print(f"Migration FAILED: {e}"); conn.rollback()
    finally:
        conn.close()

if __name__ == "__main__":
    migrate()
