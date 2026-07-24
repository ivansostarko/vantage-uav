#!/usr/bin/env bash
# Destroy and rebuild the LOCAL D1 schema, then reseed.
set -euo pipefail
cd "$(dirname "$0")/.."
DB="${D1_DATABASE_NAME:-vantage_uav}"
echo "→ dropping local tables"
npx wrangler d1 execute "$DB" --local --command \
 "DROP TABLE IF EXISTS race_results; DROP TABLE IF EXISTS scores; DROP TABLE IF EXISTS mission_progress; DROP TABLE IF EXISTS user_settings; DROP TABLE IF EXISTS sessions; DROP TABLE IF EXISTS pilot_stats; DROP TABLE IF EXISTS users; DROP TABLE IF EXISTS race_tracks; DROP TABLE IF EXISTS missions; DROP TABLE IF EXISTS drones;"
bash scripts/db-migrate.sh local
bash scripts/db-seed.sh local
echo "✔ local database reset"
