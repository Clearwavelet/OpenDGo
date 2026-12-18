"""Bake track-relative ground materials from SkyScapes masks and GSI vectors."""

from functools import lru_cache
import sys

import shapely as sh

from index import package, save, models

sys.path.insert(0, str(models / "sr-python"))
from aerial_color import cover, load_sr
from detail_maps import detail_maps
from ortho import cache, cv2, masks, np, path, pixels, read

# RGB templates: yard, asphalt, turf, canopy, parking, gravel, water, paving.
palette = np.float32(
    [
        [159, 151, 136],
        [94, 95, 98],
        [126, 144, 83],
        [74, 98, 58],
        [118, 117, 114],
        [137, 126, 108],
        [72, 109, 127],
        [177, 172, 161],
    ]
)


@lru_cache(12)
def classify(x, y):
    photo = cv2.imread(str(path(x, y)))
    pred = cv2.imread(str(cache / "semantic" / f"17-{x}-{y}.png"), 0)
    if photo is None or pred is None:
        raise ValueError(f"Missing tile {x} {y}")
    building, road, water, rail = [m > 0 for m in masks(x, y, centerlines=True)]
    land = np.zeros_like(pred)
    land[np.isin(pred, [6, 7, 18])] = 7
    land[np.isin(pred, [2, 4])] = 5
    land[np.isin(pred, [1, 9])] = 1
    _, s, v = cv2.split(cv2.cvtColor(photo, cv2.COLOR_BGR2HSV))
    # SkyScapes uses 13 cm pixels. Reject merged vehicle blobs on 1 m imagery.
    _, cc, stats, _ = cv2.connectedComponentsWithStats(
        np.uint8((pred >= 11) & (pred <= 16))
    )
    good = (
        (stats[:, 4] >= 4)
        & (stats[:, 4] <= 25)
        & (stats[:, 2] <= 8)
        & (stats[:, 3] <= 8)
    )
    good[0] = False
    vehicles = good[cc]
    paved = (s < 63) & (v > 65) & (v < 216)
    parking = (pred == 3) & (cv2.blur(np.float32(paved), (7, 7)) > 0.52)
    # Tiny high-contrast objects within paved lots are candidates only.
    peaks = cv2.morphologyEx(v, cv2.MORPH_TOPHAT, np.ones((5, 5), np.uint8))
    count, ids, boxes, _ = cv2.connectedComponentsWithStats(
        np.uint8((peaks > 38) & (v > 145) & (s < 58) & parking)
    )
    for i in range(1, count):
        x0, y0, w, h0, area = boxes[i]
        if (
            4 <= area <= 15
            and 2 <= min(w, h0) <= 3
            and 3 <= max(w, h0) <= 6
            and area >= w * h0 * 0.55
        ):
            region = ids[y0 : y0 + h0, x0 : x0 + w]
            vehicles[y0 : y0 + h0, x0 : x0 + w] |= region == i
    land[parking | vehicles] = 4
    road = cv2.dilate(np.uint8(road), np.ones((3, 3), np.uint8)) > 0
    vegetation, canopy, water = cover(photo, building, road, water, rail)
    land[vegetation] = 2
    land[canopy] = 3
    land[building] = 0
    land[rail] = 5
    land[road & ~building] = 1
    land[water] = 6
    return photo, land, vehicles & (land == 4)


def write_mix(file, land):
    # OpenCV stores BGR. Shader reads grass, gravel, asphalt in RGB.
    weights = np.dstack([np.isin(land, [1, 4, 7]), land == 5, np.isin(land, [2, 3])])
    if not cv2.imwrite(str(file), np.uint8(weights) * 255):
        raise OSError(file)


@lru_cache(12)
def tile(x, y):
    photo, land, vehicles = classify(x, y)
    # Keep the labels independent of SR. Interpolate only the radiometry.
    sr = load_sr()
    enhanced = (
        sr.upsample(photo)
        if sr is not None
        else cv2.resize(photo, (512, 512), interpolation=cv2.INTER_CUBIC)
    )
    return enhanced[:, :, ::-1], land, vehicles


