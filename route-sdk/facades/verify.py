from geo import *
import struct

stats = {}
for file in ["scaffold"] if os.getenv("SCAFFOLD") == "1" else ["scaffold", "facades"]:
    path = site / (file + ".glb")
    with path.open("rb") as f:
        size = struct.unpack("<I", f.read(20)[12:16])[0]
        glb = json.loads(f.read(size))
    for mat in glb["materials"]:
        assert (
            "metallicRoughnessTexture" in mat["pbrMetallicRoughness"]
            and "normalTexture" in mat
        )
    for prim in glb["meshes"]:
        assert {"COLOR_0", "NORMAL", "TEXCOORD_0"} <= prim["primitives"][0][
            "attributes"
        ].keys()
    model = trimesh.load_scene(path, process=False)
    for m in model.geometry.values():
        assert np.isfinite(m.vertices).all() and m.is_winding_consistent
    stats[file] = dict(
        bytes=path.stat().st_size,
        triangles=sum(len(m.faces) for m in model.geometry.values()),
        materials=[m["name"] for m in glb["materials"]],
    )
rows = read(site / "catalog.json")
assert len(read(site / "layers.json")) == len(rows) + sum(
    r["coverage"] < 0.115 for r in read(site / "layers.json")
)
for row in rows:
    for suffix in (".jpg", ".png"):
        assert (ev / (row["key"] + suffix)).exists()
stats.update(
    layers=len(read(site / "layers.json")),
    classified=len(rows),
    tokenCostFirstPass=sum(a["tokens"] for a in rows),
    secondsFirstPass=round(sum(a["seconds"] for a in rows), 2),
    landmarkCandidates=len(read(site / "landmarks.json")),
    registrationRms=np.sqrt(np.mean(np.sum((cam - target) ** 2, axis=1))),
)
print(stats)
save(site / "stats.json", stats)
