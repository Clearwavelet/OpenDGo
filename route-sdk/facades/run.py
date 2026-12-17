"""Offline by default. Run from any working directory."""

from pathlib import Path
import argparse, os, subprocess, sys, json, time

base = Path(__file__).resolve().parent
p = argparse.ArgumentParser()
p.add_argument("--job", type=Path, default=base / "sample.json")
p.add_argument(
    "--local-qwen",
    action="store_true",
    help="allow missing VLM results to be computed on loopback",
)
p.add_argument(
    "--from-stage",
    choices=["extract", "infer", "catalog", "assemble"],
    default="extract",
)
p.add_argument(
    "--scaffold-only",
    action="store_true",
    help="no dependency on the previous project scene",
)
a = p.parse_args()
cfg = json.loads(a.job.read_text())
env = dict(
    os.environ,
    JOB=str(a.job.resolve()),
    CACHE_ONLY="0" if a.local_qwen else "1",
    SCAFFOLD="0",
)


def run(*args, **settings):
    print("Running", args, flush=True)
    subprocess.run(args, env={**env, **settings}, cwd=base, check=True)


t = time.monotonic()
stages = ["extract", "infer", "catalog"]
for stage in stages[(stages + ["assemble"]).index(a.from_stage) :]:
    run(sys.executable, stage + ".py")
run(sys.executable, "assemble.py", SCAFFOLD="1")
if cfg.get("reference") and not a.scaffold_only:
    run(sys.executable, "assemble.py")
    run("node", "bundle.mjs")
    run(sys.executable, "publish.py")
run(sys.executable, "handoff.py")
run(
    sys.executable,
    "verify.py",
    SCAFFOLD=str(int(a.scaffold_only or not cfg.get("reference"))),
)
print("Elapsed %.2f seconds" % (time.monotonic() - t))
