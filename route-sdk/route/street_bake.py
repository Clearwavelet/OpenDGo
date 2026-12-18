"""Map evidence for street-running segments. Sequence hypotheses never replace survey bindings."""

import re
from collections import defaultdict

import cv2
import numpy as np
from aerial_color import cover, load_sr
from index import cache, get, out, read, save
from ortho import fetch, masks, path, pixels


def align(score):
    """Maximum weight noncrossing partial assignment. Missing observations and parcels cost zero."""
    n, m = score.shape
    dp = np.zeros((n + 1, m + 1))
    for i in range(n):
        for j in range(m):
            dp[i + 1, j + 1] = max(dp[i, j + 1], dp[i + 1, j], dp[i, j] + score[i, j])
    pairs = []
    i, j = n, m
    while i and j:
        if dp[i, j] == dp[i - 1, j]:
            i -= 1
        elif dp[i, j] == dp[i, j - 1]:
            j -= 1
        else:
            i -= 1
            j -= 1
            pairs.append((i, j))
    return dp[n, m], pairs[::-1]


def series(facades, homes, ids, pos, spans):
    folder = out / "survey"
    matches = read(folder / "matches.json")
    rows = defaultdict(list)
    for r in read(folder / "observations.json"):
        m = pos(r["camera_m_est"])
        if "copied_from" in r or not any(a <= m <= b for a, b in spans):
            continue
        for obj in r["buildings"]:
            if matches[obj["id"]]["status"] != "excluded" and not re.search(
                "山丘|建筑群|山坡", obj["look"]
            ):
                rows[obj["id"]].append((m, obj, r["t"]))
    report = []
    profiles = {}
    reserved = {
        r["candidates"][0]["plateau"]
        for r in matches.values()
        if r["status"] == "provisional"
    }
    for side in (-1, 1):
        parcels = sorted((m, idx, near) for idx, m, d, near in facades if d == side)
        obs = sorted(
            (seq[-1][0], key)
            for key, seq in rows.items()
            if (seq[0][1]["side"] == "left") == (side < 0)
        )
        costs = np.full((len(obs), len(parcels)), -1.0)
        for i, (m, key) in enumerate(obs):
            rec = matches[key]
            candidates = {c["plateau"]: c["score"] for c in rec["candidates"]}
            floors = re.search(r"([一二三四五六七八九])层", rows[key][0][1]["look"])
            for j, (s, idx, near) in enumerate(parcels):
                uid = ids[idx]
                if rec["status"] == "provisional":
                    if uid == rec["candidates"][0]["plateau"]:
                        costs[i, j] = 1000
                    continue
                if uid in reserved or not 1 < s - m < 30:
                    continue
                # Project the box centre to the near facade plane under a pinhole camera.
                residuals = []
                for origin, b, _ in rows[key]:
                    l, _, r, _ = b["box"]
                    predicted = origin + min(
                        34, near * 0.74 / max(0.13, abs((l + r) / 2000 - 0.5))
                    )
                    residuals.append(abs(s - predicted))
                discrepancy = np.median(residuals)
                height = (
                    0
                    if not floors
                    else abs(
                        homes[idx][1]
                        - 3.15 * ("一二三四五六七八九".index(floors[1]) + 1)
                    )
                )
                costs[i, j] = (
                    0.58
                    - 0.057 * discrepancy
                    - 0.057 * height
                    - 0.035 * max(0, near - 8)
                    + 0.78 * candidates.get(uid, 0)
                )
        total, chosen = align(costs)
        for i, j in chosen:
            s, idx, near = parcels[j]
            m, key = obs[i]
            value = costs[i, j]
            if value > 100:
                continue
            costs[i, j] = -1
            margin = total - align(costs)[0]
            costs[i, j] = value
            seq = rows[key]
            look = seq[0][1]["look"]
            candidate = any(
                c["plateau"] == ids[idx] for c in matches[key]["candidates"]
            )
            selected = bool(
                value >= 0.33
                and margin >= 0.09
                and (candidate or seq[-1][0] - seq[0][0] >= 4)
            )
            report.append(
                {
                    "id": key,
                    "plateau": ids[idx],
                    "home": idx,
                    "side": side,
                    "seconds": [x[2] for x in seq],
                    "m": round(s, 1),
                    "score": round(float(value), 3),
                    "margin": round(float(margin), 3),
                    "existingCandidate": candidate,
                    "styleOnly": selected,
                    "look": look,
                }
            )
            if selected:
                profiles[idx] = profile(look)
    save(folder / "street-sequence.json", report)
    print(
        "segment IDs",
        len(rows),
        "ordered pairs",
        len(report),
        "new style hints",
        len(profiles),
    )
    return profiles


