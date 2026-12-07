#!/usr/bin/env bash
# Sobe o Next.js com as variáveis geradas por scripts/local/up.sh.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT"
if [[ ! -f scripts/local/app.env ]]; then
  echo "Rode bash scripts/local/up.sh antes." >&2
  exit 1
fi
set -a
# shellcheck disable=SC1091
source scripts/local/app.env
set +a
exec npm run dev -- --hostname 127.0.0.1 --port 3000
