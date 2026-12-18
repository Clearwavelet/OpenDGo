from pathlib import Path
import math, subprocess, json, zipfile, hashlib, urllib.parse, heapq
import numpy as np, shapely, pyproj
from concurrent.futures import ThreadPoolExecutor

import sys, os

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from project import root, project, sdk, models, package

cache = root / "work/route"
out = root / "output/route" / os.environ.get("OPENDGO_SECTION", "")
for d in (cache, out, cache / "indices", cache / "raw"):
    d.mkdir(exist_ok=True, parents=True)


def save(p, data):
    tmp = p.with_suffix(".tmp")
    tmp.write_text(
        json.dumps(data, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    )
    tmp.replace(p)


def read(p):
    return json.loads(p.read_text())


def key(url):
    return hashlib.sha256(url.encode()).hexdigest()[:16]


def get(url, p):
    if not p.exists():
        if not url.startswith("https://"):
            raise ValueError(url)
        tmp = p.with_suffix(".part")
        # Some municipal LOD1 files exceed 10 MB. Resume interrupted transfers
        # when supported, then retry from zero for hosts without range support.
        for attempt in range(4):
            resume = p.suffix == ".b3dm" and tmp.exists() and tmp.stat().st_size > 0
            cmd = [
                "curl",
                "-fsSL",
                "--proto",
                "=https",
                "--connect-timeout",
                "15",
                "--max-time",
                "600",
                "--speed-limit",
                "512",
                "--speed-time",
                "45",
            ]
            if resume:
                cmd += ["-C", "-"]
            result = subprocess.run([*cmd, url, "-o", str(tmp)])
            if result.returncode == 0 and tmp.exists():
                break
            if resume and result.returncode in (22, 33, 36):
                tmp.unlink(missing_ok=True)
            if attempt == 3:
                raise OSError(f"curl failed ({result.returncode}): {url}")
        if p.suffix == ".json":
            read(tmp)
        if p.suffix == ".b3dm" and tmp.read_bytes()[:4] != b"b3dm":
            raise ValueError("bad b3dm")
        tmp.replace(p)
    return p


ecef = pyproj.Transformer.from_crs(4979, 4978, always_xy=True)
origin = project["origin"]
center = np.array(ecef.transform(origin["lon"], origin["lat"], origin["alt"]))
lat, lon = np.radians([origin["lat"], origin["lon"]])
s, c, u, v = np.sin(lat), np.cos(lat), np.sin(lon), np.cos(lon)
rot = np.array([[-u, v, 0], [c * v, c * u, s], [s * v, s * u, -c]])


def local(xy):
    xy = np.asarray(xy)
    return (
        (np.stack(ecef.transform(*xy.T, np.full(len(xy), origin["alt"])), 1) - center)
        @ rot.T
    )[:, [0, 2]]


N02 = "https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-23/N02-23_GML.zip"


def railway():
    z = zipfile.ZipFile(get(N02, cache / "N02.zip"))

    def features(k):
        for item in json.loads(z.read("UTF-8/N02-23_" + k + ".geojson"))["features"]:
            p = item["properties"]
            if p["N02_003"] == project["line"] and p["N02_004"] == project["operator"]:
                yield p.get("N02_005"), item["geometry"]["coordinates"]

    stops = {
        n: shapely.LineString(a).interpolate(0.5, normalized=True)
        for n, a in features("Station")
    }
    graph = {}
    for _, pts in features("RailroadSection"):
        for a, b in zip(pts, pts[1:]):
            a, b = tuple(a), tuple(b)
            dist = math.hypot(90500 * (a[0] - b[0]), 111000 * (a[1] - b[1]))
            for x, y in [(a, b), (b, a)]:
                graph.setdefault(x, {})[y] = dist

    def endpoint(name):
        station = stops[name]
        ends = [x for x, neighbours in graph.items() if len(neighbours) == 1]
        return min(ends or graph, key=lambda x: station.distance(shapely.Point(x)))

    start = endpoint(project["first"])
    end = endpoint(project["last"])
    costs = {start: 0}
    prev = {}
    queue = [(0, start)]
    while queue:
        d, x = heapq.heappop(queue)
        if x == end:
            break
        if d > costs[x]:
            continue
        for y, w in graph[x].items():
            if d + w < costs.get(y, math.inf):
                costs[y] = d + w
                prev[y] = x
                heapq.heappush(queue, (d + w, y))
    path = [end]
    while path[-1] != start:
        path.append(prev[path[-1]])
    line = shapely.LineString(path[::-1])
    line = shapely.ops.substring(
        line,
        line.project(shapely.Point(project["startPoint"])),
        line.project(stops[project["last"]]),
    )
    coords = np.array(line.coords)
    track = shapely.LineString(local(coords))
    stations = []
    for name, point in stops.items():
        p = shapely.Point(local([point.coords[0]])[0])
        d = track.project(p)
        stations.append(
            dict(
                name=name,
                m=round(d, 1),
                offset=round(track.distance(p), 2),
                lon=point.x,
                lat=point.y,
            )
        )
    stations.sort(key=lambda r: r["m"])
    if (
        len(stations) != project.get("expectedStations", len(stations))
        or track.length < 100
        or max(r["offset"] for r in stations) > 250
    ):
        raise ValueError(stations)
    save(out / "stations.json", stations)
    save(
        out / "line.geojson",
        dict(
            type="Feature",
            properties=dict(source=N02),
            geometry=shapely.geometry.mapping(line),
        ),
    )
    save(
        out / "route.json",
        np.asarray(
            shapely.get_coordinates(
                shapely.line_interpolate_point(track, np.arange(0, track.length, 2))
            )
        )
        .round(3)
        .tolist(),
    )
    return track, stations


import shapely.ops


def bbox(t):
    w, s, e, n = np.degrees(t["boundingVolume"]["region"][:4])
    return shapely.MultiPoint(local([[w, s], [w, n], [e, n], [e, s]])).convex_hull


def plan(track, radius):
    indexes = {}
    errors = {}
    for lod in [2, 1]:
        name = "all-bldg-lod%d-latest" % lod
        index = read(
            get(
                "https://api.plateauview.mlit.go.jp/datacatalog/3dtiles/"
                + name
                + "/tileset.json",
                cache / (name + ".json"),
            )
        )
        for t in index["root"]["children"]:
            if bbox(t).distance(track) > radius:
                continue
            url = t["content"]["uri"]
            city = url.split("/")[-2].split("_")[-3]
            if not city.isdigit():
                city = url.split("/")[-2][:5]
            indexes.setdefault(city, []).append((lod, url))

    def load(pair):
        city, choices = pair

        def walk(t, url):
            if bbox(t).distance(track) > radius:
                return
            if t.get("children"):
                for child in t["children"]:
                    yield from walk(child, url)
            elif "content" in t:
                c = t["content"]
                uri = urllib.parse.urljoin(url, c.get("uri", c.get("url")))
                if uri.endswith(".json"):
                    yield from walk(
                        read(get(uri, cache / "indices" / (key(uri) + ".json")))[
                            "root"
                        ],
                        uri,
                    )
                    return
                if not uri.endswith(".b3dm"):
                    raise ValueError(uri)
                b = bbox(c if "boundingVolume" in c else t)
                if b.distance(track) <= radius:
                    m = track.project(b.centroid)
                    yield dict(
                        city=city,
                        lod=lod,
                        url=uri,
                        key=key(uri),
                        m=round(m),
                        region=list(b.bounds),
                    )

        for lod, url in choices:
            try:
                data = {
                    r["url"]: r
                    for r in walk(
                        read(get(url, cache / "indices" / (key(url) + ".json")))[
                            "root"
                        ],
                        url,
                    )
                }
                if data:
                    print(city, lod, len(data), url.split("/")[-2], flush=True)
                    return list(data.values())
            except Exception as e:
                errors[url] = str(e)
        return []

    with ThreadPoolExecutor(5) as pool:
        rows = [r for batch in pool.map(load, indexes.items()) for r in batch]
    save(out / "index-errors.json", errors)
    return sorted(rows, key=lambda r: r["m"])


if __name__ == "__main__":
    t, s = railway()
    print(t.length, s[:2], s[-1])
    a = plan(t, 180)
    print(len(a))
    save(out / "plan.json", a)
