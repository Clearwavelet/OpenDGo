"""Offline facade selection from existing survey evidence. No inference service."""

import re
from collections import Counter, defaultdict
from zlib import crc32

import cv2
import numpy as np

# Keep layer order stable. Period in metres is set in Facade.ts.
KINDS = ("plaster", "siding", "tile", "concrete", "wood", "metal")
RULES = (
    ("metal", "铁皮|金属板|波纹板|鋼板|彩钢|トタン"),
    ("wood", "木板|木材|木质|木造|杉板|下見板"),
    ("tile", "瓷砖|贴砖|面砖|磁砖|砖墙|タイル"),
    ("siding", "横板|挂板|板条|サイディング"),
    ("concrete", "混凝土|水泥板|コンクリート"),
    ("plaster", "砂浆|抹灰|灰泥|涂料|モルタル"),
)


def material(obs):
    for text in (obs.get("material"), obs.get("look")):
        for kind, regex in RULES:
            if re.search(regex, text or ""):
                return kind
    return None


def assign(ids, homes, buildings, bindings, frames, pos):
    # One vote per observed building, even during long station stops.
    votes = defaultdict(Counter)
    where = {}
    for frame in frames:
        for obs in frame.get("buildings", []):
            if (
                obs.get("id")
                and (kind := material(obs))
                and frame.get("camera_m_est") is not None
            ):
                votes[obs["id"]][kind] += 1
                where.setdefault(obs["id"], int(pos(frame["camera_m_est"]) // 250))
    streets = defaultdict(Counter)
    for key, tally in votes.items():
        streets[where[key]][tally.most_common(1)[0][0]] += 1
    usage = {b["id"]: b.get("usage") or "" for b in buildings}
    result = []
    direct = 0
    for key, (m, height, *_) in zip(ids, homes, strict=True):
        evidence = Counter()
        for entry in bindings.get(key, {}).get("observations", []):
            if kind := material(entry["appearance"]):
                evidence[kind] += 1
        if evidence:
            kind = evidence.most_common(1)[0][0]
            direct += 1
            result.append(kind.upper())
            continue
        use = usage[key]
        if re.search("工場|倉庫", use):
            weights = [2, 1, 0, 3, 0, 10]
        elif height >= 11 or re.search("共同住宅|商業|文教", use):
            weights = [5, 2, 7, 6, 0, 0]
        else:
            weights = [7, 8, 2, 1, 2, 1]
        local = streets[int(m // 250)]
        for i, k in enumerate(KINDS):
            weights[i] *= 1 + min(2, local[k] * 0.35)
        index = np.searchsorted(
            np.cumsum(weights), crc32(key.encode()) / 2**32 * sum(weights), side="right"
        )
        result.append(KINDS[index])
    print(
        "wall types",
        Counter(s.lower() for s in result),
        "direct",
        direct,
        "neighbourhood votes",
        len(votes),
    )
    # Case records direct material evidence, separately from building identity.
    return "".join(k[0] for k in result)


def atlas(dest):
    """Six periodic height fields with 16px gutters. Store tangent XY, brightness."""
    dest.mkdir(parents=True, exist_ok=True)
    n = 256
    rng = np.random.default_rng(472)
    y, x = np.indices((n, n), dtype=float)

    def noise(w, h):
        return cv2.remap(
            rng.standard_normal((h, w)).astype("float32"),
            np.float32(x * w / n),
            np.float32(y * h / n),
            cv2.INTER_CUBIC,
            borderMode=cv2.BORDER_WRAP,
        )

    def joint(coord, period, width):
        return np.exp(
            -((np.minimum(coord % period, period - coord % period) / width) ** 2)
        )

    layers = []
    fine = noise(n, n)
    mottling = noise(9, 9) * 4 + noise(3, 4) * 3

    def add(relief, tone):
        def delta(axis):
            return np.roll(relief, 1, axis) - np.roll(relief, -1, axis)

        rgb = np.dstack([128 + tone + mottling, 128 - delta(0), 128 + delta(1)])
        layers.append(
            np.pad(np.uint8(np.clip(rgb, 3, 253)), ((16, 16), (16, 16), (0, 0)), "wrap")
        )

    add(fine * 5 + noise(80, 80) * 6, fine * 7 + noise(90, 90) * 8)
    seam = joint(y, 32, 1.25)
    add(
        -seam * 52 + fine * 3,
        -seam * 55 + ((y % 32) / 32 - 0.5) * 18 + noise(9, 128) * 5,
    )
    gap = np.maximum(joint(y, 16, 0.85), joint(x + 32 * (y // 16 % 2), 64, 0.85))
    tiles = rng.normal(0, 8, (16, 4))[
        (y // 16).astype(int), (((x + 32 * (y // 16 % 2)) // 64) % 4).astype(int)
    ]
    add(-gap * 36 + fine * 2, tiles - gap * 43 + fine * 3)
    # Local CC0 concrete already shipped by the route, mirrored at its borders.
    raw = cv2.imread(str(dest / "concrete_wall_004.jpg"), 0)
    cement = (
        cv2.resize(raw, (128, 128), interpolation=cv2.INTER_AREA).astype(float)
        if raw is not None
        else noise(16, 16)[:128, :128]
    )
    cement = np.pad(cement, ((0, 128), (0, 128)), "symmetric")
    cement = np.clip((cement - np.median(cement)) * 1.45, -48, 40)
    form = joint(x, 128, 1) + joint(y, 128, 1)
    add(cement * 0.46 + fine * 6 - form * 20, cement + fine * 8 - form * 28)
    plank = joint(x, 32, 1.3)
    grain = noise(150, 4) * 10 + noise(40, 3) * 7 + noise(8, 1) * 8
    add(grain * 0.61 - 55 * plank, grain - 65 * plank)
    rib = np.cos(x * np.pi / 8)
    add(54 * rib, 15 * rib + noise(64, 3) * 4)
    image = np.vstack([np.hstack(layers[:3]), np.hstack(layers[3:])])
    if not cv2.imwrite(str(dest / "walls.png"), image):
        raise OSError(dest)
