"""GSI road centre lines -> terrain-fitted streets, curb furniture and planting."""

from ground import rail, track, root, package, out, np, cv2, path, masks
from ortho import pixels, keys, vectors
from index import local, save, read
from collections import defaultdict, Counter
from functools import lru_cache
import shapely as sh
from shapely.geometry import LineString, Point, Polygon
from scipy.spatial import cKDTree
import random, struct, math, json

cfg = read(root / "source/data/streets.config.json")
target = package / "streets"
target.mkdir(exist_ok=True)
rng = random.Random(84201)
size = cfg["chunk"]
groups = defaultdict(lambda: dict(roads=[], cars=[], poles=[], wires=[], plants=[]))
counts = Counter()
report = out / "streets"
report.mkdir(exist_ok=True)


@lru_cache(64)
def tile(x, y):
    data = (package / f"ground/{x}-{y}.glb").read_bytes()
    n = struct.unpack_from("<I", data, 12)[0]
    desc = json.loads(data[20 : 20 + n])
    a = desc["accessors"][0]
    count = a["count"]
    side = math.isqrt(count)
    if side * side != count:
        raise ValueError("Expected square terrain grid")
    offset = 28 + n + desc["bufferViews"][a["bufferView"]]["byteOffset"]
    return np.frombuffer(data, dtype="<f4", offset=offset, count=count * 3).reshape(
        side, side, 3
    )[:, :, 1]


def heights(points):
    uv = pixels(points) / 256
    result = np.full(len(points), np.nan)
    for x, y in np.unique(np.floor(uv).astype(int), axis=0):
        ids = np.flatnonzero((np.floor(uv) == [x, y]).all(1))
        try:
            grid = tile(x, y)
        except FileNotFoundError:
            continue
        u, v = ((uv[ids] - [x, y]) * (len(grid) - 1)).T
        i, j = u.astype(int), v.astype(int)
        a, b = u - i, v - j
        # Same diagonal as the rendered terrain.
        result[ids] = np.where(
            a + b <= 1,
            grid[j, i] * (1 - a - b) + grid[j, i + 1] * a + grid[j + 1, i] * b,
            grid[j + 1, i + 1] * (a + b - 1)
            + grid[j, i + 1] * (1 - b)
            + grid[j + 1, i] * (1 - a),
        )
    return result


def corridor(points):
    d, m = rail.query(points)
    f = track[np.minimum(len(track) - 1, m + 2)] - track[np.maximum(m - 2, 0)]
    r = f[:, [2, 0]] * [-1, 1]
    r /= np.linalg.norm(r, axis=1)[:, None]
    x = ((points - track[m][:, [0, 2]]) * r).sum(1)
    left = np.full(len(m), -5.0)
    right = np.full(len(m), 5.0)
    for start, a, b in cfg["clearance"]:
        left[m >= start] = a
        right[m >= start] = b
    clear = np.maximum(left - x, x - right)
    allowed = (d <= cfg["radius"]) & (m >= cfg["start"])
    for a, b in cfg["skip"]:
        allowed &= ~((m >= a) & (m <= b))
    for a, b, w in cfg["reserved"]:
        allowed &= ~((m >= a) & (m <= b) & (d < w))
    return m, d, np.where(allowed, clear, -1000)


