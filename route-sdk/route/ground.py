"""Bake georegistered, de-noised aerial ground and sparse planting candidates."""

import sys, struct, hashlib
from index import (
    root,
    models,
    cache,
    out,
    read,
    save,
    package,
    project,
    local,
    np,
    json,
)

sys.path.insert(0, str(models / "sr-python"))
from ortho import keys, path, zoom, cv2
from scipy.spatial import cKDTree
from functools import lru_cache

track = np.array(read(root / "work/buildings/route.json"))
rail = cKDTree(track[:, [0, 2]])
ground = np.array(read(out / "ground.json"))
assets = package / "ground"
assets.mkdir(exist_ok=True)
review = out / "ground"
review.mkdir(exist_ok=True)
# Exclude known above-ground footprints from the tree candidates.
blocks = []
for file in [
    root / "output/buildings/catalog.json",
    out / read(out / "current.json")["directory"] / "inventory.json",
]:
    if file.exists():
        for r in read(file):
            x, _, z = r["center"]
            w, _, d = r["size"]
            blocks.append([x, z, w / 2 + 2, d / 2 + 2])
buildings = np.array(blocks)
houses = cKDTree(buildings[:, :2]) if blocks else None


def xz(x, y, uv):
    u, v = ((np.array([x, y]) + uv) / (1 << zoom)).T
    return local(
        np.c_[u * 360 - 180, np.degrees(np.arctan(np.sinh(np.pi * (1 - 2 * v))))]
    )


@lru_cache(48)
def dem(x, y, z):
    file = cache / "dem" / f"{'dem5a' if z == 15 else 'dem'}-{x}-{y}.txt"
    if file.exists():
        return np.genfromtxt(file, delimiter=",", missing_values="e")


def mesh(x, y):
    # 7.8 m vertex spacing. Shared edges use exactly the same Mercator samples.
    side = 33
    uv = np.indices((side, side))[::-1].reshape(2, -1).T / (side - 1)
    xy = xz(x, y, uv)
    dist, m = rail.query(xy)
    z0 = project["origin"]["alt"]
    h = np.full(len(m), np.nan)
    for z in [15, 14]:
        ij = np.floor((uv + [x, y]) * (256 / 2 ** (zoom - z))).astype(int)
        for a, b in np.unique(ij // 256, axis=0):
            tile = dem(a, b, z)
            if tile is None:
                continue
            idx = (ij[:, 0] // 256 == a) & (ij[:, 1] // 256 == b) & ~np.isfinite(h)
            h[idx] = tile[ij[idx, 1] % 256, ij[idx, 0] % 256]
    h = (
        np.where(
            np.isfinite(h),
            h,
            ground[np.minimum(len(ground) - 1, np.rint(m / 20).astype(int)), 4],
        )
        - z0
    )
    delta = track[np.minimum(len(track) - 1, m + 2)] - track[np.maximum(m - 2, 0)]
    r = delta[:, [2, 0]] * [-1, 1]
    r /= np.maximum(1e-6, np.linalg.norm(r, axis=1))[:, None]
    lateral = ((xy - track[m][:, [0, 2]]) * r).sum(1)
    # Keep the terrain below the rail bed and out of the cab at open cuts.
    width = np.where(m < project.get("extensionStartKm", 0) * 1000 - 300, 6, 22)
    edge = np.maximum(-lateral - 6, lateral - width - 3)
    blend = np.clip((edge - 4) / 29, 0, 1)
    # Feather into adjacent higher ground without exposing a sharp vertical aerial image.
    h = h * blend + np.minimum(h, track[m, 1] - 0.45) * (1 - blend)
    pos = np.c_[xy[:, 0], h, xy[:, 1]].astype("<f4")
    k = np.arange(side * side).reshape(side, side)[:-1, :-1].flatten()[:, None]
    faces = (k + [0, side, 1, 1, side, side + 1]).astype("<u2")
    return pos, uv.astype("<f4"), faces


def glb(file, pos, uv, idx, img):
    parts = [
        pos.tobytes(),
        uv.tobytes(),
        idx.tobytes(),
        cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 86])[1].tobytes(),
    ]
    raw = bytearray()
    views = []
    for p in parts:
        views.append(dict(buffer=0, byteOffset=len(raw), byteLength=len(p)))
        raw.extend(p)
        raw.extend(bytes(-len(raw) % 4))
    mn = pos.min(0).tolist()
    mx = pos.max(0).tolist()
    data = dict(
        asset={"version": "2.0"},
        scene=0,
        scenes=[dict(nodes=[0])],
        nodes=[dict(mesh=0)],
        meshes=[
            dict(
                primitives=[
                    dict(
                        attributes={"POSITION": 0, "TEXCOORD_0": 1},
                        indices=2,
                        material=0,
                    )
                ]
            )
        ],
        materials=[
            dict(
                name="ground",
                doubleSided=True,
                pbrMetallicRoughness=dict(
                    baseColorTexture=dict(index=0),
                    baseColorFactor=[0.64, 0.66, 0.68, 1],
                    metallicFactor=0,
                    roughnessFactor=1,
                ),
            )
        ],
        images=[dict(bufferView=3, mimeType="image/jpeg")],
        textures=[dict(source=0, sampler=0)],
        samplers=[dict(wrapS=33071, wrapT=33071)],
        buffers=[dict(byteLength=len(raw))],
        bufferViews=views,
        accessors=[
            dict(
                bufferView=0,
                componentType=5126,
                count=len(pos),
                type="VEC3",
                min=mn,
                max=mx,
            ),
            dict(bufferView=1, componentType=5126, count=len(uv), type="VEC2"),
            dict(bufferView=2, componentType=5123, count=idx.size, type="SCALAR"),
        ],
    )
    desc = json.dumps(data, separators=(",", ":")).encode()
    desc += b" " * (-len(desc) % 4)
    file.write_bytes(
        struct.pack(
            "<4sIII4s", b"glTF", 2, len(raw) + len(desc) + 28, len(desc), b"JSON"
        )
        + desc
        + struct.pack("<I4s", len(raw), b"BIN\0")
        + raw
    )
    lo, hi = np.array(mn), np.array(mx)
    return dict(
        boundingVolume={
            "box": [
                *((lo + hi) / 2),
                *np.diag(np.maximum(0.1, (hi - lo) / 2)).flatten(),
            ]
        },
        geometricError=0,
        content={"uri": "../ground/" + file.name},
    )


