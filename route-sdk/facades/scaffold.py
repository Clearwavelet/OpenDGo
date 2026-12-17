"""Optional depth-layer to cuboid adapter for jobs that have no existing scene."""

from geo import *
from shapely.geometry import MultiPoint


def scaffold(data):
    scene = trimesh.Scene()
    occupied = []
    log = []
    # Prefer multi-view evidence. A strip's visible top is a lower bound on height.
    for r in sorted(data, key=lambda q: -q["coverage"] * np.log(q["points"])):
        kind = r["result"].get("type")
        if (
            kind not in ("building", "barrier")
            or r["coverage"] < 0.20
            or r.get("occluded")
        ):
            continue
        d = r["d"]
        side = r["side"]
        fw, rt = axes(d)
        z = -fw - r["slope"] * rt
        z /= np.linalg.norm(z)
        x = np.cross([0, 1, 0], z)
        width = r["width"] - 0.22
        depth = cfg.get("defaultDepth", 8) if kind == "building" else 0.28
        height = r["top"] + 0.45
        pos = np.array(r["position"])
        p = pos + side * x * depth / 2 + [0, (height - 1) / 2, 0]
        v = (
            trimesh.creation.box().vertices
            * [depth, height + 1, width]
            @ np.stack([x, [0, 1, 0], z])
            + p
        )
        footprint = MultiPoint(v[:, [0, 2]]).convex_hull
        if any(footprint.intersection(o).area > 0.3 for o in occupied):
            continue
        # Reject volumes straddling the corridor even if their centres lie outside it.
        from shapely.geometry import LineString

        if footprint.distance(LineString(route[:, [0, 2]])) < 2.8:
            continue
        if (
            footprint.distance(
                LineString(
                    [
                        origin(i)[[0, 2]]
                        for i in range(max(0, d - 30), min(len(route), d + 31))
                    ]
                )
            )
            < 2.8
        ):
            continue
        occupied.append(footprint)
        key = ("cluster-" if kind == "building" else "panel-") + r["key"]
        g = trimesh.Trimesh(
            v,
            trimesh.creation.box().faces,
            vertex_colors=np.tile([115, 120, 120, 255], (8, 1)),
            process=False,
        )
        scene.add_geometry(g, node_name=key, geom_name=key)
        log.append(key)
    if not log:
        raise ValueError("No reliable profiles above thresholds")
    save(site / "scaffold.json", log)
    return scene
