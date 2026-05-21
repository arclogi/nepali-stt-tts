"""Add a `tier` column to users so we can gate features like API-token
minting on the user's paid plan.

Values: 'free' | 'builder' | 'scale' | 'enterprise'.

Free users get the workspace + voice demos + Demo-tier guest quota. They
cannot mint long-lived API tokens — the /tokens page prompts them to
/pricing instead. super_admin always passes the gate regardless of tier.

Existing rows default to 'free'. The seeded admin@arclogi.com row is
promoted to 'enterprise' so the team can mint tokens immediately.
"""
import sqlite3
import sys
from pathlib import Path

sys.path.append(str(Path(__file__).resolve().parent.parent))

from api.utils.config import settings


def _has_column(conn: sqlite3.Connection, table: str, column: str) -> bool:
    cur = conn.execute(f"PRAGMA table_info({table})")
    return any(row[1] == column for row in cur.fetchall())


def migrate():
    print(f"Adding users.tier column in {settings.DATABASE_PATH}...")
    conn = sqlite3.connect(settings.DATABASE_PATH)
    try:
        if not _has_column(conn, "users", "tier"):
            conn.execute(
                "ALTER TABLE users ADD COLUMN tier TEXT NOT NULL DEFAULT 'free' "
                "CHECK (tier IN ('free','builder','scale','enterprise'))"
            )
            print("Added users.tier column (default 'free').")
        else:
            print("users.tier already exists; skipping ALTER.")

        # Seed the canonical super_admin to enterprise so the bootstrap team
        # can mint tokens without first running through a billing flow.
        cur = conn.execute(
            "UPDATE users SET tier = 'enterprise' WHERE email = 'admin@arclogi.com' AND tier != 'enterprise'"
        )
        if cur.rowcount:
            print("Promoted admin@arclogi.com to tier=enterprise.")

        conn.commit()
    finally:
        conn.close()
    print("users.tier migration complete.")


if __name__ == "__main__":
    migrate()