def enhance(src, sr):
    # Limit smoothing to compression noise. FSRCNN enhances luma only.
    smooth = cv2.bilateralFilter(src, 5, 17, 2)
    clean = cv2.addWeighted(src, 0.5, smooth, 0.5, 0)
    high = sr.upsample(clean)
    base = cv2.resize(clean, None, fx=2, fy=2, interpolation=cv2.INTER_CUBIC)
    high = cv2.addWeighted(high, 0.76, base, 0.24, 0)
    high = cv2.addWeighted(high, 1.46, cv2.GaussianBlur(high, (7, 7), 1.45), -0.46, 0)
    b, g, r = cv2.split(clean.astype(np.float32))
    hue, sat, val = cv2.split(cv2.cvtColor(clean, cv2.COLOR_BGR2HSV))
    green = (2 * g - b - r > 9) & (hue >= 28) & (hue < 87) & (sat > 32) & (val > 38)
    green = cv2.morphologyEx(
        green.astype("uint8"), cv2.MORPH_CLOSE, np.ones((3, 3), "uint8")
    )
    green = cv2.morphologyEx(
        green.astype("uint8"), cv2.MORPH_OPEN, np.ones((3, 3), "uint8")
    )
    mask = cv2.GaussianBlur(cv2.resize(green.astype("f"), (512, 512)), (7, 7), 1.4)[
        :, :, None
    ]
    high = high.astype("f") * (1 + mask * [-0.05, 0.08, -0.065])
    return np.clip(high, 0, 255).astype("uint8"), green


def plants(x, y, mask, pos):
    canopy = cv2.distanceTransform(mask, cv2.DIST_L2, 5)
    yy, xx = np.where(
        (canopy >= 2.0) & (canopy == cv2.dilate(canopy, np.ones((9, 9), "uint8")))
    )
    if not len(xx):
        return []
    xy = xz(x, y, (np.c_[xx, yy] + 0.5) / 256)
    dist, m = rail.query(xy)
    planted = []
    for i, (a, b) in enumerate(xy):
        if not 29 < dist[i] < 118:
            continue
        if any(lo <= m[i] <= hi for lo, hi in project.get("skipSurfaceM", [])):
            continue
        if houses is not None:
            nearby = buildings[houses.query_ball_point([a, b], 100)]
            if (np.abs(nearby[:, :2] - [a, b]) < nearby[:, 2:]).all(1).any():
                continue
        if any((a - p[1]) ** 2 + (b - p[3]) ** 2 < 55 for p in planted):
            continue
        u, v = (xx[i] + 0.5) / 8, (yy[i] + 0.5) / 8
        k = int(v) * 33 + int(u)
        du, dv = u % 1, v % 1
        # Use the rendered triangle, not the nearest DEM cell, for planting height.
        a0, a1, a2, a3 = pos[[k, k + 1, k + 33, k + 34], 1]
        h = (
            a0 * (1 - du - dv) + a1 * du + a2 * dv
            if du + dv <= 1
            else a3 * (du + dv - 1) + a1 * (1 - dv) + a2 * (1 - du)
        )
        planted.append(
            [
                int(m[i]),
                round(float(a), 2),
                round(float(h) - 0.25, 2),
                round(float(b), 2),
                round(min(9.0, float(canopy[yy[i], xx[i]]) * 1.3), 1),
            ]
        )
    return planted


