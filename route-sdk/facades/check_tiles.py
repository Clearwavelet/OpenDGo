"""Compare local exports and measure horizontal distances to wall triangles."""

from pathlib import Path
import json, numpy as np, cv2

import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from project import root,project,sdk,models,package
rows = [
    r
    for r in json.loads((root / "output/facades/site/catalog.json").read_text())
    if r["result"]["type"] == "building"
]
out = root / "output/plateau-check"
out.mkdir(exist_ok=True)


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


same = []
tex = []
wall = []
meta = []
import sys

source = sys.argv[1] if len(sys.argv) > 1 else "Offline"
for path in sorted((root / f"output/OdakyuGo-{source}/site/plateau").glob("13*.glb")):
    j, v, a, ps = load(path)
    jj, _, aa, qs = load(package / "plateau" / path.name)
    assert all(
        "matrix" not in n
        and "translation" not in n
        and "rotation" not in n
        and "scale" not in n
        for n in j["nodes"]
    )
    same.append(
        len(ps) == len(qs)
        and all(
            np.array_equal(
                a(p["attributes"]["POSITION"]), aa(q["attributes"]["POSITION"])
            )
            and np.array_equal(a(p["indices"]), aa(q["indices"]))
            for p, q in zip(ps, qs)
        )
    )
    has = False
    for i, p in enumerate(ps):
        attr = p["attributes"]
        idx = a(p["indices"]).reshape(-1, 3)
        tri = a(attr["POSITION"])[idx].astype(float)
        norm = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        size = np.linalg.norm(norm, axis=1)
        ok = (size > 0.01) & (abs(norm[:, 1]) < 0.15 * size)
        density = np.zeros(len(idx))
        mat = j["materials"][p["material"]]["pbrMetallicRoughness"]
        if (
            j["materials"][p["material"]]["name"].startswith("PLATEAU")
            and "TEXCOORD_0" in attr
            and "baseColorTexture" in mat
            and ok.any()
        ):
            has = True
            t = j["textures"][mat["baseColorTexture"]["index"]]
            img = j["images"][
                (t if "source" in t else next(iter(t["extensions"].values())))["source"]
            ]
            h, w = cv2.imdecode(np.frombuffer(v(img["bufferView"]), np.uint8), 0).shape
            uv = a(attr["TEXCOORD_0"])[idx] * [w, h]
            density = np.sqrt(
                abs(np.linalg.det(uv[:, 1:] - uv[:, :1])) / np.maximum(size, 0.01)
            )
        wall.append(tri[ok][:, :, [0, 2]])
        meta.extend(
            (path.stem, i, int(k), round(float(density[k]), 2))
            for k in np.flatnonzero(ok)
        )
    tex.append(has)
tri = np.concatenate(wall)
ab = np.roll(tri, -1, axis=1) - tri
den = np.maximum(1e-12, (ab * ab).sum(2))
density = np.array([x[-1] for x in meta])
result = []
for r in rows:
    delta = np.array(r["position"])[[0, 2]] - tri
    d = np.linalg.norm(
        delta - ab * np.clip((delta * ab).sum(2) / den, 0, 1)[:, :, None], axis=2
    ).min(1)
    k = np.argmin(np.where(density > 0, d, np.inf))
    result.append(
        dict(
            key=r["key"],
            nearest_m=round(float(d.min()), 2),
            textured_m=round(float(d[k]), 2),
            nearest_texture=meta[k],
        )
    )
print(len(same), sum(same), sum(tex), len(result))
print(
    [
        (r["key"], r["nearest_m"], r["textured_m"], r["nearest_texture"][-1])
        for r in result
    ]
)
(out / f"{source}-distances.json").write_text(json.dumps(result, indent=1))
