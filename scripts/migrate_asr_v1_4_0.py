"""Reseed the ASR registry rows for the v1.4.0 MMS-300M + KenLM model.

Updates the production rows in two tables:

  asr_models       — legacy table read by /api/v1/admin/models/asr
  model_versions   — modern registry consumed by ModelRegistry / MLOps

Idempotent — safe to run repeatedly.
"""
import json
import os
import psycopg2
import sys
import uuid
from pathlib import Path

sys.path.append(os.getcwd())
from api.utils.config import settings  # noqa: E402

NEW_VERSION = "v1.4.0-mms300m-kenlm"
NEW_NAME = "MMS-300M Nepali"
NEW_PARAMS = "300M"
NEW_DATASET = "OpenSLR-43 + Common Voice (158K utts)"
NEW_FILE_PATH = "asr/model/wav2vec2-mms300m-nepali/final"
NEW_CONFIG_PATH = "asr/model/wav2vec2-mms300m-nepali/final/vocab.json"
NEW_LM_PATH = "asr/model/wav2vec2-mms300m-nepali/lm/nepali_4gram_unpruned.arpa"

# v1.4.0 production metrics (held-out test set, n=3947, KenLM 4-gram unpruned)
NEW_METRICS = {
    "wer": 0.0901,
    "cer": 0.0235,
    "decoder": "kenlm-4gram-unpruned",
    "lm_alpha": 0.5,
    "lm_beta": 0.5,
    "beam_width": 100,
    "test_n": 3947,
    "greedy_wer": 0.1954,
    "greedy_cer": 0.0436,
    "base_model": "facebook/mms-300m",
    "delta_vs_baseline_wer_pp": -11.88,
    "delta_vs_baseline_cer_pp": -2.43,
}

# wer_score / cer_score in asr_models are stored as percentages
WER_PCT = round(NEW_METRICS["wer"] * 100, 2)
CER_PCT = round(NEW_METRICS["cer"] * 100, 2)


def _ensure_metrics_columns(cur: any) -> None:
    """Make sure model_versions has the columns we want to write."""
    existing = {row[0] for row in cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name = 'model_versions'")}
    if "metrics_json" not in existing:
        cur.execute("ALTER TABLE model_versions ADD COLUMN metrics_json TEXT")
    if "config_path" not in existing:
        cur.execute("ALTER TABLE model_versions ADD COLUMN config_path TEXT")
    if "lifecycle_state" not in existing:
        cur.execute(
            "ALTER TABLE model_versions ADD COLUMN lifecycle_state TEXT DEFAULT 'staged'"
        )


def main() -> None:
    db_path = Path(settings.DATABASE_URL)
    if not db_path.exists():
        print(f"Database missing at {db_path} — nothing to migrate.")
        return

    print(f"Reseeding ASR rows for {NEW_VERSION} in {db_path}…")
    conn = psycopg2.connect(db_path)

    cur = conn.cursor()

    # ── asr_models (legacy display table) ──────────────────────────────────
    cur.execute("DELETE FROM asr_models WHERE name = 'XLSR-53 Nepali'")
    cur.execute("UPDATE asr_models SET is_active = FALSE")  # ensure single active

    cur.execute(
        """
        INSERT OR REPLACE INTO asr_models
        (name, version, file_path, wer_score, cer_score, dataset_source, parameters, is_active)
        VALUES (%s, %s, %s, %s, %s, %s, %s, TRUE)
        """,
        (NEW_NAME, NEW_VERSION, NEW_FILE_PATH, WER_PCT, CER_PCT, NEW_DATASET, NEW_PARAMS),
    )

    # ── model_versions (modern registry) ───────────────────────────────────
    _ensure_metrics_columns(cur)

    metrics_json = json.dumps(NEW_METRICS, ensure_ascii=False)

    existing = cur.execute(
        "SELECT id FROM model_versions WHERE model_type = 'asr' ORDER BY is_active DESC, created_at DESC LIMIT 1"
    )
    already = cur.fetchone()
    if existing:
        version_id = existing["id"]
        cur.execute(
            """
            UPDATE model_versions
               SET version_tag = %s,
                   file_path = %s,
                   config_path = %s,
                   provider = 'default',
                   framework = 'pytorch',
                   artifact_uri = %s,
                   metrics_json = %s,
                   is_active = TRUE,
                   status = 'production',
                   lifecycle_state = 'production'
             WHERE id = %s
            """,
            (
                NEW_VERSION,
                NEW_FILE_PATH,
                NEW_CONFIG_PATH,
                NEW_FILE_PATH,
                metrics_json,
                version_id,
            ),
        )
        # Archive any other ASR rows so only one is active
        cur.execute(
            "UPDATE model_versions SET is_active = FALSE, status = 'archived' "
            "WHERE model_type = 'asr' AND id != %s",
            (version_id,),
        )
        action = "updated"
    else:
        version_id = str(uuid.uuid4())
        cur.execute(
            """
            INSERT INTO model_versions
            (id, model_type, version_tag, file_path, config_path, provider, framework,
             artifact_uri, metrics_json, is_active, status, lifecycle_state)
            VALUES (%s, 'asr', %s, %s, %s, 'default', 'pytorch', %s, %s, TRUE, 'production', 'production')
            """,
            (
                version_id,
                NEW_VERSION,
                NEW_FILE_PATH,
                NEW_CONFIG_PATH,
                NEW_FILE_PATH,
                metrics_json,
            ),
        )
        action = "inserted"

    conn.commit()
    conn.close()

    print(f"  asr_models : reseeded → {NEW_NAME} {NEW_VERSION} (WER {WER_PCT}% · CER {CER_PCT}%)")
    print(f"  model_versions : {action} {version_id}")
    print(f"  artifact path  : {NEW_FILE_PATH}")
    print(f"  KenLM artifact : {NEW_LM_PATH}")
    print("Done.")


if __name__ == "__main__":
    main()
