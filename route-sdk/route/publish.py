"""Package eligible PLATEAU geometry from a cached corridor. No raw photographs."""

from tiles import glb
from index import out, root, package, project, save, read, np, json
from geometry import load, cKDTree
from export import parameters
import struct
import shapely as sh
from collections import Counter, defaultdict

obs = read(root / project["observations"]) if project.get("observations") else {}
districts = obs.get("districts", [])
# Standalone POV sites have no PLATEAU building to replace.
replacements = [r for r in obs.get("landmarks", []) if r.get("placement") != "pov-flow"]
landmarks = {r["candidate"]: r for r in replacements}
replaced = {}
distribution = Counter()
if len(landmarks) != len(replacements):
    raise ValueError("Duplicate landmark")
current = read(out / "current.json")
dest = out / current["directory"]
track = np.array(read(root / "work/buildings/route.json"))
if not (dest / "inventory.json").is_file():
    raise ValueError("Wait for the inventory before publishing")
if len(track) < current["end_m"] - 10:
    raise ValueError("Pack the extended track first")
tree = cKDTree(track[:, [0, 2]])
ground = np.array(read(out / "ground.json"))
target = package / "extension"
target.mkdir(exist_ok=True)
catalog = dest / "catalog.json"
pred = {r["id"]: r for r in read(catalog)} if catalog.exists() else {}


# Sweep the same layout used by the renderer. Intersect the entire convex footprint,
# including long buildings whose centre lies well outside the track corridor.
def make_envelope():
    file = root / "work/buildings/envelope.json"
    if not file.exists():
        raise ValueError("Pack a track with an envelope export first")
    ext = np.array(read(file))
    if ext.shape != (len(track), 4):
        raise ValueError("Repack clearance samples")
    center = track[:, [0, 2]]
    right = np.gradient(center, axis=0)[:, ::-1] * [-1, 1]
    right /= np.linalg.norm(right, axis=1)[:, None]
    l, r = [center + right * ext[:, i, None] for i in range(2)]
    sections = sh.polygons(np.stack((l[:-1], r[:-1], r[1:], l[1:]), axis=1))
    height = track[:, 1, None] + ext[:, 2:]
    return (
        sh.STRtree(sections),
        np.minimum(height[:-1, 0], height[1:, 0]),
        np.maximum(height[:-1, 1], height[1:, 1]),
    )


sweep, low, high = make_envelope()
links = read(dest / "face-links.json") if (dest / "face-links.json").exists() else {}
audit = {}
stats = Counter()
clusters = defaultdict(list)
for rec in pred.values():
    q = rec.get("qwen", {})
    if rec.get("cluster") and q.get("material", "unknown") != "unknown":
        clusters[rec["cluster"]].append(q["material"])


def annotate(r):
    # Share only a consensus material. Never copy window positions from a neighbour.
    votes = Counter(clusters.get(r.get("cluster"), []))
    if votes and votes.most_common(1)[0][1] > max(1, sum(votes.values()) / 2):
        r = dict(r, prior=votes.most_common(1)[0][0])
    result = {}
    for i, f in enumerate(r["faces"]):
        ids = f.get("wallIndices") or links.get(f["image"])
        if not ids:
            raise ValueError("Run recover_faces.py for " + f["image"])
        params = parameters(r, f, i)
        if params[1] == "unknown" and params[5] == "unknown":
            continue
        stats["mapped_faces"] += 1
        if i:
            stats["secondary_faces"] += 1
        if "qwen" not in r and r.get("prior"):
            stats["cluster_material_faces"] += 1
        for idx in ids:
            result[idx] = params
    return result


def bounds(lo, hi):
    lo, hi = lo.astype(float), hi.astype(float)
    return {
        "box": [*((lo + hi) / 2), *np.diag(np.maximum(0.1, (hi - lo) / 2)).flatten()]
    }


def serialize(path, j, tail):
    meta = json.dumps(j, separators=(",", ":")).encode()
    meta += b" " * (-len(meta) % 4)
    data = (
        struct.pack(
            "<4sIII4s", b"glTF", 2, len(meta) + len(tail) + 20, len(meta), b"JSON"
        )
        + meta
        + tail
    )
    path.write_bytes(data)


# Carve the existing terrain only where its old end overlaps the new alignment.
def clear_terrain(file):
    if not file.exists():
        return
    j, _, arr, ps = load(file)
    data = file.read_bytes()
    tail = bytearray(data[20 + int.from_bytes(data[12:16], "little") :])
    for prim in ps:
        k = prim["attributes"]["POSITION"]
        pos = arr(k).copy()
        dist, m = tree.query(pos[:, [0, 2]])
        mask = (m > current["start_m"]) & (dist < 35)
        pos[mask, 1] = np.minimum(pos[mask, 1], track[m[mask], 1] - 1.4)
        a = j["accessors"][k]
        a.update(min=pos.min(0).tolist(), max=pos.max(0).tolist())
        off = j["bufferViews"][a["bufferView"]].get("byteOffset", 0) + 8
        tail[off : off + pos.nbytes] = pos.tobytes()
    serialize(file, j, tail)


children = []
seen = set()
bound = set()

records = defaultdict(list)
for row in read(dest / "inventory.json"):
    records[row["tile"]].append(row)
