#!/bin/bash
set -eu
source "$(dirname "$0")/env.sh"
cd "$OPENDGO_PROJECT"
mkdir -p output/route
case "${1:-}" in
 start)
   shift
   nohup "$SDK/bin/expand-route.sh" "$@" >>output/route/run.log 2>&1 </dev/null &
   echo "PID $! · ./scripts/expand-route.sh status"
   exit 0;;
 status)
   exec "$PYTHON" - <<'PY'
from pathlib import Path
import json,fcntl
d=Path('output/route')
with (d/'worker.lock').open('a') as lock:
 try:
  fcntl.flock(lock,fcntl.LOCK_EX|fcntl.LOCK_NB)
  print('未运行 · 最近一次状态')
 except BlockingIOError:print('运行中 · PID', (d/'worker.lock').read_text())
 if (d/'status.json').exists():
  s=json.loads((d/'status.json').read_text())
  if s.get('total') and 'done' in s:print(f"阶段 {s['stage']}   {s['done']}/{s['total']}   {100*s['done']/s['total']:.1f}%")
  print(json.dumps(s,indent=2,ensure_ascii=False))
PY
 ;;
 log) exec tail -n 5 -f output/route/run.log;;
esac
keep_awake "$PYTHON" -u "$SDK"/route/run.py "$@"
