"""Bake detail for the 33x33 GLBs produced by ground.py after segment_aerial.py."""

import struct

from semantic_ground import classify, cv2, detail_maps, np, package, read, write_mix
from ground import assets, buildings, houses, project, rail, root, save, track
from walls import atlas


def scatter(file, land, envelope, skip):
    raw = file.read_bytes()
    offset = 28 + struct.unpack_from("<I", raw, 12)[0]
    pos = np.frombuffer(raw, "<f4", 33 * 33 * 3, offset).reshape(-1, 3)
    green = np.uint8(np.isin(land, [2, 3]))
    yy, xx = np.where(cv2.distanceTransform(green, cv2.DIST_L2, 5) >= 1.4)
    for i in np.random.default_rng(int(file.stem.replace("-", ""))).permutation(len(xx))[::5]:
        u, v = (xx[i] + .5) / 8, (yy[i] + .5) / 8
        k = int(v) * 33 + int(u)
        a, b, c, d = pos[[k, k + 1, k + 33, k + 34]]
        u, v = u % 1, v % 1
        if u + v <= 1:
            p = a + u * (b - a) + v * (c - a)
            normal = np.cross(b - a, c - a)
        else:
            p = d + (1 - v) * (b - d) + (1 - u) * (c - d)
            normal = np.cross(b - d, c - d)
        xz = p[[0, 2]]
        dist, m = rail.query(xz)
        if dist > 42 or any(lo <= m <= hi for lo, hi in skip):
            continue
        delta = track[min(m + 2, len(track) - 1)] - track[max(m - 2, 0)]
        right = delta[[2, 0]] * [-1, 1]
        lateral = (xz - track[m, [0, 2]]) @ right / np.linalg.norm(right)
        left, right_edge = envelope[m][:2]
        if left - 1 <= lateral <= right_edge + 1:
            continue
        if houses is not None:
            near = buildings[houses.query_ball_point(xz, 100)]
            if (np.abs(near[:, :2] - xz) < near[:, 2:]).all(1).any():
                continue
        slope = -normal[[0, 2]] / normal[1]
        if np.linalg.norm(slope) < .65:
            yield [int(m), *np.round(p.astype(float), 2).tolist(), int(land[yy[i], xx[i]] == 3),
                   *np.round(slope.astype(float), 3).tolist()]


def main():
    dest = package / "nature"
    envelope = read(root / "work/buildings/envelope.json")
    skip = project.get("skipSurfaceM", []) + read(package / "route.json")["lighting"]["tunnels"]
    rows = []
    files = sorted(assets.glob("*-*.glb"))
    for i, file in enumerate(files, 1):
        _, land, _ = classify(*map(int, file.stem.split("-")))
        write_mix(dest / f"mix-{file.stem}.png", land)
        rows.extend(scatter(file, land, envelope, skip))
        if i % 20 == 0:
            print(i, "/", len(files), len(rows), flush=True)
    detail_maps(dest)
    atlas(dest)
    save(package / "understory.json", sorted(rows))
    print(len(files), "tiles", len(rows), "tufts")


if __name__ == "__main__":
    main()