def features():
    roads = defaultdict(list)
    barriers = []
    edges = []
    for x, y in sorted({(i // 2, j // 2) for i, j in keys()}):
        layers = vectors(x, y)
        for name in ["road", "building", "waterarea"]:
            layer = layers.get(name, {})

            def enu(coords):
                a, b = (np.array(coords, dtype=float) / layer["extent"]).T
                return local(
                    np.c_[
                        (x + a) / 65536 * 360 - 180,
                        np.degrees(
                            np.arctan(np.sinh(np.pi * (1 - 2 * (y + b) / 65536)))
                        ),
                    ]
                )

            for item in layer.get("features", []):
                g = item["geometry"]
                p = item["properties"]
                t = g["type"]
                for part in (
                    g["coordinates"] if t.startswith("Multi") else [g["coordinates"]]
                ):
                    if name == "road" and t.endswith("LineString"):
                        if p["ftCode"] not in (2201, 2701) or p.get("lvOrder", 0) != 0:
                            continue
                        xy = enu(part)
                        if rail.query(xy)[0].min() > cfg["radius"] + 50:
                            continue
                        line = LineString(xy)
                        if p["ftCode"] == 2201:
                            edges.append(line)
                        else:
                            roads[p.get("rnkWidth", 1)].append(line)
                    elif t.endswith("Polygon"):
                        xy = enu(part[0])
                        if rail.query(xy)[0].min() < cfg["radius"] + 60:
                            barriers.append(Polygon(xy))
    return roads, sh.STRtree(edges), sh.STRtree(barriers)


def free(pt, margin=0.7):
    return not len(obstacles.query(Point(pt), predicate="dwithin", distance=margin))


def occupied(pt, margin):
    key = tuple(np.floor(pt / 10).astype(int))
    for a in range(key[0] - 1, key[0] + 2):
        for b in range(key[1] - 1, key[1] + 2):
            for other, r in taken.get((a, b), []):
                if np.linalg.norm(pt - other) < margin + r:
                    return True
    return False


def reserve(pt, margin):
    taken[tuple(np.floor(pt / 10).astype(int))].append((pt, margin))


def xyz(pt, h):
    return [round(float(pt[0]), 2), round(float(h), 2), round(float(pt[1]), 2)]


def ranges(mask):
    return np.flatnonzero(np.diff(np.r_[False, mask, False])).reshape(-1, 2)


def add_road(line, rank):
    if line.length < 4:
        return
    n = math.ceil(line.length / 2)
    ps = sh.get_coordinates(line.interpolate(np.linspace(0, line.length, n + 1)))
    m, dist, clear = corridor(ps)
    if np.max(clear) < 1.4:
        return
    tang = np.gradient(ps, axis=0)
    tang /= np.maximum(0.001, np.linalg.norm(tang, axis=1)[:, None])
    right = tang[:, ::-1] * [-1, 1]
    ref = {0: 2.7, 1: 4.2, 2: 7.4, 3: 13, 4: 4.3}.get(rank, 4.2)
    _, dd = edges.query_nearest(
        sh.points(ps[::3]), return_distance=True, all_matches=False
    )
    width = (
        round(float(np.clip(2 * np.median(dd), ref * 0.78, ref * 1.25)), 1)
        if len(dd)
        else ref
    )
    half = width / 2
    lanes = np.stack([ps - half * right, ps, ps + half * right], axis=1)
    h = heights(lanes.reshape(-1, 2)).reshape(-1, 3)
    valid = (
        (clear > half + 0.3)
        & np.isfinite(h).all(1)
        & (np.ptp(h, axis=1) < width * 0.20)
    )
    grade = np.abs(np.diff(h[:, 1])) / (line.length / n)
    valid[1:] &= grade < 0.22
    # Clip sharp reversals and eliminate folds along offset curbs.
    valid[1:] &= (tang[1:] * tang[:-1]).sum(1) > 0.8
    for start, end in ranges(valid):
        if end - start < 3:
            continue
        for a in range(start, end - 1, 45):
            b = min(a + 46, end)
            pts = []
            for i in range(a, b):
                pts.append(
                    [
                        *xyz(lanes[i, 0], h[i, 0] + 0.065),
                        *xyz(lanes[i, 2], h[i, 2] + 0.065),
                        round(float(h[i, 1] + 0.065), 2),
                    ]
                )
            groups[int(m[(a + b) // 2]) // size]["roads"].append([width, pts])
            counts["metres"] += line.length * (b - a - 1) / n
        if end - start < 7:
            continue
        sign = rng.choice([-1, 1])
        last = None
        step = max(6, round(cfg["poleSpacing"] * n / line.length))
        for i in range(
            start + rng.randint(2, min(step, end - start - 2)), end - 1, step
        ):
            for side in (sign, -sign):
                p = ps[i] + (half + 0.46) * side * right[i]
                if clear[i] < half + 2.5 or not free(p) or occupied(p, 3.6):
                    continue
                if street_distance(p) < half - 0.15:
                    continue
                y = heights(p[None, :])[0]
                if not np.isfinite(y) or abs(y - h[i, 1]) > 1.2:
                    continue
                pole = [
                    *xyz(p, y),
                    round(float(math.atan2(tang[i, 0], tang[i, 1])), 4),
                    rng.choice([0, 0, 1, 2]),
                    side,
                ]
                group = groups[int(m[i]) // size]
                group["poles"].append(pole)
                reserve(p, 1.2)
                if last and last[1][-1] == side and np.linalg.norm(p - last[0]) < 43:
                    span = LineString([last[0], p])
                    if (
                        not len(
                            obstacles.query(span, predicate="dwithin", distance=0.85)
                        )
                        and corridor(np.linspace(last[0], p, 8))[2].min() > 1.8
                    ):
                        group["wires"].append([last[1], pole])
                last = p, pole
                sign = side
                break
        # Stationary roadside vehicles. Their lane and heading reflect the local traffic rule.
        if width < 3.55:
            continue
        stride = max(8, round(cfg["vehicleSpacing"] * n / line.length))
        for i in range(start + rng.randint(3, stride), end - 3, stride):
            if (
                clear[i] < half + 1
                or min(i, n - i) < 3
                or max(grade[i - 2 : i + 2]) > 0.095
            ):
                continue
            side = rng.choice([-1, 1])
            offset = min(half - 1.03, half * 0.7)
            p = ps[i] + right[i] * side * offset
            if not free(p, 2.55) or occupied(p, 4.5):
                continue
            if len(roadIndex.query(Point(p), predicate="dwithin", distance=2.6)) > 1:
                continue
            heading = tang[i] * side * (-1 if cfg["leftHandTraffic"] else 1)
            angle = math.atan2(heading[0], heading[1])
            ys = heights(p + np.array([-1.3, 0, 1.3])[:, None] * heading)
            if not np.isfinite(ys).all() or abs(ys[0] - ys[2]) > 0.23:
                continue
            car = [
                *xyz(p, ys[1] + 0.095),
                round(angle, 4),
                round(float(ys[2] - ys[0]) / 2.6, 4),
                rng.randrange(3),
                rng.randrange(10),
            ]
            groups[int(m[i]) // size]["cars"].append(car)
            reserve(p, 2.5)


def street_distance(p):
    i = roadIndex.nearest(Point(p))
    return roadIndex.geometries[i].distance(Point(p))


def link_spans():
    poles = [p for data in groups.values() for p in data["poles"]]
    if not poles:
        return
    centers = np.array([[p[0], p[2]] for p in poles])
    links = defaultdict(set)
    ids = {id(p): i for i, p in enumerate(poles)}
    for data in groups.values():
        for a, b in data["wires"]:
            i, j = ids[id(a)], ids[id(b)]
            links[i].add(j)
            links[j].add(i)
    pairs = []
    for i, j in cKDTree(centers).query_pairs(40):
        diff = centers[j] - centers[i]
        length = np.linalg.norm(diff)
        if length < 10 or abs(poles[i][1] - poles[j][1]) > 3:
            continue
        axis = diff / length
        align = min(
            abs(axis @ [math.sin(poles[k][3]), math.cos(poles[k][3])]) for k in (i, j)
        )
        if align > 0.92:
            pairs.append((length + (1 - align) * 75, i, j))
    for _, i, j in sorted(pairs):
        if j in links[i] or len(links[i]) >= 2 or len(links[j]) >= 2:
            continue
        if any(
            (centers[o] - centers[k]) @ (centers[t] - centers[k]) > 0
            for k, t in [(i, j), (j, i)]
            for o in links[k]
        ):
            continue
        pts = centers[[i, j]]
        if len(obstacles.query(LineString(pts), predicate="dwithin", distance=0.85)):
            continue
        ms, ds, cl = corridor(np.linspace(*pts, 12))
        if cl.min() < 1.8:
            continue
        groups[int(ms[6]) // size]["wires"].append([poles[i], poles[j]])
        links[i].add(j)
        links[j].add(i)

    # Don't leave disconnected crossarms and transformer cans at clipped dead ends.
    for i, p in enumerate(poles):
        if not links[i]:
            p[4] = 3


def verges():
    # Use the same orthophotos and GSI exclusion masks as the wider scenery,
    # but keep even small hedge fragments along the foreground.
    for x, y in keys():
        from ground import xz

        im = cv2.imread(str(path(x, y)))
        b, g, r = cv2.split(im.astype("f"))
        roof, road, water, rails = masks(x, y)
        green = (
            (2 * g - r - b > 14)
            & (g > r * 0.98)
            & (g > b * 1.06)
            & (g > 33)
            & (g < 200)
        ).astype("uint8")
        green = cv2.morphologyEx(green, cv2.MORPH_CLOSE, np.ones((3, 3), "uint8"))
        green[(roof | road | water | rails) > 0] = 0
        cnt, labels, stat, cent = cv2.connectedComponentsWithStats(green)
        sel = np.flatnonzero(stat[:, 4] >= 4)
        sel = sel[sel > 0]
        if not len(sel):
            continue
        pts = xz(x, y, (cent[sel] + 0.5) / 256)
        ms, ds, clear = corridor(pts)
        hs = heights(pts)
        for i, p in enumerate(pts):
            if ds[i] > 29 or clear[i] < 1.6 or not np.isfinite(hs[i]):
                continue
            if not free(p, 1) or occupied(p, 2.3) or street_distance(p) < 3.1:
                continue
            area = stat[sel[i], 4]
            h = min(8.8, float(np.sqrt(area) * 0.83), float(clear[i]) * 0.81)
            groups[int(ms[i]) // size]["plants"].append(
                [*xyz(p, hs[i] - 0.13), round(h, 2)]
            )
            reserve(p, 1.4)


if __name__ == "__main__":
    roads, edges, obstacles = features()
    taken = defaultdict(list)
    merged = []
    for rank, lines in sorted(roads.items()):
        merged.extend(
            (line, rank)
            for line in sh.get_parts(sh.line_merge(sh.union_all(lines, grid_size=0.05)))
        )
    roadIndex = sh.STRtree([line for line, _ in merged])
    for line, rank in merged:
        add_road(line, rank)
    link_spans()
    verges()
    for k, data in sorted(groups.items()):
        save(target / f"{k}.json", data)
        counts.update({name: len(items) for name, items in data.items()})
    save(root / "source/data/streets.json", dict(chunk=size, ids=sorted(groups)))
    counts["metres"] = round(counts["metres"])
    save(report / "summary.json", dict(counts))
    print(counts)
