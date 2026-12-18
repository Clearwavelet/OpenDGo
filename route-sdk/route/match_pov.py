"""Rank surveyed IDs against PLATEAU wall footprints without moving buildings."""

import json
import math
import re
import struct
from collections import Counter, defaultdict

import cv2
import numpy as np
from index import center, ecef, out, read, root, rot, save
from pov_track import Tracker
from scipy.spatial import cKDTree


def footprints(folder, buildings):
    # The SDK tile writer stores deindexed triangles per material and per-building ranges.
    tiles = defaultdict(list)
    for b in buildings:
        tiles[b["tile"]].append(b)
    for key, items in tiles.items():
        buf = (folder / "tiles" / f"{key}.glb").read_bytes()
        size = struct.unpack_from("<I", buf, 12)[0]
        doc = json.loads(buf[20 : 20 + size])
        groups = {}
        for prim in doc["meshes"][0]["primitives"]:
            acc = doc["accessors"][prim["attributes"]["POSITION"]]
            v = doc["bufferViews"][acc["bufferView"]]
            groups[prim["material"]] = np.frombuffer(
                buf, "<f4", acc["count"] * 3, 28 + size + v["byteOffset"]
            ).reshape(-1, 3, 3)
        for b in items:
            points = np.concatenate(
                [groups[g][i : i + n] for g, i, n in b["ranges"]]
            ).reshape(-1, 3)
            b["hull"] = cv2.convexHull(np.ascontiguousarray(points[:, ::2])).reshape(
                -1, 2
            )


def building_like(b):
    text = b["look"]
    if re.search("站棚|站房|站舍|候车亭|站台雨棚|站台棚|月台", text):
        return "railway"
    if not re.search(
        "宅|公寓|楼|店|屋|房|建筑|仓库|商铺|厂|校舍|民居|神社|寺庙|民宿|别墅|车库|医院|商场|酒店|旅馆|大厦|超市|住宅|商户|民家",
        text,
    ):
        return "no_building_evidence"
    if re.search("海面|挡土墙|护栏|设备箱|花丛|草坡|住宅群", text[:12]):
        return "mixed_scenery"
    return None


def view(origin, forward, ids, buildings, focal):
    # Horizontal z-buffer. Nearby frontages hide more distant walls on the same ray.
    right = np.array([-forward[1], forward[0]])
    axes = np.stack([right, forward], axis=1)
    depths = np.full(160, np.inf)
    visible = []
    for i in ids:
        b = buildings[i]
        if b["size"][1] < 2.5 or len(b["hull"]) < 3:
            continue
        pts = (b["hull"] - origin) @ axes
        x, z = pts.T
        if z.max() < 3 or z.mean() < 2:
            continue
        u = 0.5 + focal * x / np.maximum(z, 1)
        left = max(0, float(u.min()))
        end = min(1, float(u.max()))
        if end - left < 0.025:
            continue
        sl = slice(int(left * 160), math.ceil(end * 160))
        d = max(3, float(np.percentile(z, 25)))
        depths[sl] = np.minimum(depths[sl], d)
        visible.append((i, left, end, d, float(x.mean()), sl))
    for i, left, end, d, x, sl in visible:
        frac = float(np.mean(depths[sl] + 3 >= d))
        if frac < 0.10:
            continue
        h = buildings[i]["size"][1]
        yield i, left, end, min(1, h * focal * 16 / 9 / d), x, frac


def score(b, projection):
    _, left, right, height, x, visible = projection
    if (x < 0) != (b["side"] == "left"):
        return 0
    l, t, r, d = [v / 1000 for v in b["box"]]
    overlap = min(right, r) - max(left, l)
    if overlap <= 0:
        return 0
    iou = overlap / (max(right, r) - min(left, l))
    center_error = abs(left + right - l - r) / 2
    ratio = min(height, d - t) / max(height, d - t)
    return (0.52 * iou + 0.23 * math.exp(-center_error / 0.12) + 0.25 * ratio) * (
        0.6 + 0.4 * visible
    )


