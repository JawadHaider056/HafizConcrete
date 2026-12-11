#!/usr/bin/env bash
# Encrypted native PostgreSQL backup (pg_dump custom format + AES-256 via gpg).
# Usage: DATABASE_URL=postgresql://... BACKUP_PASSPHRASE=... ./scripts/backup_pg.sh [output_dir]
set -euo pipefail
: "${DATABASE_URL:?DATABASE_URL is required}"
: "${BACKUP_PASSPHRASE:?BACKUP_PASSPHRASE is required}"
OUT_DIR="${1:-./backups}"; mkdir -p "$OUT_DIR"
STAMP="$(date -u +%Y%m%d-%H%M%S)"
FILE="$OUT_DIR/hafiz-pg-$STAMP.dump.gpg"
URL="${DATABASE_URL/postgresql+psycopg2:/postgresql:}"
pg_dump --format=custom --no-owner --no-privileges "$URL" \
  | gpg --batch --yes --pinentry-mode loopback --passphrase "$BACKUP_PASSPHRASE" --symmetric --cipher-algo AES256 -o "$FILE"
[ -s "$FILE" ] || { echo "Backup file is empty!" >&2; exit 1; }
echo "Backup written: $FILE ($(du -h "$FILE" | cut -f1))"
