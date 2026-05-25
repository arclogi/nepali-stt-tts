"""Test bootstrap: spin up an isolated SQLite + run all migrations.

Without this, smoke tests inherit whatever's in `database/arclogi.db` and any
auth/admin route fails on a fresh checkout with `OperationalError: no such
table: users`.

Why this runs at MODULE level (not in a fixture): `tests/test_api.py` does
`from api.main import app` at module import time. Pytest collects test
modules BEFORE session-scope fixtures fire, so the `api.utils.config`
module would already be cached against the project DB by the time any
fixture set `DATABASE_PATH`. Setting the env + running migrations here
lands the right `DATABASE_PATH` into `os.environ` while pytest is still
discovering tests, so every subsequent `from api.utils.config import
settings` reads the tmpdir path.
"""
from __future__ import annotations

import atexit
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

import pytest

PROJECT_ROOT = Path(__file__).resolve().parent.parent
MIGRATION_SCRIPTS = (
    "scripts/migrate_db.py",
    "scripts/migrate_training.py",
    "scripts/migrate_mlops.py",
    "scripts/migrate_mlops_v2.py",
    "scripts/migrate_user_history.py",
    "scripts/migrate_tts_multispeaker.py",
    "scripts/migrate_api_tokens.py",
    "scripts/migrate_user_tier.py",
    "scripts/migrate_user_credits.py",
)


def _bootstrap_isolated_db() -> Path:
    """Create a fresh tmpdir DB, run all migrations against it, and point
    the test process at it via env vars. Called immediately on import."""
    db_dir = Path(tempfile.mkdtemp(prefix="gunj_pytest_"))
    db_path = db_dir / "arclogi.db"
    os.environ["DATABASE_PATH"] = str(db_path)
    os.environ.setdefault("ADMIN_PASSWORD", "TestAdmin!23")
    # Stable secret so JWTs verify across the suite without tripping the
    # production hard-fail on the dev placeholder.
    os.environ.setdefault("SECRET_KEY", "test-suite-secret-do-not-use-in-prod")

    # Defensive: if any api.* module was already imported (e.g., via a
    # pytest plugin) drop it so the next `from api.utils.config import
    # settings` re-reads env.
    for stale in [m for m in list(sys.modules) if m.startswith("api.")]:
        sys.modules.pop(stale, None)

    for script in MIGRATION_SCRIPTS:
        result = subprocess.run(
            [sys.executable, script],
            cwd=PROJECT_ROOT,
            env={**os.environ, "PYTHONPATH": str(PROJECT_ROOT)},
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            raise RuntimeError(
                f"Migration {script} failed during test setup:\n"
                f"stdout: {result.stdout}\nstderr: {result.stderr}"
            )

    atexit.register(lambda: shutil.rmtree(db_dir, ignore_errors=True))
    return db_path


_DB_PATH = _bootstrap_isolated_db()


@pytest.fixture(scope="session")
def isolated_database() -> Path:
    """Optional fixture for tests that want to know where the bootstrap
    DB lives (e.g., to inspect rows directly)."""
    return _DB_PATH