def sample(coords):
    ij = np.floor(coords / 256).astype(int)
    data = np.empty((*ij.shape[:2], 5), np.uint8)
    for x in np.unique(ij[:, :, 0]):
        valid = ij[:, :, 0] == x
        for y in np.unique(ij[:, :, 1][valid]):
            take = valid & (ij[:, :, 1] == y)
            photo, land, vehicles = tile(x, y)
            uv = coords[take] % 256
            u, v = uv.astype(int).T
            i, j = (uv * 2).astype(int).T
            data[take] = np.column_stack([photo[j, i], land[v, u], vehicles[v, u]])
    return data


def gardens(route, route_stops, m, land, occupied, existing, line, right, homes):
    """Fill gaps behind the railway boundary. All positions here are synthetic."""
    rng = np.random.default_rng(827 + int(m[0]))
    x = (np.arange(land.shape[1]) - 104) / 2
    blocked = np.isin(land, [1, 4, 5, 6]) | (occupied > 0)
    for key in ("bridge", "tunnel", "elevated", "street_running", "coast", "hills"):
        for a, b in route["spans"].get(key, []):
            rows = (m >= a - 3) & (m <= b + 3)
            if key == "coast":
                blocked[rows, :105] = True
            elif key == "hills":
                blocked[rows, 74:135] = True
            else:
                blocked[rows] = True
    for c in route["crossings"]:
        blocked[np.abs(m - c) < 6] = True
    # Railway margin may overlap the raster's broad rail symbol, but never a road.
    verge = blocked & (land != 5)
    for key in ("bridge", "tunnel", "elevated", "street_running", "coast", "hills"):
        for a, b in route["spans"].get(key, []):
            verge[(m >= a - 3) & (m <= b + 3)] = True
    for c in route["crossings"]:
        verge[np.abs(m - c) < 6] = True
    for stop in route_stops:
        platform = route["platforms"].get(stop["code"])
        if platform:
            side, length, width, _ = platform
            near = (m >= stop["m"] - length - 8) & (m <= stop["m"] + 8)
            protection = (side * x > 0) & (abs(x) < width + 4)
            verge[near] |= protection
            blocked[near] |= protection
    for a, b, side, _ in route["branches"]:
        verge[(m >= a - 5) & (m <= b + 5)] |= np.abs(x - side) < 4.5
        blocked |= ((m >= a - 4) & (m <= b + 4))[:, None] & (np.abs(x - side) < 4.4)
    for d, side, h in existing:
        if m[0] - 4 <= d <= m[-1] + 4:
            blocked |= (np.abs(m - d) < 3)[:, None] & (np.abs(x - side) < 3)
    wall = cv2.distanceTransform(1 - occupied, cv2.DIST_L2, 5) * 0.5
    free = cv2.distanceTransform(np.uint8(~blocked), cv2.DIST_L2, 5) * 0.5

    def overlaps(j, x, half_width, half_length):
        # Check in ENU too: a tangent-plane raster is approximate on tight bends.
        center = line[j] + x * right[j]
        along = right[j, ::-1] * [1, -1] * half_length
        across = right[j] * half_width
        footprint = sh.Polygon(
            [
                center + a * along + b * across
                for a, b in ((1, 1), (1, -1), (-1, -1), (-1, 1))
            ]
        )
        return len(homes.query(footprint, predicate="intersects")) > 0

    items = []
    turf = np.zeros_like(land)
    for side in [-1, 1]:
        at = 104 + side * 7
        for j in range(4, len(m) - 4, 6):
            if verge[j - 3 : j + 4, at - 1 : at + 2].any() or rng.random() < 0.28:
                continue
            if overlaps(j, 3.5 * side, 0.83, 1.62):
                continue
            items.append([round(float(m[j]), 2), 3.5 * side, "verge"])
            turf[j - 3 : j + 3, at - 1 : at + 2] = 1
            free[j - 4 : j + 5, at - 5 : at + 6] = 0
        # One near lot and an occasional further row. Keep station forecourts open.
        j = 6
        while j < len(m) - 6:
            d = round(float(m[j]), 2)
            station = any(stop["m"] - 65 < d < stop["m"] + 14 for stop in route_stops)
            for lo, hi in [(4, 12), (12, 25)]:
                choices = np.flatnonzero(
                    (x * side >= lo) & (x * side < hi) & (free[j] >= 1.1)
                )
                if not len(choices) or (lo > 4 and rng.random() < 0.53):
                    continue
                greenery = np.isin(land[j, choices], [2, 3])
                scores = (
                    rng.random(len(choices))
                    + greenery * 0.7
                    + np.minimum(free[j, choices], 3) * 0.25
                    - 0.04 * np.abs(x[choices])
                )
                i = int(choices[scores.argmax()])
                radius = free[j, i]
                green = land[j, i] in [2, 3]
                if station and abs(x[i]) < 5:
                    continue
                if (
                    radius > 2.8
                    and not green
                    and not station
                    and wall[j, i] < 10
                    and rng.random() < 0.34
                ):
                    kind = "driveway"
                elif radius >= 1.9 and (green or rng.random() < 0.30):
                    kind = "sapling"
                elif (
                    radius >= 1.6
                    and wall[j, i] < 6
                    and not green
                    and rng.random() < 0.5
                ):
                    kind = "fence"
                else:
                    kind = "hedge" if radius >= 1.55 else "shrub"
                width, length = {
                    "driveway": (2.72, 1.6),
                    "sapling": (2.15, 2.15),
                    "shrub": (0.85, 0.85),
                }.get(kind, (1.1, 1.65))
                if overlaps(j, x[i], width, length):
                    continue
                items.append([d, float(x[i]), kind])
                free[j - 6 : j + 7, i - 9 : i + 10] = 0
                if kind != "driveway":
                    cv2.ellipse(
                        turf,
                        (i, j),
                        (2 if kind == "sapling" else 1, 2 if kind == "shrub" else 3),
                        0,
                        0,
                        360,
                        1,
                        -1,
                    )
            j += int(rng.integers(12, 21))
    # Scattered low growth on the near, classified grass patches only.
    # Keep the full tuft clear of plot boundaries, cars and generated gardens.
    meadow = (
        np.isin(land, [2, 3]) & (free >= 1.25) & (np.abs(x) <= 16) & (np.abs(x) >= 4)
    )
    for j in range(3, len(m) - 3, 4):
        for side in [-1, 1]:
            choices = np.flatnonzero(meadow[j] & (x * side > 0))
            if not len(choices):
                continue
            i = rng.choice(choices)
            if overlaps(j, x[i], 0.65, 1.1):
                continue
            items.append([round(float(m[j]), 2), float(x[i]), "tuft"])
    land[(turf > 0) & ~blocked] = 2
    return items


