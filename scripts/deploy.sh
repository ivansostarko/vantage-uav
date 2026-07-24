#!/usr/bin/env bash
# One-shot production deploy: checks, remote migrations, seed, publish.
set -euo pipefail
cd "$(dirname "$0")/.."
bash scripts/check.sh
bash scripts/db-migrate.sh remote
bash scripts/db-seed.sh remote
npx wrangler deploy
echo "✔ live at https://uav.sostarko.me"
