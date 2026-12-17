from index import *
import sys, struct, cv2, DracoPy
from collections import defaultdict

sys.path.insert(0, str(sdk / "buildings"))
from geometry import unwrap


def glb(p, groups):
    blob = bytearray()
    views = []
    acc = []
    prims = []

    def add(a):
        dtype = "<f4" if a.ndim == 2 else "<u4"
        raw = a.astype(dtype).tobytes()
        views.append(dict(buffer=0, byteOffset=len(blob), byteLength=len(raw)))
        blob.extend(raw)
        ac = dict(
            bufferView=len(views) - 1,
            componentType=5126 if a.ndim == 2 else 5125,
            count=len(a),
            type="VEC3" if a.ndim == 2 else "SCALAR",
        )
        if a.ndim == 2:
            ac.update(min=a.min(0).tolist(), max=a.max(0).tolist())
        acc.append(ac)
        return len(acc) - 1

    for i, g in enumerate(groups):
        if not g:
            continue
        a = np.concatenate(g).reshape(-1, 3).astype("f")
        prims.append(
            dict(
                attributes=dict(POSITION=add(a)),
                indices=add(np.arange(len(a))),
                material=i,
            )
        )
    j = dict(
        asset=dict(version="2.0"),
        scene=0,
        scenes=[dict(nodes=[0])],
        nodes=[dict(mesh=0)],
        meshes=[dict(primitives=prims)],
        buffers=[dict(byteLength=len(blob))],
        accessors=acc,
        bufferViews=views,
        materials=[
            dict(
                name=n,
                doubleSided=True,
                pbrMetallicRoughness=dict(metallicFactor=0, roughnessFactor=0.85),
            )
            for n in ("wall", "roof")
        ],
    )
    b = json.dumps(j).encode()
    b += b" " * (-len(b) % 4)
    tmp = p.with_suffix(".tmp")
    tmp.write_bytes(
        struct.pack("<4sIII4s", b"glTF", 2, len(b) + len(blob) + 28, len(b), b"JSON")
        + b
        + struct.pack("<I4s", len(blob), b"BIN\0")
        + blob
    )
    tmp.replace(p)


def decode(path):
    b = path.read_bytes()
    magic, ver, size, f, j, a, r = struct.unpack_from("<4s6I", b)
    if size != len(b) or magic != b"b3dm":
        raise ValueError("truncated b3dm")
    meta = json.loads(b[28 + f + j : 28 + f + j + a])
    h = 28 + f + j + a + r
    n = struct.unpack_from("<I", b, h + 12)[0]
    g = json.loads(b[h + 20 : h + 20 + n])
    if len(g["meshes"]) != 1 or any(
        set(nd) & {"matrix", "scale", "translation", "rotation"} for nd in g["nodes"]
    ):
        raise ValueError("unexpected GLTF transforms")

    def view(i):
        q = g["bufferViews"][i]
        start = h + 28 + n + q.get("byteOffset", 0)
        return b[start : start + q["byteLength"]]

    centerOffset = np.asarray(g["extensions"]["CESIUM_RTC"]["center"]) - center
    for p in g["meshes"][0]["primitives"]:
        ext = p["extensions"]["KHR_draco_mesh_compression"]
        mesh = DracoPy.decode(view(ext["bufferView"]))
        data = {v["unique_id"]: v["data"] for v in mesh.attributes}
        attr = {k: data[i] for k, i in ext["attributes"].items()}
        x, y, z = attr["POSITION"].T
        xyz = (np.stack([x, -z, y], 1) + centerOffset) @ rot.T
        # Same approximate vertical adjustment as the existing Shinjuku ENU export.
        xyz[:, 1] -= project["verticalOffset"]
        tri = mesh.faces
        ids = attr["_BATCHID"].ravel().astype(int)[tri]
        if (ids != ids[:, :1]).any():
            raise ValueError("cross-building faces")
        im = uv = None
        if "TEXCOORD_0" in attr:
            mat = g["materials"][p["material"]]["pbrMetallicRoughness"][
                "baseColorTexture"
            ]["index"]
            t = g["textures"][mat]
            im = cv2.imdecode(
                np.frombuffer(
                    view(
                        g["images"][
                            (
                                t
                                if "source" in t
                                else t["extensions"]["EXT_texture_webp"]
                            )["source"]
                        ]["bufferView"]
                    ),
                    np.uint8,
                ),
                1,
            )
            uv = attr["TEXCOORD_0"][tri] * [im.shape[1], im.shape[0]] - 0.5
        yield meta, xyz[tri], ids[:, 0], uv, im


