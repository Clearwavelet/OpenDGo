from tiles import *
from fallback import footprint, fallback_jobs
from scipy.spatial import cKDTree
import fcntl, os, shutil, argparse, time, csv, collections
import cluster, infer


def main():
    p = argparse.ArgumentParser(description=project["line"])
    p.add_argument("--from-km", type=float, default=project.get("extensionStartKm", 0))
    p.add_argument("--to-km", type=float, help=project["terminal"])
    p.add_argument("--radius", type=int, default=180)
    p.add_argument("--jobs", type=int, choices=range(1, 7), default=3)
    p.add_argument(
        "--qwen",
        type=int,
        default=100,
        help="maximum textured candidates (0 = cache only)",
    )
    p.add_argument("--plan-only", action="store_true")
    p.add_argument("--no-gsi", action="store_true")
    p.add_argument("--include-underground", action="store_true")
    a = p.parse_args()
    if (
        not 0 <= a.from_km < (float("inf") if a.to_km is None else a.to_km)
        or not 20 <= a.radius <= 350
        or a.qwen < 0
    ):
        p.error("check km, radius (20-350), qwen")
    lock = (out / "worker.lock").open("a")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise SystemExit("already running")
    lock.seek(0)
    lock.truncate()
    lock.write(str(os.getpid()))
    lock.flush()
    start = time.monotonic()
    errors = {}
    old = root / "output/buildings/catalog.json"
    prior = read(old) if old.exists() else []
    history = dict(
        previous_qwen=sum("qwen" in r for r in prior),
        previous_bound=sum(bool(r.get("bound")) for r in prior),
    )
    del prior

    def status(stage, **counts):
        s = dict(
            stage=stage,
            elapsed_s=int(time.monotonic() - start),
            errors=len(errors),
            **history,
            **counts,
        )
        print(s, flush=True)
        save(out / "status.json", s)
        save(out / "errors.json", errors)

    status("index")
    track, stations = railway()
    terminal = next(r for r in stations if r["name"] == project["terminal"])
    lo = a.from_km * 1000
    hi = terminal["m"] if a.to_km is None else min(a.to_km * 1000, track.length)
    history.update(extension_start_m=lo, terminal_m=hi)
    if lo >= hi:
        p.error("outside route")
    section = shapely.ops.substring(track, lo, hi)
    skip = [] if a.include_underground else sorted(project.get("skipSurfaceM", []))
    suffix = "-" + key(str(skip))[:8] if skip else ""
    dest = out / f"{lo:.0f}-{hi:.0f}-r{a.radius}{suffix}"
    if a.to_km is None:
        short = shapely.ops.substring(track, 0, hi)
        save(out / "short-stations.json", [r for r in stations if r["m"] <= hi])
        save(
            out / "short-route.json",
            shapely.get_coordinates(
                shapely.line_interpolate_point(short, np.r_[np.arange(0, hi, 2), hi])
            )
            .round(3)
            .tolist(),
        )
        save(
            out / "short-service.json",
            dict(
                origin=project["first"],
                destination=terminal["name"],
                service=project.get("service"),
                weekday=project.get("weekday"),
                stations="short-stations.json",
                routeXZ="short-route.json",
                previous="../buildings/catalog.json",
                previousGLBs="../../package/buildings/",
                extension=f"{dest.name}/catalog.json",
                **history,
            ),
        )
    # Keep chainages in the original coordinate system when excluding covered sections.
    spans, cursor = [], lo
    for left, right in skip:
        if left >= right:
            p.error("invalid skipSurfaceM interval")
        if cursor < min(left, hi):
            spans.append((cursor, min(left, hi)))
        cursor = max(cursor, right)
    if cursor < hi:
        spans.append((cursor, hi))
    if not spans:
        status("skipped", total=0)
        return
    visible = shapely.union_all([shapely.ops.substring(track, a, b) for a, b in spans])
    history["surface_spans_m"] = spans
    planall = plan(section, a.radius)
    for r in planall:
        r["m"] += round(lo)
    save(out / "plan.json", planall)
    errors.update(read(out / "index-errors.json"))
    selected = [
        r for r in planall if shapely.box(*r["region"]).distance(visible) <= a.radius
    ]
    tree = cKDTree(read(out / "route.json"))
    bins = {
        k
        for left, right in spans
        for k in range(int(left // 500), math.ceil(right / 500))
    }
    history["excluded_tiles"] = len(planall) - len(selected)
    extent = shapely.union_all([shapely.box(*r["region"]) for r in selected])
    gaps = {
        k
        for k in bins
        if shapely.ops.substring(
            track, max(lo, k * 500), min(hi, (k + 1) * 500)
        ).distance(extent)
        > a.radius
        or extent.is_empty
    }
    status(
        "plan",
        route_m=round(hi),
        stations=sum(s["m"] <= hi for s in stations),
        total=len(selected),
        gap_bins=len(gaps),
    )
    save(out / "gaps.json", sorted(gaps))
    with (out / "plan.csv").open("w", encoding="utf-8-sig") as fh:
        w = csv.writer(fh)
        w.writerow(["起点m", "终点m", "最近站", "候选分块", "索引状态"])
        for k in sorted(bins):
            seg = shapely.ops.substring(track, max(lo, k * 500), min(hi, (k + 1) * 500))
            hit = sum(
                shapely.box(*r["region"]).distance(seg) <= a.radius for r in selected
            )
            w.writerow(
                [
                    max(lo, k * 500),
                    min(hi, (k + 1) * 500),
                    min(stations, key=lambda s: abs(s["m"] - k * 500 - 250))["name"],
                    hit,
                    "有候选" if hit else "需备用轮廓",
                ]
            )
    if a.plan_only:
        return
    for d in ["facades", "tiles", "records"]:
        (dest / d).mkdir(parents=True, exist_ok=True)
    save(
        out / "current.json",
        dict(directory=dest.name, start_m=lo, end_m=hi, radius=a.radius),
    )

    def fetch(r):
        path = cache / "raw" / (r["key"] + ".b3dm")
        try:
            get(r["url"], path)
            raw = path.read_bytes()
            if len(raw) < 28 or int.from_bytes(raw[8:12], "little") != len(raw):
                path.unlink()
                get(r["url"], path)
            return path
        except Exception as e:
            return str(e)

    inventory = {}
    with ThreadPoolExecutor(a.jobs) as pool:
        for j, (r, path) in enumerate(zip(selected, pool.map(fetch, selected))):
            name = r["key"]
            try:
                if isinstance(path, str):
                    raise ValueError(path)
                file = dest / "records" / (name + ".json")
                rows = read(file) if file.exists() else None
                if (
                    rows is None
                    or (rows and not (dest / "tiles" / (name + ".glb")).exists())
                    or any(
                        not (dest / f["image"]).exists()
                        for row in rows
                        for f in row["faces"]
                    )
                ):
                    rows = process(r, path, dest, tree, a.radius, skip)
                    save(file, rows)
                for row in rows:
                    if lo <= row["station"] <= hi:
                        old = inventory.get(row["id"])
                        if old is None or len(old["faces"]) < len(row["faces"]):
                            inventory[row["id"]] = row
            except Exception as e:
                errors[r["url"]] = repr(e)
            status("plateau", done=j + 1, total=len(selected), objects=len(inventory))
    rows = list(inventory.values())
    counts = collections.Counter(r["station"] // 500 for r in rows)
    tex = collections.Counter(r["station"] // 500 for r in rows if r["faces"])
    gaps = bins - set(counts)
    save(dest / "inventory.json", rows)
    footprints = []
    if not a.no_gsi and gaps:
        jobs = fallback_jobs(track, gaps, a.radius)

        def fallback(job):
            try:
                return footprint(job, tree, gaps, a.radius)
            except Exception as e:
                return repr(e)

        with ThreadPoolExecutor(a.jobs) as pool:
            for j, (job, items) in enumerate(zip(jobs, pool.map(fallback, jobs))):
                if isinstance(items, str):
                    errors[str(job)] = items
                else:
                    footprints.extend(
                        x
                        for x in items
                        if any(a <= x["station"] <= b for a, b in spans)
                    )
                if j % 5 == 0:
                    status(
                        "gsi", done=j + 1, total=len(jobs), fragments=len(footprints)
                    )
    save(dest / "footprints.json", footprints)
    fc = collections.Counter(x["station"] // 500 for x in footprints)
    with (dest / "coverage.csv").open("w", encoding="utf-8-sig") as fh:
        w = csv.writer(fh)
        w.writerow(
            [
                "起点m",
                "终点m",
                "最近站",
                "PLATEAU建筑",
                "有展开立面",
                "GSI轮廓片段",
                "状态",
            ]
        )
        for k in sorted(bins):
            w.writerow(
                [
                    max(lo, k * 500),
                    min(hi, k * 500 + 500),
                    min(stations, key=lambda s: abs(s["m"] - k * 500 - 250))["name"],
                    counts[k],
                    tex[k],
                    fc[k],
                    "有纹理"
                    if tex[k]
                    else "仅几何"
                    if counts[k]
                    else "仅轮廓"
                    if fc[k]
                    else "待核查",
                ]
            )
    status("cluster", buildings=len(rows), textured=sum(tex.values()))
    cluster.out = dest
    infer.out = dest
    # Keep shared model and Qwen cache, isolate per-section DINO vectors.
    queue = []
    chunks = collections.defaultdict(list)
    for row in rows:
        row["tri"] = range(sum(t[2] for t in row["ranges"]))
        chunks[row["station"] // 3000].append(row)
    for seq, (k, g) in enumerate(sorted(chunks.items())):
        status("cluster", done=seq, total=len(chunks), km=k * 3)
        folder = cache / dest.name / str(k)
        folder.mkdir(parents=True, exist_ok=True)
        cluster.work = folder
        queue.extend(cluster.cluster(g))
        for r in g:
            r["cluster"] = str(k) + "-" + r["cluster"]
            del r["tri"]
    for r in queue:
        q = infer.review(r)
        if q:
            r["qwen"] = q
    todo = sorted(
        queue, key=lambda r: -(r["score"] + 0.15 * r.get("representative", False))
    )[: a.qwen]
    history.update(
        extension_cache_hits=sum("qwen" in r for r in queue),
        selected_cached=sum("qwen" in r for r in todo),
        new_qwen=0,
    )
    consecutive = 0
    for i, r in enumerate(todo):
        if "qwen" not in r:
            try:
                r["qwen"] = infer.review(r, True)
                history["new_qwen"] += 1
                consecutive = 0
            except Exception as e:
                errors[r["id"]] = repr(e)
                consecutive += 1
        status("qwen", done=i + 1, total=len(todo))
        if consecutive >= 4:
            break
    save(dest / "catalog.json", rows)
    review = []
    for r in sorted(
        rows,
        key=lambda x: x["score"] + 0.08 * x.get("qwen", {}).get("rare", False),
        reverse=True,
    ):
        if (
            r["distance"] < 100
            and r["score"] > 0.75
            and all(abs(r["station"] - o["station"]) > 120 for o in review)
        ):
            review.append(r)
        if len(review) >= 20:
            break
    save(dest / "S-review.json", review)
    save(
        dest / "missing.json",
        [
            dict(id=r["id"], m=r["station"], tile=r["tile"], center=r["center"])
            for r in rows
            if r["distance"] <= 60
            and (
                not r["faces"]
                or (r.get("qwen") and all(x == "unknown" for x in r["qwen"]["layouts"]))
            )
        ],
    )
    status(
        "partial" if errors else "complete",
        folder=dest.name,
        tiles=len(selected),
        buildings=len(rows),
        textured=sum(tex.values()),
        gsi_fragments=len(footprints),
        empty_bins=len(gaps - set(fc)),
        qwen=sum("qwen" in r for r in rows),
        S_review=len(review),
    )
    if errors:
        raise SystemExit(2)


if __name__ == "__main__":
    main()