for key, rows in sorted(records.items()):
    if not rows:
        continue
    src = dest / "tiles" / (key + ".glb")
    j, _, arr, ps = load(src)
    triangles = {
        p["material"]: arr(p["attributes"]["POSITION"]).reshape(-1, 3, 3) for p in ps
    }
    groups = [[], []]
    info = {}
    styles = []
    wall = 0
    for row in rows:
        s = row["station"]
        if not current["start_m"] <= s <= current["end_m"] or row["id"] in seen:
            continue
        x, y, z = row["center"]
        w, h, d = row["size"]
        dist, m = tree.query([x, z])
        delta = track[min(m + 2, len(track) - 1)] - track[max(0, m - 2)]
        right = np.array([-delta[2], delta[0]])
        lateral = ([x, z] - track[m, [0, 2]]) @ (right / np.linalg.norm(right))
        if dist > 195:
            continue
        sample = ground[min(round(s / 20), len(ground) - 1)]
        base = (
            np.interp(lateral, [-80, -40, -20, 0, 20, 40, 80], sample[1:])
            - project["origin"]["alt"]
        )
        shift = base - (y - h / 2) - 0.45
        r = pred.get(row["id"], row)
        verts = np.concatenate(
            [triangles[g][a : a + n] for g, a, n in row["ranges"]]
        ).reshape(-1, 3)
        hits = sweep.query(
            sh.convex_hull(sh.multipoints(verts[:, [0, 2]])), predicate="intersects"
        )
        hits = hits[
            (low[hits] <= verts[:, 1].max() + shift)
            & (high[hits] >= verts[:, 1].min() + shift)
        ]
        special = landmarks.get(row["id"])
        if special:
            if np.sign(lateral) != np.sign(special["x"]) or abs(m - special["m"]) > 40:
                raise ValueError("Wrong side or chainage " + special["frame"])
            replaced[special["frame"]] = dict(
                original=row["id"],
                m=int(m),
                clearance=bool(len(hits)),
                priority=special["priority"],
            )
            if "qwen" in r:
                audit[row["id"]] = dict(reason="landmark", m=int(m))
            continue
        if len(hits):
            if "qwen" in r:
                audit[row["id"]] = dict(reason="clearance", m=int(hits.min()))
            continue
        seen.add(row["id"])
        zone = next(
            (i for i, d in enumerate(districts) if d["start"] <= m < d["end"]), -1
        )
        if zone >= 0:
            distribution[districts[zone]["id"]] += 1
        anno = annotate(r)
        if "qwen" in r:
            q = r["qwen"]
            direct = (
                any(v != "unknown" for v in q["layouts"]) or q["material"] != "unknown"
            )
            if anno and direct:
                bound.add(row["id"])
            audit[row["id"]] = dict(
                reason=("bound" if direct else "fallback") if anno else "unknown",
                m=int(m),
                tile=key,
                first=wall,
                count=sum(n for g, _, n in row["ranges"] if g == 0),
                panels=q["layouts"],
            )
        use = r.get("usage") or ""
        kind = r.get("qwen", {}).get("type", "unknown")
        if kind == "unknown":
            kind = next(
                (
                    v
                    for k, v in [
                        ("店舗", "shop"),
                        ("共同住宅", "apartment"),
                        ("住宅", "house"),
                        ("商業", "shop"),
                        ("業務", "office"),
                        ("倉庫", "industrial"),
                    ]
                    if k in use
                ),
                "unknown",
            )
        for group, start, count in row["ranges"]:
            part = triangles[group][start : start + count].copy()
            part[:, :, 1] += shift
            groups[group].append(part)
            if group == 0:
                styles.append([wall + count, kind, r.get("floors") or 0, zone])
                for n in range(count):
                    if start + n in anno:
                        info[str(wall + n)] = anno.pop(start + n)
                wall += count
        if anno:
            raise ValueError("Stale face mapping for " + row["id"])
    if not any(groups):
        continue
    file = target / src.name
    glb(file, groups)
    j, _, _, ps = load(file)
    if styles:
        ps[0]["extras"] = {"facades": info, "styles": styles, "districts": districts}
        raw = file.read_bytes()
        serialize(file, j, raw[20 + int.from_bytes(raw[12:16], "little") :])
    xyz = np.concatenate(groups[0] + groups[1]).reshape(-1, 3)
    children.append(
        dict(
            boundingVolume=bounds(xyz.min(0), xyz.max(0)),
            geometricError=0,
            content={"uri": "../extension/" + file.name},
        )
    )
if len(replaced) != len(landmarks):
    raise ValueError("Missing landmark, check catalog IDs")
if not children:
    raise ValueError("No surface buildings")
for folder in ["plateau", "buildings"]:
    file = package / folder / "tileset.json"
    if not file.exists():
        continue
    clear_terrain(file.parent / "terrain.glb")
    ts = read(file)
    top = ts["root"]
    top["children"] = [
        r
        for r in top["children"]
        if not r.get("content", {}).get("uri", "").startswith("../extension/")
    ] + children
    boxes = np.array([r["boundingVolume"]["box"] for r in top["children"]])
    radii = np.abs(boxes[:, 3:].reshape(-1, 3, 3)).sum(axis=1)
    top["boundingVolume"] = bounds(
        (boxes[:, :3] - radii).min(0), (boxes[:, :3] + radii).max(0)
    )
    save(file, ts)
print("Published", len(seen), "buildings in", len(children), "tiles")

save(
    dest / "published.json",
    dict(
        buildings=len(seen),
        tiles=len(children),
        qwen_bound=sorted(bound),
        statistics=dict(stats),
        landmarks=replaced,
        districts=dict(distribution),
        audit=audit,
    ),
)
print("Qwen bound", len(bound))
