from index import *
import mapbox_vector_tile as mvt


# Polygon fragments only, native tile boundaries retained. Never infer height here.
def geo(x, y):
    return np.column_stack(
        [
            x / 65536 * 360 - 180,
            np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * y / 65536)))),
        ]
    )


def fallback_jobs(track, bins, radius):
    points = np.asarray(read(out / "line.geojson")["geometry"]["coordinates"])
    x, y = points.T
    uv = (
        np.column_stack(
            [(x + 180) / 360, (1 - np.arcsinh(np.tan(np.radians(y))) / np.pi) / 2]
        )
        * 65536
    )
    lines = shapely.LineString(uv)
    jobs = []
    for x in range(int(uv[:, 0].min()) - 1, int(uv[:, 0].max()) + 2):
        for y in range(int(uv[:, 1].min()) - 1, int(uv[:, 1].max()) + 2):
            if lines.distance(shapely.box(x, y, x + 1, y + 1)) > radius / 480:
                continue
            b = shapely.MultiPoint(
                local(
                    geo(np.array([x, x + 1, x, x + 1]), np.array([y, y, y + 1, y + 1]))
                )
            ).convex_hull
            k = int(track.project(b.centroid) // 500)
            if bins.intersection(range(k - 2, k + 3)):
                jobs.append((x, y))
    return jobs


def footprint(task, tree, bins, radius):
    x, y = task
    url = f"https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/16/{x}/{y}.pbf"
    p = get(url, cache / "raw" / f"{x}-{y}.pbf")
    layer = mvt.decode(p.read_bytes()).get("building", {})
    results = []
    for k, f in enumerate(layer.get("features", [])):
        g = f["geometry"]
        if g["type"] not in ("Polygon", "MultiPolygon"):
            continue
        for j, poly in enumerate(
            [g["coordinates"]] if g["type"] == "Polygon" else g["coordinates"]
        ):
            rings = []
            for ring in poly:
                a, b = np.array(ring).T / layer["extent"]
                rings.append(local(geo(x + a, y + 1 - b)))
            d, i = tree.query(rings[0])
            idx = d.argmin()
            m = int(i[idx]) * 2
            if d[idx] <= radius and m // 500 in bins:
                results.append(
                    dict(
                        id=f"gsi-{x}-{y}-{k}-{j}",
                        station=m,
                        distance=round(float(d[idx]), 2),
                        height=None,
                        ringsXZ=[r.round(2).tolist() for r in rings],
                    )
                )
    return results
