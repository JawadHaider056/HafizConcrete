#!/usr/bin/env bash
# Restore an encrypted pg_dump backup into an EMPTY PostgreSQL database.
# Usage: TARGET_DATABASE_URL=postgresql://... BACKUP_PASSPHRASE=... ./scripts/restore_pg.sh backups/hafiz-pg-XXXX.dump.gpg
set -euo pipefail
: "${TARGET_DATABASE_URL:?TARGET_DATABASE_URL is required}"; : "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is required}"
FILE="${1:?backup file required}"
URL="${TARGET_DATABASE_URL/postgresql+psycopg2:/postgresql:}"
gpg --batch --yes --pinentry-mode loopback --passphrase "$BACKUP_PASSPHRASE" -d "$FILE" \
  | pg_restore --no-owner --no-privileges --exit-on-error -d "$URL"
echo "Restore finished. Now run: DATABASE_URL=\"$TARGET_DATABASE_URL\" python -m scripts.verify_db"
