"""Inventory first. Only triangulate confirmed visible patches, never infer hidden buildings."""

import argparse, json
from collections import Counter
from pathlib import Path
import cv2, numpy as np
from compare import (
    root,
    project,
    settings,
    route,
    cfg,
    out,
    metres,
    pov,
    video,
    frame,
    distance,
)


def inventory():
    paths = [root / "output/buildings/catalog.json"]
    current = root / "output/route/current.json"
    if current.exists():
        paths.append(current.parent / settings(current)["directory"] / "catalog.json")
    return [r for p in paths if p.exists() for r in settings(p)]


def plan(rows):
    # Coverage is measured at corridor scale, not by available texture count.
    step = cfg.get("binM", 100)
    covered = Counter(
        int(r["station"] // step)
        for r in rows
        if abs(r["distance"]) <= cfg.get("radiusM", 180)
    )
    intervals = route.get("lighting", {}).get("tunnels", [])

    def source(m):
        if any(a <= m <= b for a, b in intervals):
            return "tunnel"
        return "plateau" if covered[int(m // step)] else "pov"

    stops = [r["m"] for r in route["stations"]]
    samples = []
    last = None
    for i, m in enumerate(metres):
        kind = source(m)
        j = int(np.clip(np.searchsorted(stops, m), 1, len(stops) - 1))
        seconds = 5 if stops[j] - stops[j - 1] <= cfg.get("shortM", 1000) else 10
        if kind != "pov":
            last = None
        elif last is None or j != last[0] or i - last[1] >= seconds * pov["fps"]:
            samples.append(
                dict(frame=i + round(pov["start"] * pov["fps"]), m=m, seconds=seconds)
            )
            last = j, i
    bins = [
        dict(m=m, source=source(min(m + step / 2, stops[-1])), count=covered[m // step])
        for m in range(0, int(stops[-1]) + 1, step)
    ]
    return bins, samples, source


def triangulate(cap, pose, line, mark):
    t = mark["t"]
    u = t - mark.get("dt", 0.4)
    if u < pov["start"]:
        u = t + 0.4

    def gray(t):
        return cv2.cvtColor(
            cv2.resize(frame(cap, t), (960, 540), interpolation=cv2.INTER_AREA),
            cv2.COLOR_BGR2GRAY,
        )

    a, b = gray(t), gray(u)
    x, y, w, h = mark["box"]
    if not (0 <= x < x + w <= 1 and 0 <= y < y + h <= 1):
        raise ValueError("Normalized x,y,w,h expected")
    mask = np.zeros_like(a)
    mask[
        round(540 * y) : round(540 * (y + h)), round(960 * x) : round(960 * (x + w))
    ] = 255
    p = cv2.goodFeaturesToTrack(a, 240, 0.012, 5, mask=mask)
    if p is None:
        return dict(reason="no features")
    q, f, _ = cv2.calcOpticalFlowPyrLK(a, b, p, None)
    back, g, _ = cv2.calcOpticalFlowPyrLK(b, a, q, None)
    keep = (
        ((f * g).ravel() > 0)
        & (np.linalg.norm((back - p)[:, 0], axis=1) < 0.85)
        & (q[:, 0, 0] > 0)
        & (q[:, 0, 0] < 960)
        & (q[:, 0, 1] > 0)
        & (q[:, 0, 1] < 540)
    )
    focal = 270 / np.tan(np.radians(cfg["verticalFov"]) / 2)

    def rays(time, pts):
        m = distance(time) + pov["cameraShift"]

        def at(n):
            return np.array([np.interp(n, np.arange(len(c)), c) for c in pose.T])

        fwd = at(m - 3) - at(m + 3)
        fwd /= np.linalg.norm(fwd)
        right = np.cross(fwd, [0, 1, 0])
        right /= np.linalg.norm(right)
        up = np.cross(right, fwd)
        angle = cfg["pitch"]
        forward = fwd * np.cos(angle) + up * np.sin(angle)
        vertical = up * np.cos(angle) - fwd * np.sin(angle)
        dirs = (
            forward
            + (pts[keep, 0, :1] - 480) / focal * right
            + (270 - pts[keep, 0, 1:]) / focal * vertical
        )
        return at(m)[[0, 2]], dirs[:, [0, 2]]

    A, r = rays(t, p)
    B, s = rays(u, q)
    if np.linalg.norm(B - A) < 1.5:
        return dict(reason="short baseline")

    def cross(a, b):
        return a[..., 0] * b[..., 1] - a[..., 1] * b[..., 0]

    det = cross(r, s)
    with np.errstate(divide="ignore", invalid="ignore"):
        d = cross(B - A, s) / det
        e = cross(B - A, r) / det
    keep = (np.abs(det) > 0.012) & (d > 2) & (d < 160) & (e > 0)
    points = A + d[keep, None] * r[keep]
    if len(points) < 8:
        return dict(reason="weak parallax", tracks=len(points))
    center = np.median(points, axis=0)
    spread = np.linalg.norm(points - center, axis=1)
    good = points[spread < min(10, max(2, np.median(spread) * 2))]
    if len(good) < max(8, len(points) * 0.55):
        return dict(reason="inconsistent features", tracks=len(good))
    center = np.median(good, axis=0)
    j = int(np.argmin(np.linalg.norm(line - center, axis=1)))
    tangent = line[min(len(line) - 1, j + 2)] - line[max(0, j - 2)]
    offset = cross(tangent, center - line[j]) / np.linalg.norm(tangent)
    return dict(
        m=j,
        faceX=round(float(offset), 2),
        tracks=len(good),
        scatter=round(float(np.median(spread)), 2),
    )


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("--boxes", type=Path)
    parser.add_argument("--apply", action="store_true")
    parser.add_argument("--dir", type=Path, default=out / "gaps")
    args = parser.parse_args()
    dest = args.dir
    dest.mkdir(parents=True, exist_ok=True)
    bins, samples, source = plan(inventory())
    cap = video()
    for sample in samples:
        path = dest / f"{sample['frame']}.jpg"
        if not path.exists() and not cv2.imwrite(
            str(path), frame(cap, sample["frame"] / pov["fps"])
        ):
            raise IOError(path)
    result = []
    if args.boxes:
        work = root / "work/buildings"
        line = np.array(settings(work / "route.json"))[:, [0, 2]]
        pose = np.array(settings(work / "review.json"))
        bounds = settings(work / "envelope.json")
        path = root / project["observations"]
        obs = settings(path)
        for mark in settings(args.boxes):
            r = triangulate(cap, pose, line, mark)
            result.append(dict(mark=mark, estimate=r))
            if "m" not in r:
                continue
            m = r["m"]
            r["source"] = source(m)
            if not (args.apply and mark.get("approved") and r["source"] == "pov"):
                continue
            site = mark["site"].copy()
            if any(site[k] <= 0 for k in ("width", "height", "depth", "floors")):
                raise ValueError("Invalid site dimensions")
            if not all(
                k in site
                for k in (
                    "frame",
                    "form",
                    "priority",
                    "wall",
                    "accent",
                    "base",
                    "text",
                    "appearance",
                    "section",
                    "side",
                )
            ):
                raise ValueError("Incomplete site")
            x = r["faceX"] + np.sign(r["faceX"]) * site["depth"] / 2
            extent = site["width"] / 2 + 2
            if (
                m < extent
                or m + extent >= len(bounds)
                or r["scatter"] > 5
                or abs(x) > 180
            ):
                raise ValueError(mark)
            for k in range(int(m - extent), int(m + extent) + 1):
                if (
                    source(k) != "pov"
                    or bounds[k][0] - 2 <= r["faceX"] <= bounds[k][1] + 2
                ):
                    raise ValueError("Coverage or clearance conflict")
            sites = obs["landmarks"]
            if any(
                a["frame"] == site["frame"]
                or (
                    abs(a["m"] - m) < (a["width"] + site["width"]) / 2
                    and abs(a["x"] - x) < (a["depth"] + site["depth"]) / 2
                )
                for a in sites
            ):
                raise ValueError("Duplicate or overlap")
            site.update(m=m, x=float(x), placement="pov-flow", sourceTime=mark["t"])
            sites.append(site)
        if args.apply:
            tmp = path.with_suffix(".json.tmp")
            tmp.write_text(json.dumps(obs, ensure_ascii=False, indent=2) + "\n")
            tmp.replace(path)
    report = dict(bins=bins, samples=samples, observations=result)
    (dest / "survey.json").write_text(json.dumps(report, ensure_ascii=False, indent=2))
    print(Counter(r["source"] for r in bins), len(samples), "samples", result)


if __name__ == "__main__":
    run()
