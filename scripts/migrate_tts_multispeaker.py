"""Switch the TTS engine to the multi-speaker Nepali VITS model (arclogi-vits-v1).

Idempotent. Repoints the existing TTS rows in `model_versions` and `tts_models`
at the new `tts/model/vits_nepali_multispeaker/` checkpoint and renames the
legacy `Kriti-Neural-v1` identifier to `arclogi-vits-v1`. Safe to run on a
fresh database (the earlier migrations already seed the new paths) and on an
existing production database (this script rewrites the old single-speaker rows).

Run AFTER migrate_mlops_v2.py so the `provider` / `lifecycle_state` columns exist.
"""
import os
import sys
import uuid
import sqlite3

sys.path.append(os.getcwd())
from api.utils.config import settings

NEW_MODEL_PTH = "tts/model/vits_nepali_multispeaker/model.pth"
NEW_CONFIG = "tts/model/vits_nepali_multispeaker/config.json"
NEW_TAG = "arclogi-vits-v1"


def migrate():
    print(f"Switching TTS to multi-speaker arclogi-vits-v1 at {settings.DATABASE_PATH}...")
    conn = sqlite3.connect(settings.DATABASE_PATH)
    cur = conn.cursor()

    # --- model_versions: repoint the production TTS registry row ----------------
    mv_cols = [r[1] for r in cur.execute("PRAGMA table_info(model_versions)").fetchall()]
    if mv_cols:
        # Idempotency guard (audit H9): this is a ONE-TIME switch from the
        # legacy single-speaker Kriti model to arclogi-vits-v1. Once an
        # arclogi-vits-v1 row exists, the switch is already done — DO NOT rewrite
        # the registry again. Re-running unconditionally used to grab the
        # most-recent TTS row (which, after an operator promoted a new model via
        # the MLOps UI, is that newly-promoted row) and force it back to
        # arclogi-vits-v1, clobbering the promotion on every deploy.
        already = cur.execute(
            "SELECT id FROM model_versions WHERE model_type = 'tts' AND version_tag = ?",
            (NEW_TAG,),
        ).fetchone()
        if already:
            print(f"  model_versions: {NEW_TAG} already present ({already[0]}); leaving registry untouched.")
        else:
            row = cur.execute(
                "SELECT id FROM model_versions WHERE model_type = 'tts' "
                "ORDER BY is_active DESC, created_at DESC LIMIT 1"
            ).fetchone()

            sets = ["version_tag = ?", "file_path = ?", "config_path = ?",
                    "status = 'production'", "is_active = 1"]
            vals = [NEW_TAG, NEW_MODEL_PTH, NEW_CONFIG]
            if "provider" in mv_cols:
                sets.append("provider = 'vits'")
            if "artifact_uri" in mv_cols:
                sets.append("artifact_uri = ?")
                vals.append(NEW_MODEL_PTH)
            if "lifecycle_state" in mv_cols:
                sets.append("lifecycle_state = 'production'")

            if row:
                cur.execute("UPDATE model_versions SET is_active = 0 WHERE model_type = 'tts'")
                cur.execute(f"UPDATE model_versions SET {', '.join(sets)} WHERE id = ?", vals + [row[0]])
                print(f"  model_versions: repointed TTS row {row[0]} -> {NEW_TAG}")
            else:
                cols = ["id", "model_type", "version_tag", "file_path", "config_path",
                        "is_active", "status"]
                ins = [str(uuid.uuid4()), "tts", NEW_TAG, NEW_MODEL_PTH, NEW_CONFIG, 1, "production"]
                if "provider" in mv_cols:
                    cols.append("provider"); ins.append("vits")
                if "artifact_uri" in mv_cols:
                    cols.append("artifact_uri"); ins.append(NEW_MODEL_PTH)
                if "lifecycle_state" in mv_cols:
                    cols.append("lifecycle_state"); ins.append("production")
                cur.execute(
                    f"INSERT INTO model_versions ({','.join(cols)}) VALUES ({','.join('?' * len(cols))})",
                    ins,
                )
                print(f"  model_versions: inserted TTS row -> {NEW_TAG}")

    # --- tts_models: rename/repoint the admin-facing metadata row ----------------
    tm_cols = [r[1] for r in cur.execute("PRAGMA table_info(tts_models)").fetchall()]
    if tm_cols:
        cur.execute("UPDATE tts_models SET is_active = 0")
        arc = cur.execute(
            "SELECT id FROM tts_models WHERE name = 'arclogi-vits-v1' ORDER BY id LIMIT 1"
        ).fetchone()
        if arc:
            cur.execute("DELETE FROM tts_models WHERE name = 'Kriti-Neural-v1'")
            cur.execute(
                "UPDATE tts_models SET type = 'VITS Multi-Speaker', file_path = ?, "
                "config_path = ?, parameters = '86M', is_active = 1 WHERE id = ?",
                (NEW_MODEL_PTH, NEW_CONFIG, arc[0]),
            )
            print("  tts_models: consolidated -> arclogi-vits-v1")
        else:
            legacy = cur.execute(
                "SELECT id FROM tts_models WHERE name = 'Kriti-Neural-v1' ORDER BY id LIMIT 1"
            ).fetchone()
            if legacy:
                cur.execute(
                    "UPDATE tts_models SET name = 'arclogi-vits-v1', type = 'VITS Multi-Speaker', "
                    "file_path = ?, config_path = ?, parameters = '86M', is_active = 1 WHERE id = ?",
                    (NEW_MODEL_PTH, NEW_CONFIG, legacy[0]),
                )
                print("  tts_models: renamed Kriti-Neural-v1 -> arclogi-vits-v1")
            else:
                cur.execute(
                    "INSERT INTO tts_models (name, type, file_path, config_path, parameters, is_active) "
                    "VALUES ('arclogi-vits-v1', 'VITS Multi-Speaker', ?, ?, '86M', 1)",
                    (NEW_MODEL_PTH, NEW_CONFIG),
                )
                print("  tts_models: inserted -> arclogi-vits-v1")

    conn.commit()
    conn.close()
    print("TTS multi-speaker migration complete.")


if __name__ == "__main__":
    migrate()
