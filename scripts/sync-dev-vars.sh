#!/usr/bin/env bash
# Mirror the secrets wrangler dev needs from .env into .dev.vars
set -euo pipefail
cd "$(dirname "$0")/.."
[ -f .env ] || { echo ".env missing — run: make setup"; exit 1; }
source .env
cat > .dev.vars << VARS
AUTH_SECRET=${AUTH_SECRET:-dev_secret_do_not_use_in_prod}
VARS
echo "✔ .dev.vars synced"