@lru_cache(6)
def vectors(x, y):
    import mapbox_vector_tile as mvt

    file = cache / "raw" / f"{x}-{y}.pbf"
    if not file.is_file():
        raise FileNotFoundError(file)
    return mvt.decode(file.read_bytes(), default_options={"y_coord_down": True})


def masks(x, y):
    layers = vectors(x // 2, y // 2)
    masks = []
    for key in ["building", "road", "waterarea", "railway"]:
        layer = layers.get(key, {})
        mask = np.zeros((256, 256), np.uint8)

        def project_uv(r):
            return np.rint(
                np.asarray(r) * (512 / layer["extent"]) - [256 * (x % 2), 256 * (y % 2)]
            ).astype(np.int32)

        for f in layer.get("features", []):
            g = f["geometry"]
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


def bake(x, y, sr):
    src = cv2.imread(str(path(x, y)))
    roof, roads, water, rails = masks(x, y)
    high, green = enhance(src, sr)
    green[(roof | roads | water | rails) != 0] = 0

    def soft(mask):
        return cv2.resize(
            cv2.GaussianBlur(mask.astype("f") / 255, (3, 3), 0.8), (512, 512)
        )[:, :, None]

    # Reduce duplicate aerial roofs, rail shadows and baked-in traffic without erasing markings.
    diffuse = cv2.GaussianBlur(high, (15, 15), 3)
    blur = soft(roof | rails) * 0.23 + soft(roads) * 0.05
    high = high * (1 - blur) + diffuse * blur
    # Seasonal riverbanks may disagree with the photographed water level.
    # Feather the mapped edge and leave bridges, roads and embankments alone.
    confidence = cv2.GaussianBlur(water.astype("f") / 255, (0, 0), 7)
    wet = cv2.resize(confidence, (512, 512))[:, :, None]
    aqua = wet * (1 - soft(rails | roads | roof)) * 0.26
    img = np.clip(high * (1 - aqua) + aqua * [103, 92, 65], 0, 255).astype("uint8")
    pos, uv, idx = mesh(x, y)
    file = assets / f"{x}-{y}.glb"
    entry = glb(file, pos, uv, idx, img)
    return (
        entry,
        plants(x, y, green, pos),
        src,
        img,
        int(green.sum()),
        int((water > 0).sum()),
        int((roads > 0).sum()),
    )


def main():
    model = models / "FSRCNN_x2.pb"
    if (
        hashlib.sha256(model.read_bytes()).hexdigest()
        != "366b33f0084c7b3f2bf6724f0a2c77bca94fcec9d7b6d72389d330073b380d5c"
    ):
        raise ValueError("Unexpected FSRCNN model")
    cv2.setNumThreads(4)
    sr = cv2.dnn_superres.DnnSuperResImpl_create()
    sr.readModel(str(model))
    sr.setModel("fsrcnn", 2)
    jobs = keys()
    children = []
    trees = []
    stats = []
    samples = []
    for i, (x, y) in enumerate(jobs):
        entry, pts, src, img, g, w, r = bake(x, y, sr)
        children.append(entry)
        trees.extend(pts)
        stats.append([x, y, g, w, r, len(pts)])
        if i in [9, 94, 196]:
            samples.append(
                np.hstack(
                    [cv2.resize(src, (512, 512), interpolation=cv2.INTER_LINEAR), img]
                )
            )
        if i % 25 == 0:
            print(i, len(trees), flush=True)
    cv2.imwrite(
        str(review / "compare.jpg"), np.vstack(samples), [cv2.IMWRITE_JPEG_QUALITY, 96]
    )
    save(review / "coverage.json", stats)
    save(root / "source/data/planting.json", trees)
    for folder in ("plateau", "buildings"):
        file = package / folder / "tileset.json"
        ts = read(file)
        top = ts["root"]
        top["children"] = [
            r
            for r in top["children"]
            if r["content"]["uri"] != "terrain.glb"
            and not r["content"]["uri"].startswith("../ground/")
        ] + children
        bounds = np.array([r["boundingVolume"]["box"] for r in top["children"]])
        radius = np.abs(bounds[:, 3:].reshape(-1, 3, 3)).sum(axis=1)
        lo = (bounds[:, :3] - radius).min(0)
        hi = (bounds[:, :3] + radius).max(0)
        top["boundingVolume"] = {
            "box": [*((lo + hi) / 2), *np.diag((hi - lo) / 2).flatten()]
        }
        save(file, ts)
    print(len(jobs), "tiles", len(trees), "trees")


if __name__ == "__main__":
    main()
