from geometry import *
from collections import Counter, defaultdict
import struct, html, shutil


def parameters(r, face, i):
    q = r.get("qwen", {})
    layout = q.get("layouts", [])[i] if q and i < 4 else "auto"
    material = q.get("material", "unknown")
    if material == "unknown":
        material = r.get("prior", "unknown")
    cols = face["cols"]
    rows = face["rows"]
    w, h = face["width"], face["height"]

    def valid(n, s, low, high):
        return n > 0 and low <= s / n <= high

    # Permit uncertain photos to supply wall colour only, never synthetic atlas windows.
    rejected = layout == "unknown" or face["contrast"] < 6
    n = q.get("cols", 0) if i == 0 else 0
    levels = q.get("rows", 0) if i == 0 else 0
    if (
        rejected
        or not valid(len(cols), w, 1.6, 6)
        or (len(cols) > 1 and min(np.diff(cols)) * w < 1.2)
    ):
        cols = []
    if rejected or not valid(len(rows), h, 2.5, 4.8):
        rows = []
    if not valid(levels, h, 2.5, 4.8):
        levels = len(rows)
    if not valid(n, w, 1.6, 6):
        n = len(cols)
    if rejected:
        n = levels = 0
    if len(cols) != n:
        cols = []
    if layout == "auto" and cols:
        layout = "grid"
    color = (
        int.from_bytes(bytes(face["rgb"]), "big")
        if layout != "unknown" and min(face["rgb"]) > 18
        else -1
    )
    return [color, layout, n, levels, cols, material]


def publish(rows):
    groups = defaultdict(list)
    exported = 0
    for r in rows:
        groups[r["tile"]].append(r)
        r["bound"] = False
        for i, f in enumerate(r["faces"]):
            f["params"] = parameters(r, f, i)
    base = package / "plateau"
    folder = out / "tiles"
    folder.mkdir(exist_ok=True)
    for tile, parts in groups.items():
        name = tile + ".glb"
        original = np.concatenate([x for x, _, _ in triangles(src / name)])
        lookup = {}
        for r in parts:
            for f in r["faces"]:
                for k in f["tri"]:
                    lookup[original[k].tobytes()] = (r, f)
        data = (base / name).read_bytes()
        j, v, a, ps = load(base / name)
        for p in ps:
            if j["materials"][p["material"]]["name"] != "wall" or not lookup:
                continue
            tris = a(p["attributes"]["POSITION"])[a(p["indices"]).reshape(-1, 3)]
            info = {}
            for i, tri in enumerate(tris):
                pair = lookup.get(tri.tobytes())
                if pair:
                    r, f = pair
                    info[str(i)] = f["params"]
                    r["bound"] = True
            if info:
                p.setdefault("extras", {})["facades"] = info
                exported += len(info)
        chunk = json.dumps(j, separators=(",", ":")).encode()
        chunk += b" " * (-len(chunk) % 4)
        tail = data[20 + int.from_bytes(data[12:16], "little") :]
        tmp = folder / (name + ".tmp")
        tmp.write_bytes(
            data[:8]
            + struct.pack("<II", 20 + len(chunk) + len(tail), len(chunk))
            + b"JSON"
            + chunk
            + tail
        )
        tmp.replace(folder / name)
    for name in ["tileset.json", "terrain.glb", "sources.txt"]:
        if (base / name).exists():
            shutil.copyfile(base / name, folder / name)
    return exported


def report(rows):
    # Only spatial hints from the calibrated sample, not the unlocated line detections.
    old = root / "output/facades/site/catalog.json"
    if old.exists():
        loc = [r for r in read(old) if r["result"]["type"] == "building"]
        for tile in {r["tile"] for r in rows if 550 < r["station"] < 950}:
            t = np.concatenate(
                [x for x, _, _ in triangles(src / (tile + ".glb"))]
            ).astype(float)
            for r in rows:
                if r["tile"] != tile or not 550 < r["station"] < 950:
                    continue
                tri = t[r["tri"]]
                norm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
                tri = tri[np.abs(norm[:, 1]) < 0.12 * np.linalg.norm(norm, axis=1)][
                    :, :, [0, 2]
                ]
                if not len(tri):
                    continue
                edge = np.roll(tri, -1, axis=1) - tri
                den = np.maximum(1e-9, (edge * edge).sum(2))
                for obs in loc:
                    delta = np.array(obs["position"])[[0, 2]] - tri
                    dist = np.linalg.norm(
                        delta
                        - edge * np.clip((edge * delta).sum(2) / den, 0, 1)[:, :, None],
                        axis=2,
                    ).min()
                    if dist < 4:
                        r.setdefault("povHints", []).append(
                            [obs["key"], round(float(dist), 2)]
                        )
    pool = sorted(
        rows,
        key=lambda r: r["score"] + 0.08 * r.get("qwen", {}).get("rare", False),
        reverse=True,
    )
    queue = []
    for r in pool:
        if r["distance"] > 110 or r["score"] + 0.08 * r.get("qwen", {}).get(
            "rare", False
        ) < (0.76 if r["faces"] else 0.83):
            continue
        if any(
            o["cluster"] == r["cluster"] and abs(o["station"] - r["station"]) < 150
            for o in queue
        ):
            continue
        queue.append(r)
        if len(queue) == 20:
            break
    for r in rows:
        r.pop("tri")
        for f in r["faces"]:
            f.pop("tri")
    write(out / "catalog.json", rows)
    write(out / "S-review.json", queue)
    clusters = defaultdict(list)
    for r in rows:
        clusters[r["cluster"]].append(r)
    pages = [
        """<!doctype html><meta charset=utf-8><title>OpenDGo · 建筑复核</title><style>body{background:#101824;color:#eef3f5;font:16px system-ui;margin:4vw}small,a{color:#88d8d4}article{background:#1b2839;padding:16px;margin:10px;display:inline-block;vertical-align:top;width:360px;border-radius:9px}img{width:48%;height:115px;object-fit:contain;background:#0b111b}summary{padding:10px;cursor:pointer}p{line-height:1.6}</style><h1>OpenDGo · 建筑复核</h1><p>按线路里程估算位置 · S 级仅待复核 · T 有纹理 / G 几何 / N 噪声分组</p>"""
    ]

    def card(r):
        q = r.get("qwen", {})
        images = "".join(
            f'<a href="{f["image"]}"><img loading="lazy" src="{f["image"]}"></a>'
            for f in r["faces"][:4]
        )
        return f"""<article><b>{r["id"]} · {r["cluster"]}</b><p><small>{r["station"]} m · 距轨约 {r["distance"]} m · 评分 {r["score"]}</small><br>包围盒 {r["size"]} m</p>{images}<p>{q.get("type", "未判定")} / {q.get("material", "—")} · {html.escape(q.get("note", ""))}</p><small>贴图面 {len(r["faces"])} · 游戏几何匹配 {r["bound"]} · POV 线索 {r.get("povHints", [])}</small></article>"""

    pages.append("<h2>S 级候选</h2>" + "".join(map(card, queue)) + "<h2>全部分组</h2>")
    for k, g in sorted(clusters.items()):
        pages.append(
            f"<details><summary>{k} · {len(g)} 个构件</summary>"
            + "".join(map(card, g))
            + "</details>"
        )
    write(out / "review.html", "".join(pages))
    return len(queue)
