"""Add the api_tokens table — long-lived API keys users can mint for
themselves to call /asr/transcribe and /tts/synthesize from server-side
integrations without juggling JWTs.

Schema decisions:
- token_hash is sha256 of the plaintext token. Tokens are high-entropy
  (40 hex chars), so a single SHA-256 pass is sufficient — we don't need
  PBKDF2's slowness on a value an attacker can't grind.
- token_prefix stores just enough to identify the token in the UI
  ("gunj_asr_a1b2c3...d4f5") without revealing the full secret.
- service is one of 'asr' | 'tts' | 'both'; the routers enforce this.
- quota_total / quota_used count individual API calls. Enforced in
  api/routers/admin.get_current_user when a Bearer token starting with
  `gunj_` is presented.
"""
import sqlite3
import sys
from pathlib import Path

# Ensure we can import api/* when invoked from project root or /app.
sys.path.append(str(Path(__file__).resolve().parent.parent))

from api.utils.config import settings


def migrate():
    print(f"Migrating api_tokens table in {settings.DATABASE_PATH}...")
    conn = sqlite3.connect(settings.DATABASE_PATH)
    cur = conn.cursor()

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS api_tokens (
            id            INTEGER PRIMARY KEY AUTOINCREMENT,
            user_email    TEXT NOT NULL,
            name          TEXT NOT NULL,
            service       TEXT NOT NULL CHECK (service IN ('asr','tts','both')),
            token_prefix  TEXT NOT NULL,
            token_hash    TEXT NOT NULL UNIQUE,
            quota_total   INTEGER NOT NULL,
            quota_used    INTEGER NOT NULL DEFAULT 0,
            created_at    DATETIME DEFAULT CURRENT_TIMESTAMP,
            expires_at    DATETIME NOT NULL,
            last_used_at  DATETIME,
            revoked       INTEGER NOT NULL DEFAULT 0
        )
        """
    )
    cur.execute("CREATE INDEX IF NOT EXISTS idx_api_tokens_user  ON api_tokens(user_email)")
    cur.execute("CREATE INDEX IF NOT EXISTS idx_api_tokens_hash  ON api_tokens(token_hash)")

    conn.commit()
    conn.close()
    print("api_tokens table ready.")


if __name__ == "__main__":
    migrate()