def profile(look):
    window = (
        "balcony"
        if "阳台" in look
        else "lattice"
        if re.search("木|格栅", look)
        else "small"
        if "小窗" in look
        else "wide"
        if re.search("玻璃|大窗|成排", look)
        else "pair"
    )
    kind = (
        "shutter"
        if "卷" in look
        else "glass"
        if re.search("店|招牌|商铺", look)
        else "house"
    )
    return [window, kind]


def surface(dest, track, arc, span, homes):
    a, b = span
    pts = track[(arc > a - 25) & (arc < b + 25)]
    uv = pixels(pts)
    lo = np.floor((uv.min(0) - 70) / 256).astype(int)
    hi = np.floor((uv.max(0) + 70) / 256).astype(int)
    tiles = []
    for y in range(lo[1], hi[1] + 1):
        row = []
        for x in range(lo[0], hi[0] + 1):
            if not fetch((x, y)):
                raise ValueError("missing aerial tile")
            u, v = x // 2, y // 2
            get(
                f"https://cyberjapandata.gsi.go.jp/xyz/experimental_bvmap/16/{u}/{v}.pbf",
                cache / "raw" / f"{u}-{v}.pbf",
            )
            row.append(
                np.dstack((cv2.imread(str(path(x, y))), *masks(x, y, centerlines=True)))
            )
        tiles.append(np.hstack(row))
    img = np.vstack(tiles)
    rgb = img[:, :, :3].copy()
    roof, roads, water, rails = cv2.split(img[:, :, 3:])
    for m, _, _, ring, _ in homes:
        if a - 120 <= m <= b + 120:
            cv2.fillPoly(
                roof,
                [
                    np.round(pixels(np.array(ring).reshape(-1, 2)) - lo * 256).astype(
                        np.int32
                    )
                ],
                255,
            )
    roads = cv2.dilate(roads, np.ones((3, 3), np.uint8))
    vegetation, canopy, _ = cover(rgb, roof > 0, roads > 0, water > 0, rails > 0)
    veg = np.uint8(vegetation) * 255
    rgb = cv2.bilateralFilter(rgb, 5, 16, 3)
    rgb[roof > 0] = [134, 139, 139]
    rgb[roads > 0] = [107, 106, 103]
    rgb[veg > 0] = (rgb[veg > 0] * [0.72, 1.11, 0.91]).clip(0, 255)
    # Bake a metric strip along the route. No satellite roofs underneath the 3D facades.
    length = int(np.ceil(b - a))
    u = np.linspace(a, b, 2 * length + 1)
    p = np.stack([np.interp(u, arc, x) for x in track.T], 1)
    right = np.gradient(p, axis=0)[:, ::-1] * [-1, 1]
    right /= np.linalg.norm(right, axis=1)[:, None]
    xy = p[:, None, :] + right[:, None, :] * np.linspace(-52, 52, 209)[None, :, None]
    grid = (pixels(xy.reshape(-1, 2)) - lo * 256).reshape(*xy.shape).astype("float32")

    def sample(src):
        return cv2.remap(src, grid, None, cv2.INTER_LINEAR)

    strip = sample(rgb)
    sr = load_sr()
    if sr is not None:
        strip = sr.upsample(strip)
        print("FSRCNN x2", strip.shape)
    else:
        print("FSRCNN unavailable, using bicubic")
        strip = cv2.resize(strip, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    strip = cv2.addWeighted(strip, 1.55, cv2.GaussianBlur(strip, (0, 0), 1.6), -0.55, 0)
    name = f"ground-{round(a)}.webp"
    if not cv2.imwrite(str(dest / "nature" / name), strip):
        raise OSError(name)
    layers = sample(np.dstack([roads, veg, roof]))
    cv2.imwrite(str(out / "survey" / f"cover-{round(a)}.png"), layers)
    dist = cv2.distanceTransform(
        np.uint8(sample(np.uint8(canopy) * 255) > 125), cv2.DIST_L2, 5
    )
    trees = []
    for i, j in np.argwhere(
        (dist == cv2.dilate(dist, np.ones((9, 9), np.uint8))) & (dist > 1.2)
    ):
        side = (int(j) - 104) / 2
        if abs(side) < 8 or any(
            (m - u[i]) ** 2 + (x - side) ** 2 < 16 for m, x, _ in trees
        ):
            continue
        trees.append(
            [
                round(float(u[i]), 1),
                side,
                round(min(float(dist[i, j]) * 0.65 + 0.6, 5), 1),
            ]
        )
    print(
        "aerial",
        name,
        "plantings",
        len(trees),
        "road pixels",
        np.sum(layers[:, :, 0] > 125),
    )
    return [a, b, name, trees]
