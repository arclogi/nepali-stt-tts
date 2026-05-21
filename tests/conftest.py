"""Test bootstrap: spin up an isolated SQLite + run all migrations.

Without this, smoke tests inherit whatever's in `database/arclogi.db` and any
auth/admin route fails on a fresh checkout with `OperationalError: no such
table: users`. We point DATABASE_PATH at a pytest-managed tmpdir BEFORE the
api package imports, then run the same five migration scripts run.sh runs.
"""
from __future__ import annotations

import os
import shutil
import subprocess
import sys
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


@pytest.fixture(scope="session", autouse=True)
def _isolated_database(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """Run all migrations against a tmpdir SQLite, then point the app at it.

    Must run before `api.main` is imported by any test, hence session-scope +
    autouse. We export DATABASE_PATH and ADMIN_PASSWORD; the migration scripts
    read both via api.utils.config.settings.
    """
    db_dir = tmp_path_factory.mktemp("test_db")
    db_path = db_dir / "arclogi.db"
    os.environ["DATABASE_PATH"] = str(db_path)
    os.environ.setdefault("ADMIN_PASSWORD", "TestAdmin!23")
    # Stable secret so JWTs verify across the suite without warnings about
    # the public dev placeholder.
    os.environ.setdefault("SECRET_KEY", "test-suite-secret-do-not-use-in-prod")

    # Drop any cached settings instance so the new env wins.
    sys.modules.pop("api.utils.config", None)
    sys.modules.pop("api.utils.db", None)

    for script in MIGRATION_SCRIPTS:
        result = subprocess.run(
            [sys.executable, script],
            cwd=PROJECT_ROOT,
            env={**os.environ, "PYTHONPATH": str(PROJECT_ROOT)},
            capture_output=True,
            text=True,
        )
        if result.returncode != 0:
            pytest.fail(
                f"Migration {script} failed during test setup:\n"
                f"stdout: {result.stdout}\nstderr: {result.stderr}"
            )

    yield db_path

    # Cleanup: tmp_path_factory wipes itself, but be explicit so a parallel
    # session cannot read stale rows from a previous run.
    shutil.rmtree(db_dir, ignore_errors=True)