def process(r, path, dest, tree, radius, skip=()):
    parts = defaultdict(list)
    for meta, t, ids, uv, img in decode(path):
        order = ids.argsort()
        for ix in np.split(order, np.flatnonzero(np.diff(ids[order])) + 1):
            if len(ix):
                parts[int(ids[ix[0]])].append(
                    (t[ix], uv[ix] if uv is not None else None, img)
                )
    groups = [[], []]
    sizes = [0, 0]
    rows = []
    for i, sets in parts.items():
        points = np.concatenate([x[0] for x in sets]).reshape(-1, 3)
        lo, hi = points.min(0), points.max(0)
        mid = (lo + hi) / 2
        if min(hi - lo) < 0.3:
            continue
        dist, k = tree.query(mid[[0, 2]])
        if dist > radius + np.linalg.norm((hi - lo)[[0, 2]]) / 2:
            continue
        ds, ks = tree.query(points[:, [0, 2]])
        if ds.min() > radius and dist > radius:
            continue
        d = int(ds.argmin())
        if any(a <= 2 * int(ks[d]) < b for a, b in skip):
            continue
        faces = []
        ranges = []
        for t, uv, img in sets:
            norms = np.cross(t[:, 1] - t[:, 0], t[:, 2] - t[:, 0])
            wall = abs(norms[:, 1]) < 0.15 * np.linalg.norm(norms, axis=1)
            start = sizes[0]
            for j, m in enumerate((wall, ~wall)):
                if m.any():
                    groups[j].append(t[m])
                    count = int(m.sum())
                    ranges.append([j, sizes[j], count])
                    sizes[j] += count
            if uv is None:
                continue
            planes = defaultdict(list)
            for idx in np.flatnonzero(wall):
                n = norms[idx] / np.linalg.norm(norms[idx])
                planes[
                    (*np.rint(n * 100), round(float(n @ (t[idx, 0] - mid)) * 10))
                ].append(idx)
            positions = start + wall.cumsum() - 1
            for ids in planes.values():
                result = unwrap(t[ids], uv[ids], img)
                if not result:
                    continue
                f, bgr = result
                f["wallIndices"] = positions[ids].tolist()
                f["image"] = f"facades/{r['key']}-{i}-{len(faces)}.png"
                if not cv2.imwrite(str(dest / f["image"]), bgr):
                    raise IOError("facade write failed")
                faces.append(f)
        faces.sort(
            key=lambda x: (
                x["width"] * x["height"] * min(x["ppm"], 6) * min(25, x["contrast"])
            ),
            reverse=True,
        )

        def field(name):
            values = meta.get(name)
            return values[i] if isinstance(values, list) and len(values) > i else None

        rows.append(
            dict(
                id=field("gml_id") or f"{r['key']}-{i}",
                tile=r["key"],
                city=r["city"],
                lod=r["lod"],
                name=field("gml:name"),
                floors=field("bldg:storeysAboveGround"),
                usage=field("bldg:usage"),
                station=int(ks[d]) * 2,
                distance=round(float(ds[d]), 2),
                size=(hi - lo).round(3).tolist(),
                center=mid.round(3).tolist(),
                ranges=ranges,
                faces=faces,
            )
        )
    if rows:
        glb(dest / "tiles" / (r["key"] + ".glb"), groups)
    return rows
