"""Anchor video motion to map chainage. Output is separate from model annotations."""

import csv
import hashlib
import json
import re

import numpy as np
from index import cache, out, read, root, save
from scipy.ndimage import gaussian_filter1d, median_filter


def timing(cfg, stations, video, motion):
    by_name = {
        s["name"]: {**s, "code": f"{cfg['stationPrefix']}{i:02}"}
        for i, s in enumerate(stations, 1)
    }
    stops = []
    for name, arr, dep, *fixed in cfg["stops"]:
        stop = {"name": name, "code": None, "m": fixed[0]} if fixed else by_name[name]
        stops.append(
            {
                **stop,
                "arrival": arr,
                "departure": dep,
                "dwell": dep - arr if dep is not None and arr is not None else None,
            }
        )
    if (
        cfg["direction"] != video["direction"]
        or cfg["direction"] != stops[0]["name"] + "→" + stops[-1]["name"]
    ):
        raise ValueError("direction mismatch")
    sign = np.sign(stops[-1]["m"] - stops[0]["m"])
    if [s["name"] for s in stops if s["code"]] != list(by_name)[:: int(sign)]:
        raise ValueError("station order mismatch")
    t, flow, diff = np.asarray(motion["samples"], float).T
    # Blend clipped expansion with a ramp near the stops. This is relative speed only.
    good = np.isfinite(flow) & (diff < 95)
    smooth = gaussian_filter1d(
        median_filter(np.interp(t, t[good], flow[good]), size=13), 6
    )
    anchors = []
    for i, s in enumerate(stops):
        a, b = s["arrival"], s["departure"]
        if a is None:
            a = video["start"]
        if b is None:
            b = video["end"]
        if a > b:
            raise ValueError(s)
        if i:
            prev = stops[i - 1]
            first = prev["departure"]
            if first >= a or sign * (s["m"] - prev["m"]) <= 0:
                raise ValueError("anchor order")
            x = np.arange(first, a, 0.5)
            mid = (x + np.r_[x[1:], a]) / 2
            v = np.interp(mid, t, smooth)
            ramp = np.minimum(1, np.minimum(mid - first, a - mid) / 12)
            scale = max(np.percentile(v, 70), 0.001)
            weight = (0.27 * ramp + 0.73 * np.clip(v / scale, 0.08, 1.65)) * np.minimum(
                1, 2 * ramp
            )
            area = np.cumsum(weight * np.diff(np.r_[x, a]))
            m = prev["m"] + (s["m"] - prev["m"]) * area / area[-1]
            anchors.extend(
                [
                    [float(sec), round(float(meter), 2)]
                    for sec, meter in zip(x[1:], m[:-1])
                ]
            )
        anchors.append([a, s["m"]])
        if b > a:
            anchors.append([b, s["m"]])
    # Known portal spacing corrects optical-flow underestimation in dark passages.
    for feature in cfg["structures"]:
        if "lengthM" not in feature:
            continue
        t0, t1 = feature["from"], feature["to"]
        left = max(
            s["departure"]
            for s in stops
            if s["departure"] is not None and s["departure"] <= t0
        )
        right = min(
            s["arrival"]
            for s in stops
            if s["arrival"] is not None and s["arrival"] >= t1
        )
        seconds, meters = np.asarray(anchors).T
        x0, x1, x2, x3 = np.interp([left, t0, t1, right], seconds, meters)
        mid = (x1 + x2) / 2
        span = sign * feature["lengthM"]
        if not 0 < abs(span) < abs(x3 - x0):
            raise ValueError("invalid feature length")
        for point in anchors:
            t, m = point
            if left < t < right:
                if t0 <= t <= t1:
                    point[1] = round(
                        float(mid + span * ((t - t0) / (t1 - t0) - 0.5)), 2
                    )
                elif t < t0:
                    point[1] = round(
                        float(x0 + (m - x0) * (mid - span / 2 - x0) / (x1 - x0)), 2
                    )
                else:
                    point[1] = round(
                        float(x3 + (m - x3) * (mid + span / 2 - x3) / (x2 - x3)), 2
                    )
    return stops, anchors


