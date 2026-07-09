"""Add the user_credits table used to enforce per-user, per-service
monthly call quotas on /asr/transcribe and /tts/synthesize.

Schema is intentionally tiny — one row per user — so the atomic
period-reset and debit can each be done with a single UPDATE on a
PRIMARY-KEY lookup.

Rollout semantics:
- Free users get a small monthly grant (api.utils.credits.MONTHLY_GRANTS).
- Paid tiers get larger grants.
- Anonymous users do NOT have a row here; their quota lives in Redis
  (`anon_credit:{service}:{ip}` with a 24h TTL) so we never touch the DB
  for traffic we already throw away.

A user_credits row is created lazily on the user's first authenticated
inference call. The migration only sets up the schema and the index.
"""
import psycopg2
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from api.utils.config import settings


def migrate():
    print(f"Migrating user_credits table in {settings.DATABASE_URL}...")
    conn = psycopg2.connect(settings.DATABASE_URL)
    cur = conn.cursor()

    cur.execute(
        """
        CREATE TABLE IF NOT EXISTS user_credits (
            user_email          TEXT PRIMARY KEY,
            asr_credits_used    INTEGER NOT NULL DEFAULT 0,
            tts_credits_used    INTEGER NOT NULL DEFAULT 0,
            period_started_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
            last_debit_at       TIMESTAMP
        )
        """
    )
    # Index isn't strictly needed (PK already covers it), but having a
    # named index lets us run analytics queries scoped by last_debit_at
    # later (e.g., "active users this week") without a table scan.
    cur.execute("CREATE INDEX IF NOT EXISTS idx_user_credits_last_debit ON user_credits(last_debit_at)")

    conn.commit()
    conn.close()
    print("user_credits table ready.")


if __name__ == "__main__":
    migrate()
