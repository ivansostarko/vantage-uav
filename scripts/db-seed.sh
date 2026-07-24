#!/usr/bin/env bash
# Load seed data. Usage: db-seed.sh [local|remote]
set -euo pipefail
cd "$(dirname "$0")/.."
TARGET="${1:-local}"; FLAG="--local"; [ "$TARGET" = "remote" ] && FLAG="--remote"
DB="${D1_DATABASE_NAME:-vantage_uav}"
for f in seeds/*.sql; do
  echo "→ seeding $f ($TARGET)"
  npx wrangler d1 execute "$DB" $FLAG --file "$f"
done
echo "✔ seed data loaded into $TARGET"
