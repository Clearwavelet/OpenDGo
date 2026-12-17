"""Local ENU, uncompressed, triangle-list GLBs exported by OdakyuGo."""

from pathlib import Path
import cv2, json, hashlib, numpy as np
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from scipy.spatial import cKDTree
from scipy.signal import find_peaks

import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from project import root,project,sdk,models,package
src = root / project.get("originalTiles","source/tiles")
work = root / "work/buildings"
out = root / "output/buildings"
for d in [out / "facades", work / "tiles", work / "qwen"]:
    d.mkdir(exist_ok=True, parents=True)


def read(p):
    return json.loads(p.read_text())


def write(p, obj):
    tmp = p.with_suffix(".tmp")
    tmp.write_text(
        obj
        if isinstance(obj, str)
        else json.dumps(obj, ensure_ascii=False, allow_nan=False, separators=(",", ":"))
    )
    tmp.replace(p)


def digest(b):
    return hashlib.sha256(b).hexdigest()


def load(p):
    b = p.read_bytes()
    n = int.from_bytes(b[12:16], "little")
    j = json.loads(b[20 : 20 + n])

    def view(k):
        v = j["bufferViews"][k]
        start = 28 + n + v.get("byteOffset", 0)
        return b[start : start + v["byteLength"]]

    def arr(k):
        a = j["accessors"][k]
        return np.frombuffer(
            view(a["bufferView"]),
            dtype={5126: "<f4", 5125: "<u4", 5123: "<u2"}[a["componentType"]],
        ).reshape(a["count"], -1)

    return j, view, arr, [p for m in j["meshes"] for p in m["primitives"]]


def triangles(p):
    j, v, a, ps = load(p)
    if any(set(n) & {"matrix", "scale", "rotation", "translation"} for n in j["nodes"]):
        raise ValueError("requires baked ENU")
    for prim in ps:
        idx = a(prim["indices"]).reshape(-1, 3)
        attr = prim["attributes"]
        xyz = a(attr["POSITION"])[idx]
        mat = j["materials"][prim["material"]]
        uv = img = None
        if mat["name"].startswith("PLATEAU") and "TEXCOORD_0" in attr:
            t = j["textures"][mat["pbrMetallicRoughness"]["baseColorTexture"]["index"]]
            k = (t if "source" in t else next(iter(t["extensions"].values())))["source"]
            img = cv2.imdecode(
                np.frombuffer(v(j["images"][k]["bufferView"]), np.uint8), 1
            )
            uv = a(attr["TEXCOORD_0"])[idx] * [img.shape[1], img.shape[0]] - 0.5
        yield xyz, uv, img


def unwrap(tris, uv, img):
    # Project coplanar triangles into a metric vertical wall plane and sample atlas via barycentric UVs.
    ab = tris[0, 1:] - tris[0, 0]
    n = np.cross(*ab)
    axis = np.array([n[2], 0, -n[0]])
    axis /= np.linalg.norm(axis)
    xy = np.stack([tris @ axis, -tris[:, :, 1]], axis=2)
    xy -= xy.min((0, 1))
    w, h = xy.max((0, 1))
    if min(w, h) < 2 or max(w, h) > 500:
        return
    det = lambda x: abs(np.linalg.det(x[:, 1:] - x[:, :1]))
    area = det(xy).sum()
    if area < w * h or area < 16:
        return
    ppm = np.sqrt(det(uv).sum() / area)
    if ppm < 0.5:
        return
    scale = min(ppm, 512 / max(w, h))
    W, H = round(w * scale), round(h * scale)
    if min(W, H) < 6:
        return
    dst = np.full((H, W, 2), -1, "f")
    for s, t in zip(xy * scale - 0.5, uv):
        if abs(np.linalg.det(s[1:] - s[0])) < 0.01:
            continue
        mat = cv2.getAffineTransform(s.astype("f"), t.astype("f"))
        mask = np.zeros((H, W), "uint8")
        cv2.fillConvexPoly(mask, np.rint(s).astype("int32"), 1)
        y, x = np.where(mask)
        dst[y, x] = np.stack([x, y, np.ones_like(x)], 1) @ mat.T
    bgr = cv2.remap(img, dst, None, cv2.INTER_LINEAR)
    mask = dst[:, :, 0] >= 0
    if not mask.any():
        return
    bgr[~mask] = np.median(bgr[mask], axis=0)
    gray = cv2.cvtColor(bgr, cv2.COLOR_BGR2GRAY)

    def peaks(profile):
        if len(profile) < 14:
            return []
        pk, _ = find_peaks(
            -profile,
            distance=max(2, int(scale * 1.45)),
            prominence=max(9, profile.std() * 0.75),
        )
        return [
            round(float((x + 0.5) / len(profile)), 3)
            for x in pk
            if 0.045 < (x + 0.5) / len(profile) < 0.955
        ]

    data = dict(
        ppm=round(float(ppm), 2),
        width=round(float(w), 2),
        height=round(float(h), 2),
        rgb=np.percentile(bgr[mask], 65, axis=0)[::-1].astype(int).tolist(),
        contrast=round(float(gray.std()), 2),
        cols=peaks(gray.mean(0)),
        rows=peaks(gray.mean(1)),
    )
    return data, bgr


