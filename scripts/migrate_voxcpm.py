"""Register the VoxCPM2 multilingual / voice-cloning engine in model_versions.

Idempotent. Adds a single `provider='voxcpm'` TTS row so the MLOps registry and
the workspace engine picker can see VoxCPM, WITHOUT activating it — the Nepali
VITS model stays the single active TTS engine. VoxCPM runs as a parallel aux
lane (see ModelRegistry.get_aux), so it never evicts VITS.

Run AFTER migrate_tts_multispeaker.py (needs the `provider` column).
"""
import os
import sys
import uuid
import psycopg2

sys.path.append(os.getcwd())
from api.utils.config import settings

TAG = "voxcpm2-v1"
PROVIDER = "voxcpm"
# Not a local artifact — the sidecar pulls weights from HuggingFace. Stored for
# display/traceability only.
REPO = "openbmb/VoxCPM2"


def migrate():
    print(f"Registering VoxCPM2 engine ({TAG}) at {settings.DATABASE_URL}...")
    conn = psycopg2.connect(settings.DATABASE_URL)
    cur = conn.cursor()

    cur.execute("SELECT column_name FROM information_schema.columns WHERE table_name = 'model_versions'")
    cols = [r[0] for r in cur.fetchall()]
    if not cols:
        print("  model_versions table missing — run migrate_mlops.py first. Skipping.")
        conn.close()
        return

    existing = cur.execute(
        "SELECT id FROM model_versions WHERE model_type = 'tts' AND version_tag = %s",
        (TAG,),
    )
    already = cur.fetchone()
    if existing:
        print(f"  {TAG} already registered ({existing[0]}); leaving untouched.")
        conn.close()
        return

    # Insert as a NON-active, non-production aux engine.
    insert_cols = ["id", "model_type", "version_tag", "file_path", "is_active", "status"]
    vals = [str(uuid.uuid4()), "tts", TAG, REPO, False, "available"]
    if "provider" in cols:
        insert_cols.append("provider"); vals.append(PROVIDER)
    if "config_path" in cols:
        insert_cols.append("config_path"); vals.append("")
    if "artifact_uri" in cols:
        insert_cols.append("artifact_uri"); vals.append(REPO)
    if "lifecycle_state" in cols:
        insert_cols.append("lifecycle_state"); vals.append("available")
    if "shadow_percentage" in cols:
        insert_cols.append("shadow_percentage"); vals.append(0)

    cur.execute(
        f"INSERT INTO model_versions ({','.join(insert_cols)}) "
        f"VALUES ({','.join(['%s'] * len(insert_cols))})",
        vals,
    )
    print(f"  model_versions: inserted aux TTS row -> {TAG} (provider={PROVIDER}, inactive)")

    conn.commit()
    conn.close()
    print("VoxCPM registration complete. VITS remains the active TTS engine.")


if __name__ == "__main__":
    migrate()
