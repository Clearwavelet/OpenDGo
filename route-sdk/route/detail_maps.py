"""Bake repeatable metre-scale microrelief. RGB = tangent XY, relative brightness."""

import cv2
import numpy as np


def detail_maps(dest):
    n = 512
    rng = np.random.default_rng(384)

    def noise():
        return rng.standard_normal((n, n)).astype("float32")

    def soften(h, sigma):
        pad = int(4 * sigma) + 1
        return cv2.GaussianBlur(np.pad(h, pad, "wrap"), (0, 0), sigma)[
            pad:-pad, pad:-pad
        ]

    def pack(name, height, tone, scale):
        dx = np.roll(height, 1, 1) - np.roll(height, -1, 1)
        dy = np.roll(height, -1, 0) - np.roll(height, 1, 0)
        channels = np.dstack([128 + tone, 128 + scale * dy, 128 + scale * dx])
        if not cv2.imwrite(
            str(dest / (name + ".png")), np.uint8(np.clip(channels, 2, 253))
        ):
            raise OSError(name)

    # Rough asphalt with binder patches and two sizes of aggregate.
    grit = noise()
    patches = soften(noise(), 12) * 270
    pack("asphalt", grit + soften(grit, 1.6) * 2, grit * 19 + patches, 14)
    # Voronoi fracture lines and per-stone variation. Surround with wrapped seeds.
    seeds = np.uint8(rng.random((n, n)) > 0.006)
    dist, ids = cv2.distanceTransformWithLabels(
        np.pad(seeds, 48, "wrap"), cv2.DIST_L2, 5, labelType=cv2.DIST_LABEL_PIXEL
    )
    rows, cols = np.where(np.pad(seeds, 48, "wrap") == 0)
    values = np.r_[0, noise()[(rows - 48) % n, (cols - 48) % n]]
    ids = ids[48:-48, 48:-48]
    edge = np.zeros_like(seeds)
    for axis in [0, 1]:
        edge |= ids != np.roll(ids, 1, axis)
    gap = soften(edge.astype("float32"), 0.85)
    stone = values[ids]
    relief = stone * 0.34 - gap * 2.6 - dist[48:-48, 48:-48] * 0.075 + noise() * 0.13
    pack("chips", soften(relief, 0.6), stone * 32 + noise() * 15 - gap * 119 + 20, 44)
    # Short overlapping grass blades, with local changes in direction.
    grass = noise() * 8
    wind = soften(noise(), 16) * 30
    for x, y in rng.integers(0, n, (22000, 2)):
        a = wind[y, x] + rng.normal(0, 0.7)
        u, v = np.rint(np.array([np.sin(a), np.cos(a)]) * rng.uniform(3, 15)).astype(
            int
        )
        tone = float(rng.normal(0, 43))
        for i in [0, n if x < 16 else -n] if min(x, n - x) < 16 else [0]:
            for j in [0, n if y < 16 else -n] if min(y, n - y) < 16 else [0]:
                cv2.line(
                    grass,
                    (x + i, y + j),
                    (x + i + u, y + j + v),
                    tone,
                    int(rng.integers(1, 3)),
                )
    pack("sward", soften(grass, 0.65) / 42, grass + soften(noise(), 8) * 360, 32)
