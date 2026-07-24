#!/usr/bin/env bash
# Apply every migrations/*.sql in order. Usage: db-migrate.sh [local|remote]
set -euo pipefail
cd "$(dirname "$0")/.."
TARGET="${1:-local}"; FLAG="--local"; [ "$TARGET" = "remote" ] && FLAG="--remote"
DB="${D1_DATABASE_NAME:-vantage_uav}"
for f in migrations/*.sql; do
  echo "→ applying $f ($TARGET)"
  npx wrangler d1 execute "$DB" $FLAG --file "$f"
done
echo "✔ migrations applied to $TARGET"
