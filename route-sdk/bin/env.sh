#!/bin/bash
SDK=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$SDK/.."
export PATH="/opt/homebrew/bin:$PATH" OPENBLAS_NUM_THREADS=1 OMP_NUM_THREADS=2
export OPENDGO_PROJECT="$(node -p "require('node:path').resolve(process.env.OPENDGO_PROJECT||require('./opendgo.json').project)")"
PYTHON=${OPENDGO_PYTHON:-"$SDK/.venv/bin/python"}
keep_awake() {
  if command -v caffeinate >/dev/null; then exec caffeinate -i "$@"; else exec "$@"; fi
}
