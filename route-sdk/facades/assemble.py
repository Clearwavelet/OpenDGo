from materials import *
from collections import defaultdict, Counter
from scaffold import scaffold

auto = not cfg.get("reference") or os.getenv("SCAFFOLD") == "1"
data = read(site / "catalog.json")
old = (
    scaffold(data)
    if auto
    else trimesh.load_scene(root / cfg["reference"] / "objects.glb", process=False)
)
scene = trimesh.Scene()
cube = trimesh.creation.box().vertices
report = []


def linear(color):
    return np.r_[np.rint((np.clip(color, 0, 255) / 255) ** 2.2 * 255), 255].astype(
        "uint8"
    )


def tint(hex):
    return linear(list(bytes.fromhex(hex)))


def clusters(name, v):
    body = v[0]
    centre = body.mean(0)
    d = tree.query(centre[[0, 2]])[1]
    fw, rt = axes(d)
    side = np.sign((centre - origin(d)) @ rt)
    B = body[[4, 2, 1]] - body[0]
    D, H, W = np.linalg.norm(B, axis=1)
    B /= np.array([D, H, W])[:, None]
    base = centre - B[0] * side * D * 0.5 - B[1] * (H * 0.5 - 1)
    # bind observation to a facade by projecting its metric centre into local coordinates
    sources = []
    windows = []
    for r in data:
        if (
            r.get("occluded")
            or r["side"] != side
            or r["result"].get("type") != "building"
        ):
            continue
        x, y, z = (np.array(r["position"]) - base) @ B.T
        if abs(x) > 3.6 or abs(z) > W * 0.5 + 2:
            continue
        sources.append(r)
        vec, rt = axes(r["d"])
        vec += r["slope"] * rt
        vec /= np.linalg.norm(vec)
        for rect in r["windows"]:
            l, t, w, h = np.array(rect) / ppm
            pos = (
                np.array(r["position"])
                + (l + w / 2 - r["width"] / 2) * vec
                + [0, r["top"] - t - h * 0.5, 0]
            )
            px, py, pz = (pos - base) @ B.T
            if (
                abs(pz) + w * 0.5 >= W * 0.5 - 0.12
                or py - h * 0.5 < 0.95
                or py + h * 0.5 > H - 1
            ):
                continue
            if any(
                abs(py - a[0]) < (a[3] + h) / 2 + 0.12
                and abs(pz - a[1]) < (a[2] + w) / 2 + 0.12
                for a in windows
            ):
                continue
            windows.append([py, pz, w, h, r["key"], rect])
    return B, side, base, W, H, sources, windows


