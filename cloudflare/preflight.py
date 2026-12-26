"""Fail early, with a clear message, when the active models are not in this image.

The `model_versions` table stores absolute paths, so a database that was seeded
on another host (RunPod uses /workspace/...) points at files that do not exist
here.
"""
import os
import sys

import psycopg2
import psycopg2.errors


def main() -> int:
    with psycopg2.connect(os.environ["DATABASE_URL"], connect_timeout=15) as conn:
        cur = conn.cursor()
        try:
            cur.execute("SELECT model_type, file_path FROM model_versions WHERE is_active = TRUE")
            active = dict(cur.fetchall())
        except psycopg2.errors.UndefinedTable:
            conn.rollback()
            active = {}

    problems = []
    for model_type in ("asr", "tts"):
        path = active.get(model_type)
        if path is None:
            problems.append(f"no active {model_type} model in model_versions")
        elif not os.path.exists(path):
            problems.append(f"active {model_type} model is not in this image: {path}")

    for problem in problems:
        print(f"PREFLIGHT: {problem}", file=sys.stderr)
    if problems:
        print("PREFLIGHT: see 'Prepare the database' in cloudflare/README.md", file=sys.stderr)
    return 1 if problems else 0


if __name__ == "__main__":
    sys.exit(main())
