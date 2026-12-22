#!/usr/bin/env bash
# Local only. Exercise the real compression and rotation with fake Docker and S3.
set -euo pipefail
script="$(dirname "$0")/backup-db.sh"
work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
export PATH="$work:$PATH" RETENTION_DAYS=14
export BACKUP_S3_BUCKET="" CONTAINER=hgt-postgres

cat > "$work/docker" <<'SH'
#!/usr/bin/env bash
set -eu
[[ "$*" == "exec hgt-postgres pg_dump -U hgt hgt" ]]
cat "$BACKUP_DIR/data"
exit "${DUMP_EXIT:-0}"
SH
cat > "$work/aws" <<'SH'
#!/usr/bin/env bash
set -eu
[[ "$1 $2" == "s3 cp" && "$4" == "s3://test-hgt/hgt-backups/${3##*/}" ]]
[[ "$5 $6 $7" == "--sse AES256 --only-show-errors" ]]
cp "$3" "$BACKUP_DIR/upload"
exit "${COPY_EXIT:-0}"
SH
chmod +x "$work/docker" "$work/aws"

fixture() {
  export BACKUP_DIR="$work/$1"
  mkdir "$BACKUP_DIR"
  head -c 4096 /dev/urandom > "$BACKUP_DIR/data"
  old="$BACKUP_DIR/hgt-old.sql.gz"
  touch -t 202001010000 "$old"
}

fixture local
"$script"
[[ ! -e "$old" && ! -e "$BACKUP_DIR/upload" ]]
gzip -dc "$BACKUP_DIR"/hgt-*.sql.gz | cmp - "$BACKUP_DIR/data"

export BACKUP_S3_BUCKET=test-hgt
fixture remote
"$script"
[[ ! -e "$old" ]]
gzip -dc "$BACKUP_DIR/upload" | cmp - "$BACKUP_DIR/data"

fixture interrupted
if DUMP_EXIT=1 "$script"; then exit 1; fi
printf 'short' > "$BACKUP_DIR/data"
if "$script"; then exit 1; fi
[[ -e "$old" && ! -e "$BACKUP_DIR/upload" ]]
[[ -z "$(find "$BACKUP_DIR" -type f ! -name data ! -name hgt-old.sql.gz)" ]]

fixture invalid
if BACKUP_S3_BUCKET=s3://invalid/path "$script"; then exit 1; fi
[[ -e "$old" && ! -e "$BACKUP_DIR/upload" ]]

fixture offline
if COPY_EXIT=1 "$script"; then exit 1; fi
[[ -e "$old" ]]
cmp "$BACKUP_DIR"/hgt-[0-9]*.sql.gz "$BACKUP_DIR/upload"
echo "PASS backup, upload, failed dump, short dump, invalid destination and failed upload"
