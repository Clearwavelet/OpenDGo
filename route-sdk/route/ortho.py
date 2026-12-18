"""Download only GSI orthophotos intersecting the surface corridor."""

from functools import lru_cache

import cv2
from index import (
    ThreadPoolExecutor,
    cache,
    center,
    ecef,
    get,
    np,
    out,
    project,
    read,
    rot,
    save,
)
from pyproj.enums import TransformDirection

folder = cache / "ortho"
folder.mkdir(exist_ok=True)
zoom = 17
size = 256


def pixels(xz, z=zoom):
    xyz = np.c_[xz[:, 0], np.zeros(len(xz)), xz[:, 1]] @ rot + center
    lon, lat, _ = ecef.transform(*xyz.T, direction=TransformDirection.INVERSE)
    return np.c_[
        lon / 360 + 0.5, 0.5 - np.arcsinh(np.tan(np.radians(lat))) / (2 * np.pi)
    ] * (size << z)


def path(x, y, z=zoom):
    return folder / f"{z}-{x}-{y}.jpg"


def fetch(k):
    x, y = k
    p = path(x, y)
    try:
        get(f"https://cyberjapandata.gsi.go.jp/xyz/seamlessphoto/{zoom}/{x}/{y}.jpg", p)
        im = cv2.imread(str(p))
        if im is None or im.shape[:2] != (256, 256):
            p.unlink(missing_ok=True)
            raise ValueError("invalid photo")
        return True
    except (OSError, ValueError, cv2.error) as e:
        print(k, str(e), flush=True)
        return False


def keys():
    track = np.array(read(out / "short-route.json"))
    points = pixels(track[::10]) / size
    # Radius in web tiles based on the actual local scale.
    radius = (
        np.linalg.norm(np.diff(pixels(np.array([[0, 0], [240, 0]])), axis=0)) / size
    )
    jobs = set()
    for i, (u, v) in enumerate(points):
        if any(a + 150 < i * 20 < b - 150 for a, b in project.get("skipSurfaceM", [])):
            continue
        for x in range(int(u - radius), int(u + radius) + 1):
            for y in range(int(v - radius), int(v + radius) + 1):
                if (
                    max(0, abs(x + 0.5 - u) - 0.5) ** 2
                    + max(0, abs(y + 0.5 - v) - 0.5) ** 2
                    <= radius**2
                ):
                    jobs.add((x, y))
    return sorted(jobs, reverse=True)


def vector_tiles():
    def fetch_vector(k):
        x, y = k
        try:
            return get(
                f"https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/16/{x}/{y}.pbf",
                cache / "raw" / f"{x}-{y}.pbf",
            )
        except (OSError, ValueError, cv2.error) as e:
            print(k, str(e), flush=True)

    ids = sorted({(x // 2, y // 2) for x, y in keys()})
    with ThreadPoolExecutor(3) as pool:
        results = list(pool.map(fetch_vector, ids))
    print(len(ids), sum(bool(p) for p in results))


if __name__ == "__main__":
    jobs = keys()
    print(len(jobs), "tiles", flush=True)
    with ThreadPoolExecutor(4) as pool:
        failed = []
        for i, (k, ok) in enumerate(zip(jobs, pool.map(fetch, jobs))):
            if not ok:
                failed.append(k)
            if i % 20 == 0:
                print(i + 1, len(failed), "failed", flush=True)
    save(folder / "failed.json", failed)
    print("Done", len(jobs), len(failed))

    vector_tiles()


@lru_cache(6)
def vectors(x, y):
    import mapbox_vector_tile as mvt

    file = cache / "raw" / f"{x}-{y}.pbf"
    if not file.is_file():
        raise FileNotFoundError(file)
    return mvt.decode(file.read_bytes(), default_options={"y_coord_down": True})


def masks(x, y, *, centerlines=False):
    layers = vectors(x // 2, y // 2)
    masks = []
    for key in ["building", "road", "waterarea", "railway"]:
        layer = layers.get(key, {})
        mask = np.zeros((256, 256), np.uint8)

        def project_uv(r, layer=layer):
            return np.rint(
                np.asarray(r) * (512 / layer["extent"]) - [256 * (x % 2), 256 * (y % 2)]
            ).astype(np.int32)

        for f in layer.get("features", []):
            g = f["geometry"]
            if (
                centerlines
                and g["type"].endswith("LineString")
                and (
                    key == "building"
                    or (key == "road" and f["properties"].get("ftCode") != 2701)
                )
            ):
                continue
            kind = g["type"]
            for part in (
                g["coordinates"] if kind.startswith("Multi") else [g["coordinates"]]
            ):
                if kind.endswith("Polygon"):
                    cv2.fillPoly(mask, [project_uv(r) for r in part], 255)
                if kind.endswith("LineString"):
                    cv2.polylines(
                        mask, [project_uv(part)], False, 255, 2 if key == "road" else 7
                    )
        masks.append(mask)
    return masks
