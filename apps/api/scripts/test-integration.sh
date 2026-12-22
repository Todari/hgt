#!/usr/bin/env bash
# Every automated API check against a disposable local database: migrates and
# seeds it, starts the API, runs the scenario scripts, then stops the API.
# The scripts rewrite rounds and matching participation, so DATABASE_URL must be
# passed explicitly and must be local.
#
#   DATABASE_URL=postgres://hgt@127.0.0.1:5433/hgt_test pnpm --filter api test:integration
set -euo pipefail
cd "$(dirname "$0")/.."

if [[ ! "${DATABASE_URL:-}" =~ ^postgres(ql)?://([^/@]*@)?(localhost|127\.0\.0\.1)(:[0-9]+)?/[A-Za-z0-9_]+$ ]]; then
  echo "test-integration: set DATABASE_URL to a disposable local database" >&2
  exit 2
fi

# Exported values win over apps/api/.env, so no real provider is ever contacted.
export PORT="${PORT:-8098}" DATABASE_SSL=false ADMIN_TOKEN=integration-test
export FIREBASE_SERVICE_ACCOUNT="" SENTRY_DSN="" DEMO_ACCOUNTS="" MATCH_CRON_ENABLED=false
export HONGIK_ID="" HONGIK_PW="" HONGIK_ALLOWED_STATUSES="재학,휴학,졸업" MATCH_INACTIVE_DAYS=21
export HGT_QA_BASE="http://localhost:$PORT"

if curl -s -o /dev/null "$HGT_QA_BASE/health"; then
  echo "test-integration: port $PORT is already in use" >&2
  exit 2
fi

pnpm db:migrate
pnpm db:seed

node --import tsx src/index.ts &
api=$!
trap 'kill "$api" 2>/dev/null || true' EXIT
for _ in $(seq 30); do
  curl -fs -o /dev/null "$HGT_QA_BASE/health" && break
  kill -0 "$api"
  sleep 1
done
curl -fsS -o /dev/null "$HGT_QA_BASE/health"

for name in observability eligibility match-persistence matching launch chat ws e2e; do
  echo "== $name"
  node --import tsx "scripts/test-$name.ts"
done
echo "All API checks passed"