def convert(name, g):
    batches = defaultdict(list)
    v = g.vertices.reshape(-1, 8, 3)
    colors = g.visual.vertex_colors[::8]
    assert len(colors) == len(v)

    def add(kind, vertices, c):
        batches[kind].append((vertices, c))

    def box(kind, x, y, z, a, b, c, color):
        add(kind, (cube * [a, b, c] + [x, y, z]) @ B + base, tint(color))

    building = name.startswith(("cluster-", "inferred-"))
    material = "paint"
    observed = []
    windows = []
    if building:
        B, side, base, W, H, observed, windows = clusters(name, v)
        if name.startswith("inferred"):
            observed = []
            windows = []
        if observed:
            material = max(observed, key=lambda a: a["coverage"] * np.log(a["points"]))[
                "result"
            ].get("material")
            if material not in ("concrete", "tile", "metal", "paint"):
                material = "paint"
            # Calibrate for diffuse shading in the video. No aerial texture or facade photo is baked into the model.
            color = np.median([a["color"] for a in observed], 0)
            colors = colors.copy()
            colors[0] = linear(
                0.75 * np.clip(color * 1.42, 35, 235)
                + 0.25 * (colors[0, :3] / 255) ** (1 / 2.2) * 255
            )
        report.append(
            dict(
                name=name,
                material=material,
                sources=[r["key"] for r in observed],
                measuredCandidates=windows,
            )
        )
        for y, z, w, h, source, rect in windows:
            x = -side
            box("glass", x * 0.066, y, z, 0.11, h, w, "3c6172")
            for k in [-1, 1]:
                box(
                    "frame", x * 0.14, y + k * h / 2, z, 0.16, 0.069, w + 0.12, "98aaac"
                )
                box("frame", x * 0.14, y, z + k * w / 2, 0.16, h, 0.067, "99abad")
            box(
                "concrete",
                x * 0.17,
                y - h / 2 - 0.08,
                z,
                0.36,
                0.082,
                w + 0.24,
                "b3b4ab",
            )
            if w > 1.05:
                box("frame", x * 0.14, y, z, 0.1, h, 0.047, "839294")
        # Shared facade grammar for exposed pipework, flashings and roof vents
        for z in [-W * 0.455, W * 0.455]:
            box("frame", -side * 0.205, H * 0.48, z, 0.08, H * 0.96, 0.08, "8b9292")
            for y in np.arange(0.86, H - 0.8, 2.6):
                box("metal", -side * 0.14, y, z, 0.27, 0.046, 0.15, "707672")
        for y in [0.34, 0.61, 0.88]:
            box("concrete", -side * 0.068, y, 0, 0.16, 0.258, W, "777770")
        for j in range(int(W / 8)):
            z = (j - int(W / 8) / 2) * 1.3
            box("frame", side * 2, H + 0.12, z, 1.04, 0.76, 0.95, "9fa3a2")
            for k in range(6):
                box(
                    "metal",
                    side * 1.45,
                    H - 0.12 + 0.081 * k,
                    z,
                    0.07,
                    0.032,
                    0.84,
                    "525f60",
                )
    for i, (verts, col) in enumerate(zip(v, colors)):
        if building:
            x, y, z = (verts.mean(0) - base) @ B.T
            a, b, c = np.ptp((verts - base) @ B.T, axis=0)
            pane = (0.07 < a < 0.15 and 1.36 < b < 1.55 and c > 0.2) or (
                0.07 < c < 0.15 and 1.34 < b < 1.55 and a > 0.6
            )
            if (
                abs(x) < 0.34
                and c < 4
                and b < 1.6
                and any(
                    abs(y - yy) < (hh + b) / 2 + 0.23
                    and abs(z - zz) < (ww + c) / 2 + 0.23
                    for yy, zz, ww, hh, *_ in windows
                )
            ):
                continue
            kind = (
                material
                if i == 0
                else "glass"
                if pane
                else "frame"
                if min(a, b, c) < 0.16
                else "concrete"
            )
            if pane:
                if a < c:
                    for k in [-1, 1]:
                        box(
                            "frame", x, y + b * k / 2, z, 0.17, 0.065, c + 0.1, "7d8a8f"
                        )
                    if c > 1.5:
                        box("frame", x, y, z, 0.19, b, 0.043, "647377")
                else:
                    for k in [-1, 1]:
                        box("frame", x + k * a / 2, y, z, 0.063, b, 0.14, "728485")
                # modest deterministic reflection variance
                col = col.copy()
                col[:3] = np.minimum(255, col[:3] * (0.8 + 0.4 * ((i * 47) % 13) / 12))
        else:
            kind = (
                "barrier"
                if name.startswith("panel-")
                else "metal"
                if name in ("wires", "gantries", "verge")
                else "paint"
            )
        add(kind, verts, col)
    for kind, items in batches.items():
        part(scene, name, kind, items)


for name, g in old.geometry.items():
    convert(name, g)
save(site / ("scaffold-binding.json" if auto else "binding.json"), report)
scene.export(site / ("scaffold.glb" if auto else "facades.glb"), include_normals=True)
print(
    "bound",
    [
        (a["name"], a["material"], a["sources"], len(a["measuredCandidates"]))
        for a in report
        if a["sources"]
    ],
)
