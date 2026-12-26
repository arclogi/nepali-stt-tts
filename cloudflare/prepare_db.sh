#!/usr/bin/env bash
# Creates the tables in an empty database and registers the bundled models.
# Every step can be run again safely.
set -euo pipefail

: "${DATABASE_URL:?Set DATABASE_URL}"
: "${ADMIN_PASSWORD:?Set ADMIN_PASSWORD}"
export SECRET_KEY="${SECRET_KEY:-unused-by-migrations}"

for step in migrate_db migrate_training migrate_mlops migrate_mlops_v2 \
    migrate_user_history migrate_tts_multispeaker migrate_api_tokens \
    migrate_user_tier migrate_user_credits migrate_upgrade_requests seed_models; do
    echo "== $step"
    # These scripts print the connection string, password included.
    python "scripts/$step.py" 2>&1 | sed -E 's#(postgres(ql)?://[^:]+:)[^@]+@#\1***@#g'
done
