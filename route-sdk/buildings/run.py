"""Local batch job. Inputs and intermediate predictions never leave this machine."""

import argparse, fcntl, os, time, subprocess, shutil
from cluster import cluster
from geometry import *
from infer import review
from export import publish, report
from collections import Counter, defaultdict


def main():
    p = argparse.ArgumentParser()
    p.add_argument(
        "--limit",
        type=int,
        default=200,
        help="Qwen priority prefix (0 for cached predictions only)",
    )
    p.add_argument("--all", action="store_true", help="review all textured components")
    p.add_argument(
        "--no-publish",
        action="store_true",
        help="do not copy enhanced GLBs to package/buildings",
    )
    args = p.parse_args()
    if args.limit < 0:
        p.error("negative limit")
    lock = (out / "worker.lock").open("a")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise SystemExit("already running")
    lock.seek(0)
    lock.truncate()
    lock.write(str(os.getpid()))
    lock.flush()
    t = time.monotonic()
    state = {}

    def status(stage, **kw):
        state.update(stage=stage, elapsed_s=round(time.monotonic() - t), **kw)
        write(out / "status.json", state)
        print(state, flush=True)

    status("extract")
    subprocess.run(["node", str(sdk / "pack.mjs"), str(root)], cwd=root, check=True)
    route = work / "route.json"
    tree = cKDTree(np.array(read(route))[:, [0, 2]])
    rows = []
    paths = sorted(src.glob(project.get("tileGlob", "[0-9]*.glb")))
    if not paths or set(p.name for p in paths) != set(
        p.name
        for p in (package / "plateau").glob(project.get("tileGlob", "[0-9]*.glb"))
    ):
        raise ValueError("incomplete local GLBs")
    for i, path in enumerate(paths):
        cache = work / "tiles" / (path.stem + ".json")
        version = digest(
            Path(__file__).with_name("geometry.py").read_bytes()
            + path.read_bytes()
            + route.read_bytes()
        )
        c = read(cache) if cache.exists() else {}
        if c.get("version") != version or any(
            not (out / f["image"]).is_file() for r in c["rows"] for f in r["faces"]
        ):
            c = dict(version=version, rows=extract(path, tree))
            write(cache, c)
        rows.extend(c["rows"])
        if i % 30 == 0:
            print("GLB", i, len(paths))
    status(
        "cluster",
        tiles=len(paths),
        components=len(rows),
        walls=sum(len(r["faces"]) for r in rows),
        route_m=tree.n - 1,
    )
    queue = cluster(rows)
    for r in queue:
        cached = review(r)
        if cached:
            r["qwen"] = cached
    selected = queue if args.all else queue[: args.limit]
    pending = [r for r in selected if "qwen" not in r]
    fail = {}

    def progress(stage):
        status(
            stage,
            textured=len(queue),
            target=len(selected),
            done=sum("qwen" in r for r in selected),
            cached_total=sum("qwen" in r for r in queue),
            errors=len(fail),
        )
        write(out / "errors.json", fail)

    progress("qwen")
    consecutive = 0
    for r in pending:
        try:
            r["qwen"] = review(r, True)
            consecutive = 0
        except (ValueError, KeyError, TypeError, IndexError, OSError) as exc:
            fail[r["id"]] = str(exc)
            consecutive += 1
            print("Qwen failed", r["id"], repr(exc))
        progress("qwen")
        if consecutive >= 4:
            print(
                "Qwen unavailable, exporting partial results. Restart after checking oMLX."
            )
            break
    groups = defaultdict(Counter)
    for r in queue:
        m = r.get("qwen", {}).get("material", "unknown")
        if m != "unknown" and not r["outlier"]:
            groups[r["cluster"]][m] += 1
    for r in queue:
        c = groups[r["cluster"]]
        if c and c.most_common(1)[0][1] >= max(2, 0.75 * c.total()):
            r["prior"] = c.most_common(1)[0][0]
    progress("export")
    bound = publish(rows)
    n = report(rows)
    if not args.no_publish:
        dest = package / "buildings"
        dest.mkdir(exist_ok=True)
        for f in (out / "tiles").iterdir():
            if f.suffix not in [".glb", ".txt", ".json"]:
                continue
            tmp = dest / (f.name + ".tmp")
            shutil.copyfile(f, tmp)
            tmp.replace(dest / f.name)
    status(
        "partial" if fail else "complete",
        bound_triangles=bound,
        bound_components=sum(r["bound"] for r in rows),
        S_review=n,
        groups=len(set(r["cluster"] for r in rows)),
        published=not args.no_publish,
    )
    if fail:
        raise SystemExit(2)


if __name__ == "__main__":
    main()
