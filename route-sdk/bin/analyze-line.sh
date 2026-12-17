#!/bin/bash
set -eu
source "$(dirname "$0")/env.sh"
cd "$OPENDGO_PROJECT"
keep_awake "$PYTHON" -u "$SDK"/buildings/run.py "$@"
