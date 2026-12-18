"""Sample GSI ground along the N02 corridor, including cross-track sections."""

import argparse

from index import ThreadPoolExecutor, cache, center, ecef, get, np, out, read, rot, save
from pyproj.enums import TransformDirection

parser = argparse.ArgumentParser()
parser.add_argument("--center-only", action="store_true")
center_only = parser.parse_args().center_only


folder = cache / "dem"
folder.mkdir(exist_ok=True)
xz = np.array(read(out / "short-route.json"))
i = np.unique(np.r_[np.arange(0, len(xz), 10), len(xz) - 1])
t = np.gradient(xz, axis=0)[i]
right = t[:, ::-1] * [-1, 1] / np.linalg.norm(t, axis=1)[:, None]
offsets = np.array([0]) if center_only else np.array([-80, -40, -20, 0, 20, 40, 80])
xy = (xz[i, None] + offsets[None, :, None] * right[:, None]).reshape(-1, 2)
xyz = np.c_[xy[:, 0], np.zeros(len(xy)), xy[:, 1]] @ rot + center
lon, lat, _ = ecef.transform(*xyz.T, direction=TransformDirection.INVERSE)
uv = np.c_[lon / 360 + 0.5, 0.5 - np.arcsinh(np.tan(np.radians(lat))) / (2 * np.pi)]


def tile(k):
    layer, z, x, y = k
    try:
        file = get(
            f"https://cyberjapandata.gsi.go.jp/xyz/{layer}/{z}/{x}/{y}.txt",
            folder / f"{layer}-{x}-{y}.txt",
        )
        return np.genfromtxt(file, delimiter=",", missing_values="e")
    except (OSError, ValueError) as e:
        print(k, e)
        return None


h = np.full(len(xy), np.nan)
for layer, z in [("dem5a", 15), ("dem", 14)]:
    idx = np.where(~np.isfinite(h))[0]
    px = (uv[idx] * (256 << z)).astype(int)
    keys = [(layer, z, x // 256, y // 256) for x, y in px]
    unique = sorted(set(keys))
    with ThreadPoolExecutor(3) as pool:
        data = dict(zip(unique, pool.map(tile, unique)))
    for n, (x, y), key in zip(idx, px, keys):
        if data[key] is not None:
            h[n] = data[key][y % 256, x % 256]
    print(layer, len(unique), np.isfinite(h).sum(), len(h), flush=True)
    if np.isfinite(h).all():
        break
if not np.isfinite(h).all():
    raise RuntimeError("Missing ground samples")
save(
    out / ("ground-center.json" if center_only else "ground.json"),
    np.column_stack(
        [
            np.minimum(i * 2, read(out / "short-stations.json")[-1]["m"])
            if center_only
            else i * 2,
            h.reshape(len(i), -1),
        ]
    )
    .round(2)
    .tolist(),
)