def calibrate():
    cfg = read(root / "survey.json")
    video = read(root / "pov.json")
    src = root / "output/pov-agent" / cfg["task"]
    manifest = read(src / "manifest.json")
    motion = read(cache / "motion.json")
    if (
        not manifest["complete"]
        or manifest["direction"] != cfg["direction"]
        or motion["task"] != cfg["task"]
        or motion["size"] != (root / video["video"]).stat().st_size
    ):
        raise ValueError("wrong POV source or incomplete survey")
    path = root / video["video"]
    if video["end"] is None:
        video["end"] = max(row["t"] for row in read(src / "observations.json"))
    identity = [
        path.name,
        path.stat().st_size,
        path.stat().st_mtime_ns,
        video["direction"],
        video["start"],
        video["end"],
        video["interval"],
    ]
    if hashlib.sha256(json.dumps(identity).encode()).hexdigest()[:16] != cfg["task"]:
        raise ValueError("video or sample configuration changed since survey")
    stops, anchors = timing(cfg, read(out / "stations.json"), video, motion)
    tx, mx = np.asarray(anchors).T
    if np.any(np.diff(tx) <= 0) or np.any(np.diff(mx) * np.sign(mx[-1] - mx[0]) < 0):
        raise ValueError("invalid anchor sequence")
    ground = np.array(read(out / "ground-center.json"))
    for s in stops:
        s["ground_m"] = round(float(np.interp(s["m"], *ground.T)), 2)

    def meter(t):
        return round(float(np.interp(t, tx, mx)), 2)

    structures = [
        {**s, "from_m": meter(s["from"]), "to_m": meter(s["to"])}
        for s in cfg["structures"]
    ]
    data = read(src / "observations.json")
    if len(data) != manifest["frames"] or len({r["t"] for r in data}) != len(data):
        raise ValueError("missing frames")
    for r in data:
        t = r["t"]
        m = meter(t)
        near = min(stops, key=lambda s: abs(m - s["m"]))
        r["camera_m_est"] = m
        r["at_stop"] = (
            near["name"]
            if (near["arrival"] is None or t >= near["arrival"])
            and (near["departure"] is None or t <= near["departure"])
            else None
        )
        r["ground_m"] = round(float(np.interp(m, *ground.T)), 2)
        r["station_code"] = near["code"] if abs(m - near["m"]) < 100 else None
        for s in stops:
            if s["code"]:
                r["details"] = re.sub(
                    r"[①-⑳](?=" + re.escape(s["name"]) + ")",
                    s["code"] + " ",
                    r["details"],
                )
        for s in structures:
            if s["from"] <= t <= s["to"]:
                r["structure"] = s["type"]
                if s["type"] == "elevated_indoor_terminal":
                    r["station_code"] = next(
                        stop["code"] for stop in stops if stop["name"] == s["name"]
                    )
                    r.update(
                        scene="station",
                        details=s["name"] + " " + "、".join(s["features"]),
                        tracks=1,
                    )
    dest = out / "survey"
    dest.mkdir(exist_ok=True)
    save(
        dest / "alignment.json",
        {
            "task": cfg["task"],
            "direction": cfg["direction"],
            "stops": stops,
            "structures": structures,
            "anchors": anchors,
        },
    )
    save(dest / "observations.json", data)
    with (dest / "stops.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f)
        writer.writerow(
            [
                "站号",
                "位置",
                "N02 里程 m",
                "视频到停",
                "视频启动",
                "停车秒",
                "地面高程 m",
            ]
        )

        def clock(t):
            return "" if t is None else f"{int(t // 60):02}:{t % 60:04.1f}"

        for s in stops:
            writer.writerow(
                [
                    s["code"],
                    s["name"],
                    s["m"],
                    clock(s["arrival"]),
                    clock(s["departure"]),
                    s["dwell"],
                    s["ground_m"],
                ]
            )
    print(len(data), "frames", len(anchors), "anchors", structures)


if __name__ == "__main__":
    calibrate()
