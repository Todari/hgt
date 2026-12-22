#!/usr/bin/env bash
# Daily Postgres backup for HGT. Run on the EC2 host via cron — see DEPLOY.md "백업".
#
# Dumps the dockerized Postgres (container `hgt-postgres`, works regardless of
# the host port mapping), gzips into $BACKUP_DIR, and keeps $RETENTION_DAYS days.
#
# Restore (into an empty `hgt` database):
#   gunzip -c /var/backups/hgt/hgt-YYYYMMDD-HHMMSS.sql.gz | docker exec -i hgt-postgres psql -U hgt -d hgt
set -euo pipefail
umask 077

BACKUP_DIR="${BACKUP_DIR:-/var/backups/hgt}"
CONTAINER="${CONTAINER:-hgt-postgres}"
RETENTION_DAYS="${RETENTION_DAYS:-14}"
BACKUP_S3_BUCKET="${BACKUP_S3_BUCKET:-}"

mkdir -p "$BACKUP_DIR"

out="$BACKUP_DIR/hgt-$(date +%Y%m%d-%H%M%S).sql.gz"
tmp="$(mktemp "$BACKUP_DIR/.hgt-XXXXXX")"
trap 'rm -f "$tmp"' EXIT

# pipefail makes a pg_dump failure fail the whole pipeline.
docker exec "$CONTAINER" pg_dump -U hgt hgt | gzip > "$tmp"
gzip -t "$tmp"

# A real gzipped dump of this schema is never this small — fail loudly instead
# of silently writing empty files while rotation deletes the good ones.
size="$(wc -c < "$tmp")"
if [ "$size" -lt 1024 ]; then
  echo "backup-db: dump suspiciously small (${size}B): $out" >&2
  exit 1
fi
ln "$tmp" "$out"
echo "backup-db: wrote $out (${size}B)"

# A failed upload must leave both the newest local dump and older copies intact.
if [[ -n "$BACKUP_S3_BUCKET" ]]; then
  if [[ ! "$BACKUP_S3_BUCKET" =~ ^[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]$ ]]; then
    echo "backup-db: BACKUP_S3_BUCKET must be a bucket name" >&2
    exit 1
  fi
  aws s3 cp "$out" "s3://$BACKUP_S3_BUCKET/hgt-backups/${out##*/}" --sse AES256 --only-show-errors
  echo "backup-db: copied ${out##*/} to S3"
fi

# Rotation: drop dumps older than $RETENTION_DAYS days.
[[ "$RETENTION_DAYS" =~ ^[1-9][0-9]*$ ]] || { echo "backup-db: invalid retention" >&2; exit 1; }
find "$BACKUP_DIR" -maxdepth 1 -type f -name 'hgt-*.sql.gz' -mtime "+$RETENTION_DAYS" -delete