def extract(p, tree):
    arrays = []
    maps = {}
    for xyz, uv, img in triangles(p):
        if uv is not None:
            offset = sum(map(len, arrays))
            for k in range(len(xyz)):
                maps[k + offset] = (uv[k], img)
        arrays.append(xyz)
    t = np.concatenate(arrays).astype(float)
    _, ids = np.unique(
        np.rint(t.reshape(-1, 3) * 1000).astype("int64"), axis=0, return_inverse=True
    )
    ids = ids.reshape(-1, 3)
    graph = coo_matrix(
        (np.ones(ids.size), (ids.ravel(), np.roll(ids, 1, axis=1).ravel())),
        shape=(ids.max() + 1,) * 2,
    )
    count, labels = connected_components(graph, directed=False)
    comp = labels[ids[:, 0]]
    normals = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
    normals /= np.maximum(1e-9, np.linalg.norm(normals, axis=1)[:, None])
    order = np.argsort(comp, kind="stable")
    rows = []
    for k, ii in enumerate(np.split(order, np.cumsum(np.bincount(comp))[:-1])):
        pts = t[ii].reshape(-1, 3)
        lo = pts.min(0)
        hi = pts.max(0)
        size = hi - lo
        if min(size) < 2 or size[1] < 2.45:
            continue
        key = f"{p.stem}-{k}"
        dist, station = tree.query(pts[:, [0, 2]])
        d = int(dist.argmin())
        walls = {}
        for idx in ii:
            if idx not in maps or abs(normals[idx, 1]) > 0.12:
                continue
            n = normals[idx].copy()
            if n[abs(n).argmax()] < 0:
                n = -n
            group = tuple(np.rint(n * 200)) + (
                round(float(n @ t[idx, 0]) * 10),
                id(maps[idx][1]),
            )
            walls.setdefault(group, []).append(int(idx))
        faces = []
        for group in walls.values():
            result = unwrap(
                t[group], np.stack([maps[i][0] for i in group]), maps[group[0]][1]
            )
            if not result:
                continue
            info, image = result
            name = f"facades/{key}-{len(faces)}.png"
            if not cv2.imwrite(str(out / name), image):
                raise IOError(name)
            faces.append(dict(**info, image=name, tri=group))
        faces.sort(
            key=lambda f: (
                f["width"] * f["height"] * min(6, f["ppm"]) * min(25, f["contrast"])
            ),
            reverse=True,
        )
        rows.append(
            dict(
                id=key,
                tile=p.stem,
                center=((hi + lo) / 2).round(3).tolist(),
                size=size.round(3).tolist(),
                tri=ii.tolist(),
                station=int(station[d]),
                distance=round(float(dist[d]), 2),
                faces=faces,
                hasUV=bool(walls),
            )
        )
    return rows
