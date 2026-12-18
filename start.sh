#!/usr/bin/env bash
# Starts the DefiMap dev server. Installs dependencies and creates .env.local when needed.
set -euo pipefail
cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js is missing. Install Node.js 20 or later." >&2
  exit 1
fi

if [ ! -f .env.local ]; then
  cp .env.example .env.local
  echo "Created .env.local from .env.example. Fill in the ArcGIS and Firebase keys, then run this script again." >&2
  exit 1
fi

if [ ! -d node_modules ] || [ package-lock.json -nt node_modules ]; then
  npm install
fi

exec npm run dev -- --open "$@"
