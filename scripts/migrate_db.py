import psycopg2
import os
import sys

# Ensure we can import from api
sys.path.append(os.getcwd())

from api.utils.config import settings

def get_db_connection():
    return psycopg2.connect(settings.DATABASE_URL)

def migrate_db():
    print(f"Migrating database at {settings.DATABASE_URL}...")
    conn = get_db_connection()
    cursor = conn.cursor()

    # 1. Users Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT DEFAULT 'staff',
            is_active BOOLEAN DEFAULT TRUE,
            auth_provider TEXT DEFAULT 'local',
            full_name TEXT,
            bio TEXT,
            profile_picture TEXT,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_login TIMESTAMP,
            totp_secret TEXT
        )
    ''')

    # 2. System Settings
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS system_settings (
            key TEXT PRIMARY KEY,
            value TEXT,
            updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')

    # 3. Audit Logs
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS audit_logs (
            id SERIAL PRIMARY KEY,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            admin_id TEXT,
            action TEXT,
            old_value TEXT,
            new_value TEXT,
            ip_address TEXT
        )
    ''')

    # 4. API Requests
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS api_requests (
            id SERIAL PRIMARY KEY,
            timestamp TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            user_email TEXT,
            method TEXT,
            path TEXT,
            status_code INTEGER,
            latency_ms REAL,
            ip_address TEXT
        )
    ''')

    # 5. User Sessions
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS user_sessions (
            id SERIAL PRIMARY KEY,
            user_email TEXT NOT NULL,
            session_start TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            last_heartbeat TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            duration_sec INTEGER DEFAULT 0,
            is_active BOOLEAN DEFAULT TRUE
        )
    ''')

    # 6. Models Tables
    cursor.execute('CREATE TABLE IF NOT EXISTS asr_models (id SERIAL PRIMARY KEY, name TEXT, version TEXT, file_path TEXT, wer_score REAL, cer_score REAL, dataset_source TEXT, parameters TEXT, is_active BOOLEAN DEFAULT FALSE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)')
    cursor.execute('CREATE TABLE IF NOT EXISTS tts_models (id SERIAL PRIMARY KEY, name TEXT, type TEXT, file_path TEXT, config_path TEXT, parameters TEXT, is_active BOOLEAN DEFAULT FALSE, created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP)')

    # 7. IP Blocking Table
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS blocked_ips (
            ip TEXT PRIMARY KEY,
            reason TEXT,
            blocked_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    ''')
    
    # 8. Token Blacklist for logout/revocation
    cursor.execute('''
        CREATE TABLE IF NOT EXISTS token_blacklist (
            id SERIAL PRIMARY KEY,
            token_jti TEXT UNIQUE NOT NULL,
            email TEXT NOT NULL,
            blacklisted_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            expires_at TIMESTAMP NOT NULL
        )
    ''')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_token_jti ON token_blacklist(token_jti)')
    cursor.execute('CREATE INDEX IF NOT EXISTS idx_token_email ON token_blacklist(email)')

    # --- ARCHITECTURAL UPGRADE: PROFILE METADATA ---
    # Add columns if they don't exist (SQLite safety)
    columns_to_add = [
        ('auth_provider', "TEXT DEFAULT 'local'"),
        ('full_name', 'TEXT'),
        ('bio', 'TEXT'),
        ('profile_picture', 'TEXT')
    ]
    
    cursor.execute("SELECT column_name FROM information_schema.columns WHERE table_name = 'users'")
    existing_cols = [row[0] for row in cursor.fetchall()]
    
    for col_name, col_type in columns_to_add:
        if col_name not in existing_cols:
            cursor.execute(f"ALTER TABLE users ADD COLUMN {col_name} {col_type}")
            print(f"Added architectural column to registry: {col_name}")

    # Seed Super Admin
    cursor.execute("SELECT * FROM users WHERE email = 'admin@arclogi.com'")
    if not cursor.fetchone():
        # Use PBKDF2 hashing from LaboratorySecurity for production-grade security
        from api.utils.security import LaboratorySecurity
        
        # Get password from environment variable. Refuse to seed when the
        # placeholder is still in place — silently committing a known
        # password as the super_admin row is what shipped audit finding C2.
        import os
        admin_password = os.environ.get('ADMIN_PASSWORD', '')
        placeholders = {'', 'arclogi123', 'REPLACE-ME-PICK-A-STRONG-PASSWORD'}
        if admin_password in placeholders:
            raise RuntimeError(
                "ADMIN_PASSWORD is unset or the placeholder. Set a real "
                "password in .env before running migrate_db.py — the hash "
                "of this value is what becomes the super_admin row."
            )
        hashed_pw = LaboratorySecurity.hash_password(admin_password)

        # Provision WITHOUT 2FA secret by default
        admin_secret = None

        cursor.execute('''
            INSERT INTO users (email, password_hash, role, totp_secret, is_active, auth_provider, full_name)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
        ''', ('admin@arclogi.com', hashed_pw, 'super_admin', admin_secret, True, 'local', 'Super Admin'))
        print("Seeded default Super Admin (2FA disabled by default).")
        print("⚠️ SECURITY WARNING: Change ADMIN_PASSWORD environment variable in production!")
    
    # Seed default settings
    default_settings = [
        ('asr_enabled', 'true'), 
        ('tts_enabled', 'true'), 
        ('maintenance_mode', 'false'),
        ('rate_limiting_enabled', 'true'),
        ('ip_blocking_enabled', 'true'),
        ('file_validation_enabled', 'true'),
        ('identity_lockdown', 'false') # Added for future architectural expansion
    ]
    for k, v in default_settings:
        cursor.execute("INSERT INTO system_settings (key, value) VALUES (%s, %s) ON CONFLICT(key) DO NOTHING", (k, v))

    # 8. Seed Default Models (MLOps Metadata)
    # ASR Model
    cursor.execute("SELECT * FROM asr_models WHERE name = 'MMS-300M Nepali'")
    if not cursor.fetchone():
        # v1.4.0 — MMS-300M acoustic model + KenLM 4-gram unpruned
        cursor.execute("UPDATE asr_models SET is_active = FALSE")  # ensure single active
        cursor.execute('''
            INSERT INTO asr_models (name, version, file_path, wer_score, cer_score, dataset_source, parameters, is_active)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        ''', (
            'MMS-300M Nepali',
            'v1.4.0-mms300m-kenlm',
            'asr/model/wav2vec2-mms300m-nepali/final',
            9.01, 2.35,
            'OpenSLR-43 + Common Voice (158K utts)',
            '300M', True,
        ))
        print("Seeded ASR model metadata (v1.4.0 MMS-300M + KenLM).")

    # TTS Model — multi-speaker Nepali VITS (arclogi-vits-v1)
    cursor.execute("SELECT id FROM tts_models WHERE name = 'arclogi-vits-v1'")
    if not cursor.fetchone():
        cursor.execute("UPDATE tts_models SET is_active = FALSE")  # ensure single active
        cursor.execute('''
            INSERT INTO tts_models (name, type, file_path, config_path, parameters, is_active)
            VALUES (%s, %s, %s, %s, %s, %s)
        ''', (
            'arclogi-vits-v1', 'VITS Multi-Speaker',
            'tts/model/vits_nepali_multispeaker/model.pth',
            'tts/model/vits_nepali_multispeaker/config.json',
            '86M', True,
        ))
        print("Seeded TTS model metadata (arclogi-vits-v1 multi-speaker VITS).")

    conn.commit()
    conn.close()
    print("Migration complete.")

if __name__ == "__main__":
    migrate_db()
