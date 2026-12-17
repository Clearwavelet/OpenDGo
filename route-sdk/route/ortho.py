"""Download only GSI orthophotos intersecting the surface corridor."""

from index import (
    cache,
    out,
    read,
    save,
    get,
    rot,
    center,
    ecef,
    np,
    ThreadPoolExecutor,
    project,
)
from pyproj.enums import TransformDirection
import cv2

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
    except Exception as e:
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
        except Exception as e:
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