def bake():
    print("Aerial detail:", "FSRCNN x2" if load_sr() is not None else "bicubic x2")
    xyz = np.array(read(package / "alignment.json"))
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xyz, axis=0), axis=1))]
    route = read(package / "corridor.json")
    spans = route["spans"]
    stops = read(package / "route.json")["stations"]

    def has(key, m):
        return any(a <= m <= b for a, b in spans.get(key, []))

    assets = package / "nature"
    detail_maps(assets)
    rng = np.random.default_rng(76)
    items = []
    footprints = [
        (m, np.asarray(ring).reshape(-1, 2)) for m, _, _, ring, _ in route["homes"]
    ]
    homes = sh.STRtree([sh.Polygon(ring) for _, ring in footprints])
    stats = np.zeros(len(palette), int)
    for start in range(0, int(np.ceil(arc[-1])), 180):
        end = min(start + 180, arc[-1])
        m = np.linspace(start, end, max(2, round((end - start) * 2)))
        line = np.stack([np.interp(m, arc, xyz[:, k]) for k in (0, 2)], 1)
        right = np.gradient(line, axis=0)[:, ::-1] * [-1, 1]
        right /= np.linalg.norm(right, axis=1, keepdims=True)
        a, b = pixels(line), pixels(line + right)
        pos = (
            a[:, None, :]
            + (b - a)[:, None, :] * np.linspace(-52, 52, 209)[None, :, None]
        )
        data = sample(pos)
        land = data[:, :, 3].copy()
        land[:, 100:109] = 5
        occupied = np.zeros_like(land)
        for d, ring in footprints:
            if not start - 80 < d < end + 80:
                continue
            nearest = np.argmin(np.sum((line - ring.mean(axis=0)) ** 2, axis=1))
            delta = ring - line[nearest]
            forward = right[nearest, ::-1] * [1, -1]
            contour = np.stack(
                [104 + 2 * (delta @ right[nearest]), nearest + 2 * (delta @ forward)], 1
            )
            cv2.fillPoly(occupied, [np.rint(contour).astype(np.int32)], 1)
        land[(occupied > 0) & (land != 6)] = 0
        texture_noise = rng.standard_normal((len(m) * 2, 418))
        first = len(items)
        # Keep full parking footprints clear of roads, rails and buildings.
        clear = cv2.distanceTransform(np.uint8(land == 4), cv2.DIST_L2, 5)
        trees = cv2.distanceTransform(np.uint8(land == 3), cv2.DIST_L2, 5)
        for j in range(6, len(m) - 6, 6):
            d = round(float(m[j]), 2)
            if any(
                has(k, d) for k in ("bridge", "tunnel", "elevated", "street_running")
            ):
                continue
            for i in range(16, 194, 12):
                x = (i - 104) / 2
                if abs(x) < 9 or (has("coast", d) and x < 0):
                    continue
                if any(
                    a - 5 <= d <= b + 5 and abs(x - offset) < 4.5
                    for a, b, offset, _ in route["branches"]
                ):
                    continue
                if clear[j, i] >= 5.5:
                    seen = bool(data[j - 3 : j + 4, i - 4 : i + 5, 4].any())
                    items.append(
                        [
                            d,
                            x,
                            "vehicle"
                            if seen
                            else "park"
                            if rng.random() < 0.42
                            else "bay",
                        ]
                    )
                elif j % 12 == 6 and trees[j, i] > 3:
                    items.append([d, x, "tree"])
        items.extend(
            gardens(route, stops, m, land, occupied, items[first:], line, right, homes)
        )
        write_mix(assets / f"mix-{start}.png", land)
        stats += np.bincount(land.ravel(), minlength=len(stats))
        soft = cv2.GaussianBlur(data[:, :, :3], (5, 5), 1.2)
        photo = np.where(np.isin(land, [2, 3, 5, 6])[:, :, None], data[:, :, :3], soft)
        mix = np.where(land == 0, 0.16, 0.33)[:, :, None]
        rgb = palette[land] * (1 - mix) + photo * mix
        h, w = len(m) * 2, 418
        albedo = cv2.resize(rgb, (w, h), interpolation=cv2.INTER_CUBIC)
        row, col = np.indices((h, w))
        paving = cv2.resize(land, (w, h), interpolation=cv2.INTER_NEAREST)
        # Expansion joints and edge wear. Keep plant and asphalt templates free of joints.
        seams = (((row + start * 4) % 14 == 0) | (col % 13 == 0)) & np.isin(
            paving, [0, 7]
        )
        albedo[seams] *= 0.84
        border = cv2.distanceTransform(np.uint8(paving == 1), cv2.DIST_L2, 3)
        albedo[(border > 0) & (border < 1.5)] *= 1.21
        shade = cv2.distanceTransform(1 - occupied, cv2.DIST_L2, 3)
        albedo *= 1 - 0.28 * np.exp(-cv2.resize(shade, (w, h))[:, :, None] / 2.8)
        noise = texture_noise
        grain = np.choose(land, [6, 5, 13, 15, 6, 12, 3, 5])
        albedo += (
            (noise + cv2.GaussianBlur(noise, (9, 9), 2) * 3)
            * cv2.resize(grain.astype(float), (w, h))
        )[:, :, None]
        file = f"land-{start}.webp"
        assert cv2.imwrite(
            str(assets / file),
            np.uint8(np.clip(albedo[:, :, ::-1], 0, 255)),
            [cv2.IMWRITE_WEBP_QUALITY, 86],
        )
        print(start, file, len(items), flush=True)
    route["groundDetail"] = 1
    route["land"] = items
    save(package / "corridor.json", route)
    (cache / "semantic" / "baked").touch()
    print("area fractions", stats / stats.sum())
    from collections import Counter

    print(Counter(row[-1] for row in items))


if __name__ == "__main__":
    bake()
