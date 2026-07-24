#!/usr/bin/env bash
# Syntax-check every JS file in the project (worker + client).
set -euo pipefail
cd "$(dirname "$0")/.."
FAIL=0
while IFS= read -r f; do
  node --check "$f" >/dev/null 2>&1 || { echo "✘ $f"; node --check "$f" || true; FAIL=1; }
done < <(find src public/js -name '*.js')
[ $FAIL -eq 0 ] && echo "✔ all JavaScript files pass syntax check"
exit $FAIL