def match():
    cfg = read(root / "survey.json")
    dst = out / "survey"
    alignment = read(dst / "alignment.json")
    if (
        alignment["task"] != cfg["task"]
        or read(out / "status.json")["stage"] != "complete"
    ):
        raise ValueError("finish calibration and PLATEAU collection first")
    data = read(dst / "observations.json")
    folder = out / read(out / "current.json")["directory"]
    buildings = read(folder / "inventory.json")
    footprints(folder, buildings)
    xz = np.asarray([b["center"][::2] for b in buildings])
    tree = cKDTree(xz)
    route = np.array(read(out / "short-route.json"))
    m = np.r_[0, np.cumsum(np.linalg.norm(np.diff(route, axis=0), axis=1))]
    sign = np.sign(alignment["anchors"][-1][1] - alignment["anchors"][0][1])

    def at(s):
        return np.array([np.interp(s, m, a) for a in route.T])

    focal = 0.5 / math.tan(math.radians(cfg["horizontalFovDeg"] / 2))
    objects = defaultdict(list)
    for row in data:
        for b in row["buildings"]:
            objects[b["id"]].append((row, b))
    matches = {}
    tracker = Tracker(alignment, cfg)

    def reference(i):
        b = buildings[i]
        coord = xz[i]
        lon, lat, _ = ecef.transform(
            *(np.array(b["center"]) @ rot + center), direction="INVERSE"
        )
        return {
            "plateau": b["id"],
            "xz": coord.tolist(),
            "lon": round(lon, 7),
            "lat": round(lat, 7),
            "height": b["size"][1],
            "usage": b["usage"],
            "tile": b["tile"],
        }

    for key, seq in objects.items():
        obs = seq[0][1]
        record = matches[key] = {
            "status": "unresolved",
            "side": obs["side"],
            "grade": obs["grade"],
            "times": [r["t"] for r, b in seq],
            "candidates": [],
        }
        views = {}
        for row, b in seq:
            sec = row["t"]
            if (
                "copied_from" in row
                or any(a <= sec <= z for a, z in cfg.get("excludeBuildings", []))
                or row["scene"] == "tunnel"
            ):
                continue
            if building_like(b):
                continue
            views.setdefault(round(row["camera_m_est"] / 3), (row, b))
        if not views:
            record.update(
                status="excluded", reason=building_like(obs) or "occlusion_or_indoor"
            )
            continue
        frames = list(views.values())
        obs = frames[0][1]
        if len(frames) == 1:
            extra = list(tracker.extend(*frames[0]))
            record["tracked"] = [{"t": r["t"], "box": b["box"]} for r, b in extra]
            frames.extend(extra)
        ms = [r["camera_m_est"] for r, b in frames]
        if max(ms) - min(ms) > 135:
            record["reason"] = "inconsistent_track"
            continue
        floors = re.search(r"([一二三四五六七八九1-9])层", obs["look"])
        floor_count = None
        if floors:
            num = floors.group(1)
            floor_count = (
                int(num) if num.isdigit() else "一二三四五六七八九".index(num) + 1
            )

        def evaluate(samples, floor_count=floor_count, obs=obs):
            scores = defaultdict(float)
            support = Counter()
            winners = Counter()
            for row, b in samples:
                per_view = {}
                s = row["camera_m_est"]
                origin = at(s)
                axis = at(s + sign * 5) - at(s - sign * 5)
                axis /= np.linalg.norm(axis)
                ids = tree.query_ball_point(origin, 100)
                for candidate in view(origin, axis, ids, buildings, focal):
                    pts = score(b, candidate)
                    obj = buildings[candidate[0]]
                    h = obj["size"][1]
                    if (
                        floor_count
                        and not 2.3 * floor_count <= h <= floor_count * 4.5 + 3
                    ):
                        pts *= 0.42
                    if re.search("公寓|住宅|民居", obs["look"]) and obj.get(
                        "usage"
                    ) in (
                        "運輸倉庫施設",
                        "供給処理施設",
                    ):
                        pts *= 0.35
                    if pts > 0:
                        idx = candidate[0]
                        per_view[idx] = pts
                        scores[idx] += pts / len(samples)
                        support[idx] += int(pts >= 0.45)
                if per_view:
                    winner = max(per_view, key=per_view.get)
                    if per_view[winner] >= 0.45:
                        winners[winner] += 1
            return scores, support, winners

        scores, support, _ = evaluate(frames)
        ranked = sorted(scores, key=scores.get, reverse=True)
        record.update(views=len(frames), baseline_m=round(max(ms) - min(ms), 1))
        for i in ranked[:3]:
            if scores[i] >= 0.28:
                record["candidates"].append(
                    {
                        **reference(i),
                        "score": round(scores[i], 3),
                        "support": support[i],
                    }
                )
        if record["candidates"]:
            best = ranked[0]
            margin = scores[best] - (scores[ranked[1]] if len(ranked) > 1 else 0)
            record.update(status="candidate", margin=round(margin, 3))
            if (
                scores[best] >= (0.64 if record.get("tracked") else 0.56)
                and margin >= 0.1
                and support[best] >= 2
                and record["baseline_m"] >= 5
            ):
                record["status"] = "provisional"
        else:
            record["reason"] = "weak_or_no_projection"

        if record["status"] != "candidate" or not cfg.get("jointTracking"):
            continue
        # Equal spatial weighting. Stationary video and overlapping LK paths
        # must not contribute multiple votes for the same camera position.
        record["joint"] = audit = {"accepted": False}
        samples = list(views.values())
        for row, b in views.values():
            for r, tracked in tracker.extend(row, b, continuous=True):
                if all(
                    abs(r["camera_m_est"] - v["camera_m_est"]) >= 2 for v, _ in samples
                ):
                    samples.append((r, tracked))
        positions = [r["camera_m_est"] for r, _ in samples]
        span = max(positions) - min(positions)
        audit.update(views=len(samples), baseline_m=round(span, 1))
        if len(samples) <= len(views) or len(samples) < 3 or not 5 <= span <= 135:
            continue
        scores, support, winners = evaluate(samples)
        order = sorted(scores, key=scores.get, reverse=True)
        if not order:
            continue
        best = order[0]
        margin = scores[best] - (scores[order[1]] if len(order) > 1 else 0)
        audit.update(
            plateau=buildings[best]["id"],
            score=round(scores[best], 3),
            margin=round(margin, 3),
            wins=winners[best],
            support=support[best],
        )
        # Apply the multi-observation threshold only with four separate
        # viewpoints, strong consensus and the same leader before tracking.
        consistent = (
            len(samples) >= 4
            and best == ranked[0]
            and winners[best] >= math.ceil(0.8 * len(samples))
            and margin >= 0.15
        )
        audit["consistent"] = consistent
        if (
            best not in ranked[:3]
            or scores[best] < (0.56 if consistent else 0.64)
            or margin < 0.10
            or winners[best] < max(2, math.ceil(len(samples) * 0.6))
            or support[best] < math.ceil(len(samples) * 0.75)
        ):
            continue
        audit["accepted"] = True
        record.update(
            status="provisional",
            margin=audit["margin"],
            views=len(samples),
            baseline_m=audit["baseline_m"],
            tracked=[{"t": r["t"], "box": b["box"]} for r, b in samples[len(views) :]],
            candidates=[
                {**reference(i), "score": round(scores[i], 3), "support": support[i]}
                for i in order[:3]
                if scores[i] >= 0.28
            ],
        )
    # A building may recur under different IDs, but cannot be bound twice in one image.
    taken = defaultdict(set)
    links = {}
    for key, r in sorted(
        matches.items(), key=lambda p: ("joint" in p[1], -p[1].get("margin", 0))
    ):
        if r["status"] != "provisional":
            continue
        target = r["candidates"][0]
        uid = target["plateau"]
        if taken[uid].intersection(r["times"]):
            if "joint" in r:
                r["joint"]["accepted"] = False
            r.update(status="candidate", reason="frame_conflict")
            continue
        taken[uid].update(r["times"])
        links.setdefault(uid, {"target": target, "observations": []})[
            "observations"
        ].append(
            {
                "id": key,
                "times": r["times"],
                "appearance": next(
                    b for row, b in objects[key] if not building_like(b)
                ),
            }
        )
    geo = []
    for key, r in matches.items():
        if r["candidates"]:
            target = r["candidates"][0]
            geo.append(
                {
                    "type": "Feature",
                    "geometry": {
                        "type": "Point",
                        "coordinates": [target["lon"], target["lat"]],
                    },
                    "properties": {
                        "id": key,
                        "first_s": r["times"][0],
                        "status": r["status"],
                        "plateau": target["plateau"],
                        "score": target["score"],
                        "height_m": target["height"],
                    },
                }
            )
    save(dst / "placements.geojson", {"type": "FeatureCollection", "features": geo})
    save(dst / "matches.json", matches)
    save(dst / "bindings.json", links)
    report = {
        "task": cfg["task"],
        "frames": len(data),
        "buildings": len(buildings),
        "observations": sum(map(len, objects.values())),
        "ids": len(matches),
        "tracked": sum(bool(r.get("tracked")) for r in matches.values()),
        "tracked_provisional": sum(
            bool(r.get("tracked")) and r["status"] == "provisional"
            for r in matches.values()
        ),
        "joint_attempted": sum("joint" in r for r in matches.values()),
        "joint_accepted": sum(
            r.get("joint", {}).get("accepted", False) for r in matches.values()
        ),
        "distinct_provisional": len(links),
        "status": dict(Counter(r["status"] for r in matches.values())),
    }
    save(dst / "summary.json", report)
    print(report)


if __name__ == "__main__":
    match()
