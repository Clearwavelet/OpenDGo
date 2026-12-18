"""Bake an oriented drive spline, operating stops and clearance-clipped building footprints."""

import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "models/sr-python"))
import numpy as np
import shapely as sh
from index import out, read, root, save
from match_pov import footprints
from scipy.ndimage import gaussian_filter1d as smooth
from scipy.ndimage import median_filter


def build():
    cfg = read(root / "layout.json")
    project = read(root / "project.json")
    survey = out / "survey"
    a = read(survey / "alignment.json")
    stops = a["stops"]
    src = np.array(read(out / "short-route.json"))
    chain = np.arange(len(src)) * 2.0
    chain[-1] = read(out / "current.json")["end_m"]
    reverse = stops[0]["m"] > stops[-1]["m"]
    start = stops[0]["m"]
    dist = np.r_[
        np.arange(0, start if reverse else chain[-1] - start, 2.0),
        start if reverse else chain[-1] - start,
    ]
    path = start + (-1 if reverse else 1) * dist
    xz = np.array([np.interp(path, chain, col) for col in src.T]).T
    xz = smooth(xz, 2.1, axis=0, mode="nearest")
    # Suppress DEM noise. Bridge decks and tunnels follow surveyed control regions.
    dem = np.array(read(out / "ground-center.json"))
    y = smooth(median_filter(np.interp(path, *dem.T), size=17), 18) + 0.38
    controls = np.array(cfg["elevationControls"])
    for m, h in controls:
        weight = np.clip(1 - abs(path - m) / 130, 0, 1)
        y = y * (1 - weight) + h * weight
    for lo, hi in cfg["spans"].get("elevated", []):
        mask = (path >= lo - 90) & (path <= hi + 90)
        y[mask] = np.interp(path[mask], *controls.T)
    for s in a["structures"]:
        if s["type"] in ("tunnel", "bridge"):
            lo, hi = sorted([s["from_m"], s["to_m"]])
            mask = (path > lo - 45) & (path < hi + 45)
            y[mask] = np.interp(path[mask], *controls.T)
    for s in stops:
        mask = (dist >= abs(s["m"] - start) - 56) & (dist <= abs(s["m"] - start) + 10)
        y[mask] = np.median(y[mask])
    y = smooth(y, 9, mode="nearest")
    horizontal = np.linalg.norm(np.diff(xz, axis=0), axis=1)
    for i, dy in enumerate(horizontal * (cfg["maxGrade"] - 0.0006)):
        y[i + 1] = np.clip(y[i + 1], y[i] - dy, y[i] + dy)
    y = smooth(y, 5, mode="nearest")
    xyz = np.c_[xz[:, 0], y, xz[:, 1]]
    # Parameterize all data with the same increasing 3-D arc length, including the run-out.
    arc = np.r_[0, np.cumsum(np.linalg.norm(np.diff(xyz, axis=0), axis=1))]

    def pos(m):
        return round(
            float(
                np.interp(m, path[::-1], arc[::-1])
                if reverse
                else np.interp(m, path, arc)
            ),
            2,
        )

    stations = []
    base = stops[0]["departure"]
    for s in stops:
        stations.append(
            {
                "code": s["code"] or "信",
                "name": s["name"],
                "m": pos(s["m"]),
                "signalOnly": s["code"] is None,
                "due": round((s["arrival"] or base) - base, 1),
                "dwell": s["dwell"] or 0,
            }
        )
    branches = []
    for code, l, r, width, kind in cfg["branches"]:
        center = next(s["m"] for s in stations if code in (s["code"], s["name"]))
        branches.append([round(center + l, 2), round(center + r, 2), width, kind])
    spans = {k: [sorted(map(pos, row)) for row in v] for k, v in cfg["spans"].items()}
    for s in a["structures"]:
        spans.setdefault(s["type"], []).append(
            sorted(
                [
                    pos(
                        float(np.interp(s.get("entry", s["from"]), *zip(*a["anchors"])))
                    ),
                    pos(s["to_m"]),
                ]
            )
        )
    for row in spans.get("elevated_indoor_terminal", []):
        row[1] = min(row[1] + 18, round(arc[-1], 2))
    crossing = []
    for row in read(survey / "observations.json"):
        m = row["camera_m_est"]
        if row["scene"] != "crossing" or any(
            l <= m <= r for l, r in cfg["crossingExclusions"]
        ):
            continue
        p = pos(m)
        if crossing and p - crossing[-1][-1] < 21:
            crossing[-1].append(p)
        else:
            crossing.append([p])
    crossings = [pos(m) for m in cfg.get("crossingsByMapM", [])]
    for group in crossing:
        p = group[-1] + 6
        if all(abs(p - s["m"] + 20) > 33 for s in stations):
            crossings.append(round(p, 1))
    dest = root / "package"
    dest.mkdir(exist_ok=True)
    save(dest / "alignment.json", xyz.round(3).tolist())
    limits = sorted([[pos(m), v] for m, v in cfg["limitsByMapM"]])
    manifest = {
        "version": 1,
        "direction": project.get("direction", "down"),
        "id": project["id"],
        "title": cfg["title"],
        "alignment": "alignment.json",
        "stations": stations,
        "speed": cfg["speed"],
        "cameraHeight": cfg["cameraHeight"],
        "limits": limits,
        "scenery": "corridor.json",
        "credit": cfg["credit"],
        "sources": "sources.txt",
        "lighting": {
            "tunnels": spans.get("tunnel", []),
            "daylight": [-2, -1],
            "hall": [-2, -1],
            "sun": [-0.6, 1, 0.5],
        },
    }
    video = read(root / "pov.json")
    stamps, meters = np.array(a["anchors"]).T
    fps = 10
    samples = np.interp(
        np.arange(stamps[0], stamps[-1] + 0.01, 1 / fps), stamps, meters
    )
    save(dest / "pov.json", [pos(m) for m in samples])
    manifest["pov"] = {
        "file": video["video"],
        "metres": "pov.json",
        "fps": fps,
        "duration": cfg["duration"],
        "start": stamps[0],
        "offset": 0,
        "limit": stations[-1]["m"],
        "to": len(stations) - 1,
        "cameraShift": 0,
        "forward": True,
        "departure": base,
        "verticalFov": 42,
        "height": cfg["cameraHeight"],
    }
    manifest["pov"]["from"] = 0
    manifest["vehicle"] = cfg["vehicle"]
    save(dest / "route.json", manifest)
    folder = out / read(out / "current.json")["directory"]
    buildings = read(folder / "inventory.json")
    footprints(folder, buildings)
    bindings = read(survey / "bindings.json")
    line = sh.LineString(xz)
    clear = [line.buffer(2.85)]
    for a0, b0, w, _ in branches:
        clear.append(sh.ops.substring(line, max(a0, 0), b0).buffer(abs(w) + 2.3))
    for st in stations:
        if not st["signalOnly"]:
            clear.append(
                sh.ops.substring(line, max(0, st["m"] - 65), st["m"] + 10).buffer(6.8)
            )
    for key, width in [
        ("street_running", 6.3),
        ("elevated_indoor_terminal", 12),
        ("bridge", 6),
        ("tunnel", 12),
    ]:
        for l, r in spans.get(key, []):
            clear.append(sh.ops.substring(line, l, r).buffer(width))
    for m in crossings:
        clear.append(
            sh.ops.substring(line, m - 2.6, m + 2.6).buffer(11, cap_style="flat")
        )
    exits = []
    for marker, side, length in cfg.get("streetDetails", {}).get("roadExits", []):
        m = pos(marker)
        exits.append([m, side, length])
        start = np.array(line.interpolate(m).coords[0])
        direction = start - np.array(line.interpolate(m - 6).coords[0])
        direction /= np.linalg.norm(direction)
        end = start + length * (
            direction + 0.46 * side * np.array([-direction[1], direction[0]])
        )
        clear.append(sh.LineString([start, end]).buffer(5.6))
    keepout = sh.union_all(clear)
    sh.prepare(keepout)
    homes = []
    details = cfg.get("streetDetails", {})
    street = {
        key: [[pos(m), *rest] for m, *rest in details.get(key, [])]
        for key in ("cars", "warnings", "fixtures")
    }
    street["roadExits"] = exits
    street["junctions"] = [pos(m) for m in details.get("junctions", [])]
    ids = []
    facades = []
    for b in buildings:
        if len(b["hull"]) < 3 or b["size"][1] < 2.4:
            continue
        poly = sh.Polygon(b["hull"])
        if sh.intersects(keepout, poly):
            poly = poly.difference(keepout)
            if poly.is_empty:
                continue
            poly = max(sh.get_parts(poly), key=lambda p: p.area)
        if poly.area < 12 or poly.geom_type != "Polygon":
            continue
        m = pos(b["station"])
        near = poly.distance(line)
        if near > 105:
            continue
        # No scenery across the sea side of the coastal highway.
        i = min(len(arc) - 2, np.searchsorted(arc, m))
        dx, dz = xz[i + 1] - xz[i]
        side = np.dot(np.array(poly.centroid.coords[0]) - xz[i], [-dz, dx])
        if side < 0 and any(l < m < r for l, r in spans.get("coast", [])):
            continue
        style = bindings.get(b["id"], {}).get("observations", [])
        look = style[0]["appearance"]["look"] if style else ""
        color = next(
            (
                v
                for k, v in [
                    ("白", 0xEBE8DF),
                    ("米", 0xDAC9AF),
                    ("灰", 0xB5B6B3),
                    ("褐", 0x987660),
                    ("蓝", 0xA6BCCA),
                ]
                if k in look
            ),
            0,
        )
        if not color and b["faces"]:
            rgb = np.clip(b["faces"][0]["rgb"], 100, 239).astype(int)
            color = int(rgb @ [65536, 256, 1])
        ring = np.array(poly.simplify(0.12).exterior.coords[:-1]).round(2)
        if (
            len(ring) < 3
            or len(poly.interiors)
            or sh.Polygon(ring).distance(line) < 2.7
        ):
            continue
        if near < 14 and any(
            l - 10 < m < r + 10 for l, r in spans.get("street_running", [])
        ):
            facades.append((len(homes), m, np.sign(side), near))
        ids.append(b["id"])
        homes.append(
            [
                round(m),
                round(b["size"][1], 1),
                color,
                ring.flatten().tolist(),
                bool(style),
            ]
        )
    # Artistic frontage cues use the nearest street-facing parcel on that side.
    # These are separate from surveyed identities and never count as matches.
    used = set()
    street["frontages"] = {}
    for marker, side, wall, canopy, label, kind in details.get("frontages", []):
        options = [
            (abs(m - pos(marker)) + near, idx)
            for idx, m, d, near in facades
            if d == side and idx not in used and abs(m - pos(marker)) < 16
        ]
        if options:
            idx = min(options)[1]
            used.add(idx)
            street["frontages"][idx] = [
                int(wall[1:], 16),
                int(canopy[1:], 16),
                label,
                kind,
            ]
    if details.get("survey"):
        from street_bake import profile, series, surface

        spans_driven = spans["street_running"]
        hints = series(facades, homes, ids, pos, spans_driven)
        for idx, _, _, _ in facades:
            if ids[idx] in bindings:
                hints[idx] = profile(
                    bindings[ids[idx]]["observations"][0]["appearance"]["look"]
                )
        street["profiles"] = hints
        street["surfaces"] = [
            surface(dest, xz, arc, span, homes) for span in spans_driven
        ]
    from walls import assign, atlas
    from window_styles import assign_windows

    observations = survey / "observations.json"
    frames = read(observations) if observations.exists() else []
    walls = assign(ids, homes, buildings, bindings, frames, pos)
    windows = assign_windows(ids, homes, buildings, bindings, frames, pos, street.get("profiles", {}))
    atlas(dest / "nature")
    crossings.sort()
    save(
        dest / "corridor.json",
        {
            "gauge": cfg["gauge"],
            "platforms": cfg["platforms"],
            "branches": branches,
            "spans": spans,
            "crossings": crossings,
            "homes": homes,
            "walls": walls,
            "windows": windows,
            "streetDetails": street,
            "island": cfg.get("island"),
        },
    )
    if (root / "work/route/semantic/baked").is_file():
        from semantic_ground import bake
        bake()
    print(
        "length",
        arc[-1],
        "stops",
        len(stations),
        "buildings",
        len(homes),
        "matched",
        sum(h[-1] for h in homes),
        "crossings",
        len(crossings),
        "grade",
        np.max(np.abs(np.diff(y) / horizontal)),
    )
    print(spans, branches)


if __name__ == "__main__":
    build()
