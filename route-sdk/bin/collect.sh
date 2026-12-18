#!/bin/bash
set -eu
source "$(dirname "$0")/env.sh"
export OPENDGO_SECTION=$("$PYTHON" -c 'import json,os;print(json.load(open(os.environ["OPENDGO_PROJECT"]+"/project.json"))["collection"]["id"])')
D="$OPENDGO_PROJECT/output/route/$OPENDGO_SECTION"
mkdir -p "$D"
case "${1:-status}" in
 start)
   read -r lo hi < <("$PYTHON" -c 'import json,os;c=json.load(open(os.environ["OPENDGO_PROJECT"]+"/project.json"))["collection"];print(c["fromKm"],c["toKm"])')
   "$PYTHON" - "$SDK" "$D" "$lo" "$hi" <<'PYTHON'
from pathlib import Path
import sys,subprocess,shutil,fcntl
sdk,d,lo,hi=sys.argv[1:]
for name,lock,log,cmd in [
 ('Map','worker.lock','run.log',[sdk+'/bin/expand-route.sh','--from-km',lo,'--to-km',hi,'--qwen','0']),
 ('POV','video.lock','video.log',(['caffeinate','-i'] if shutil.which('caffeinate') else [])+[sys.executable,'-u',sdk+'/route/video_scan.py'])]:
 if name=='POV' and not Path(cmd[-1]).exists():continue
 with (Path(d)/lock).open('a') as f:
  try:fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
  except BlockingIOError:print(name,'已运行');continue
 with (Path(d)/log).open('a') as file:
  p=subprocess.Popen(cmd,stdin=subprocess.DEVNULL,stdout=file,stderr=subprocess.STDOUT,start_new_session=True)
  print(name,'launcher',p.pid)
PYTHON
   ;;
 status) "$PYTHON" - "$D" <<'PY'
import json,fcntl,sys
from pathlib import Path
d=Path(sys.argv[1])
for name,lock,file in [('Map','worker.lock','status.json'),('POV','video.lock','video.json')]:
 with (d/lock).open('a') as f:
  try:
   fcntl.flock(f,fcntl.LOCK_EX|fcntl.LOCK_NB)
   print(name,'停止')
  except BlockingIOError:print(name,'运行中 PID',(d/lock).read_text())
  if (d/file).exists(): print(json.dumps(json.loads((d/file).read_text()),ensure_ascii=False,indent=2))
print(d)
PY
 ;;
 log) tail -n 4 -F "$D/run.log" "$D/video.log";;
 *) echo 'start | status | log';exit 1;;
esac
