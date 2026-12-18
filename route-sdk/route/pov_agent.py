"""File-based POV survey for a vision agent. No model endpoint or credentials."""

import argparse
import fcntl
import hashlib
import itertools
import json
import math
import re
import secrets
import sys
from pathlib import Path

import cv2
import numpy as np

GAPS = {
    "shared": 1,
    "turnout": 1,
    "crossing": 1,
    "portal": 1,
    "curve": 1,
    "station": 2,
    "bridge": 2,
    "coast": 3,
}
SCENES = set(GAPS) | {"urban", "rural", "tunnel", "other"}


def check(condition, msg):
    if not condition:
        raise ValueError(msg)


def write(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(json.dumps(data, ensure_ascii=False, allow_nan=False, indent=2))
    tmp.replace(path)


def jpeg(path, img):
    ok, buf = cv2.imencode(".jpg", img, [cv2.IMWRITE_JPEG_QUALITY, 94])
    check(ok, str(path))
    tmp = path.with_suffix(".tmp")
    tmp.write_bytes(buf.tobytes())
    tmp.replace(path)


def visible_text(obj, field):
    check(isinstance(obj.get(field), str) and obj[field].strip(), field)


def validate(rows, times, known):
    check(isinstance(rows, list) and len(rows) == len(times), "帧数错误")
    for t, row in zip(times, rows):
        check(row["t"] == t and row["scene"] in SCENES, f"{t}s 时间或场景错误")
        check(type(row["tracks"]) is int and row["tracks"] >= 0, "tracks")
        visible_text(row, "details")
        check(isinstance(row["buildings"], list), "buildings")
        seen = set()
        for b in row["buildings"]:
            key = b["id"]
            check(
                re.fullmatch("[A-Za-z0-9_-]{1,64}", key) and key not in seen, "建筑 ID"
            )
            seen.add(key)
            check(b["side"] in ("left", "right") and b["grade"] in ("S", "A", "B"), key)
            pair = b["grade"], b["side"]
            check(known.setdefault(key, pair) == pair, f"{key} 等级或侧别冲突")
            x, y, u, v = b["box"]
            check(
                all(type(i) is int for i in b["box"])
                and 0 <= x < u <= 1000
                and 0 <= y < v <= 1000,
                f"{key} 单帧坐标",
            )
            for field in ("look", "material", "windows", "roof"):
                visible_text(b, field)
            if b["grade"] == "S":
                visible_text(b, "reason")


def thumbnail(path):
    im = cv2.imread(str(path), cv2.IMREAD_GRAYSCALE)
    check(im is not None, f"缺少原帧 {path}")
    return cv2.resize(im, (160, 90), interpolation=cv2.INTER_AREA)


def similar(a, b):
    diff = cv2.absdiff(a, b)
    return diff.mean() < 2 and (diff > 30).mean() < 0.01


def expand(compact, times, rows, frames):
    """Expand compact observations before running the standard validator."""
    check(isinstance(compact, list) and len(compact) == len(times), "帧数错误")
    catalog = {}
    for n in sorted(rows):
        for b in rows[n]["buildings"]:
            catalog[b["id"]] = b
    result = []
    for t, item in zip(times, compact):
        check(isinstance(item, list) and item and item[0] == t, f"应填写 {t}s")
        if len(item) == 2:
            src = item[1]
            prev = (
                result[-1]
                if result
                else rows.get(max((n for n in rows if n < t), default=None))
            )
            check(prev and src == prev["t"] and 0 < t - src <= 5, f"{t}s 仅限上一帧")
            is_static = similar(
                thumbnail(frames / f"{t}.jpg"), thumbnail(frames / f"{src}.jpg")
            )
            check(
                is_static,
                f"{t}s 画面变化，请单独标注",
            )
            result.append({**prev, "t": t, "copied_from": src})
            continue
        n, scene, tracks, details, objects = item
        check(isinstance(objects, list), f"{n}s 建筑列表")
        buildings = []
        for obj in objects:
            check(isinstance(obj, list) and len(obj) in (2, 7, 8), f"{n}s 建筑字段")
            key, box, *attrs = obj
            if not attrs:
                check(key in catalog, f"未知建筑 {key}")
                b = {**catalog[key], "box": box}
            else:
                check(re.fullmatch("[LR][0-9]+", key), f"{n}s 新建筑用 L1/R1 等")
                grade, look, material, windows, roof, *reason = attrs
                b = {
                    "id": f"t{n:05d}_{key[0]}{int(key[1:]):02d}",
                    "side": "left" if key[0] == "L" else "right",
                    "box": box,
                    "grade": grade,
                    "look": look,
                    "material": material,
                    "windows": windows,
                    "roof": roof,
                }
                if reason:
                    b["reason"] = reason[0]
                catalog[b["id"]] = b
            buildings.append(b)
        result.append(
            {
                "t": n,
                "scene": scene,
                "tracks": tracks,
                "details": details,
                "buildings": buildings,
            }
        )
    return result


def schedule(start, end, step, rows):
    base = sorted(set(range(start, end, step)) | {end})
    if any(t not in rows for t in base):
        return "base", base
    dense = set(base)
    for t in base:
        gap = GAPS.get(rows[t]["scene"])
        if gap:
            for delta in range(gap, max(gap, (step + 1) // 2) + 1, gap):
                dense.update(x for x in (t - delta, t + delta) if start <= x <= end)
    for a, b in itertools.pairwise(base):
        if (rows[a]["scene"] == "tunnel") != (rows[b]["scene"] == "tunnel"):
            dense.update(range(a, b))
    return "dense", sorted(dense)


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("route", type=Path)
    parser.add_argument("action", choices=["next", "submit", "status", "export"])
    args = parser.parse_args()
    root = args.route.resolve()
    cfg = json.loads((root / "pov.json").read_text())
    cols = cfg.get("grid", 2)
    check(type(cols) is int and cols in (2, 3, 4), "grid 取 2、3、4")
    width = {2: 640, 3: 512, 4: 448}[cols]
    height = width * 9 // 16
    video = root / cfg["video"]
    check(video.is_file(), f"请先放入视频 {video}")
    cap = cv2.VideoCapture(str(video))
    fps = cap.get(cv2.CAP_PROP_FPS)
    count = int(cap.get(cv2.CAP_PROP_FRAME_COUNT))
    check(cap.isOpened() and fps > 0 and count > 0, "无法解码视频")
    start, end, step = cfg["start"], cfg["end"], cfg["interval"]
    if end is None:
        end = math.floor((count - 1) / fps)
    check(
        all(type(i) is int for i in (start, end, step))
        and 0 <= start < end
        and round(end * fps) < count
        and step >= 2,
        "采样范围错误",
    )
    anchors = cfg.get("anchors", [])
    check(
        all(len(a) == 2 and all(math.isfinite(x) for x in a) for a in anchors)
        and all(a[0] < b[0] for a, b in itertools.pairwise(anchors)),
        "锚点须按秒递增",
    )
    stat = video.stat()
    identity = [
        video.name,
        stat.st_size,
        stat.st_mtime_ns,
        cfg["direction"],
        start,
        end,
        step,
    ]
    key = hashlib.sha256(json.dumps(identity).encode()).hexdigest()[:16]
    out = root / "output/pov-agent" / key
    batches = out / "batches"
    frames = out / "frames"
    for folder in (batches, frames):
        folder.mkdir(parents=True, exist_ok=True)
    lock = (out / "lock").open("a")
    fcntl.flock(lock, fcntl.LOCK_EX)
    rows = {}
    for file in batches.glob("*.json"):
        for row in json.loads(file.read_text()):
            rows[row["t"]] = row
    known = {
        b["id"]: (b["grade"], b["side"]) for r in rows.values() for b in r["buildings"]
    }

    def report():
        stage, plan = schedule(start, end, step, rows)
        times = [t for t in plan if t not in rows][: cols * cols]
        print(
            json.dumps(
                {
                    "directory": str(out),
                    "direction": cfg["direction"],
                    "stage": stage if times else "complete",
                    "done": len(rows),
                    "total": len(plan),
                    "pending": times,
                },
                ensure_ascii=False,
            )
        )
        return times

    times = report()
    pending = out / "pending.json"
    if args.action == "next" and times:
        sheet = out / f"sheet-{times[0]}-{cols}x{cols}.jpg"
        if (
            not pending.exists()
            or json.loads(pending.read_text())["times"] != times
            or json.loads(pending.read_text()).get("sheet", sheet.name) != sheet.name
            or not sheet.exists()
        ):
            code = secrets.token_hex(4).upper()
            grid = np.zeros(
                (40 + math.ceil(len(times) / cols) * (height + 36), cols * width, 3),
                np.uint8,
            )
            previous = None
            cv2.putText(grid, code, (12, 32), 0, 1, (255, 255, 255), 2)
            for i, t in enumerate(times):
                p = frames / f"{t}.jpg"
                if not p.exists():
                    n = round(t * fps)
                    cap.set(cv2.CAP_PROP_POS_FRAMES, n)
                    ok, im = cap.read()
                    check(
                        ok and abs(cap.get(cv2.CAP_PROP_POS_FRAMES) - n - 1) <= 1,
                        f"解码失败 {t}s",
                    )
                    jpeg(p, im)
                im = cv2.imread(str(p))
                h, w = im.shape[:2]
                k = min(width / w, height / h)
                x, y = i % cols * width, 40 + i // cols * (height + 36)
                thumb = thumbnail(p)
                marker = ""
                if (
                    previous is not None
                    and t - times[i - 1] <= 5
                    and similar(previous, thumb)
                ):
                    marker = "   ~"
                previous = thumb
                cv2.putText(
                    grid,
                    f"{i + 1}   {t}s{marker}",
                    (x + 6, y + 25),
                    0,
                    0.75,
                    (0, 255, 255),
                    2,
                )
                small = cv2.resize(
                    im, (round(w * k), round(h * k)), interpolation=cv2.INTER_AREA
                )
                grid[y + 32 : y + 32 + small.shape[0], x : x + small.shape[1]] = small
            jpeg(sheet, grid)
            write(
                pending,
                {
                    "sheet": sheet.name,
                    "times": times,
                    "digest": hashlib.sha256(code.encode()).hexdigest(),
                },
            )
        print(sheet)
        near = sorted(n for n in rows if n < times[0])[-2:]
        for n in near:
            print(n, [(b["id"], b["look"][:20]) for b in rows[n]["buildings"]])
    elif args.action == "submit":
        check(times and pending.exists(), "先运行 next")
        task = json.loads(pending.read_text())
        data = json.load(sys.stdin)
        check(
            task["times"] == times
            and hashlib.sha256(data["code"].encode()).hexdigest() == task["digest"],
            "图片校验失败，请重新查看当前拼图",
        )
        if "compact" in data:
            data["rows"] = expand(data["compact"], times, rows, frames)
        validate(data["rows"], times, known)
        write(batches / f"{times[0]}.json", data["rows"])
        rows.update({r["t"]: r for r in data["rows"]})
        pending.unlink()
        times = report()
    if args.action == "export" or not times:
        groups = {"S": {}, "ordinary": {}}
        observations = []
        for t, row in sorted(rows.items()):
            m = None
            if len(anchors) >= 2 and anchors[0][0] <= t <= anchors[-1][0]:
                m = round(float(np.interp(t, *zip(*anchors))), 1)
            ref = {
                "t": t,
                "frame": round(t * fps),
                "image": f"frames/{t}.jpg",
                "camera_m_est": m,
            }
            observations.append({**row, **ref})
            for b in row["buildings"]:
                dest = groups["S" if b["grade"] == "S" else "ordinary"]
                dest.setdefault(b["id"], []).append({**b, **ref})
        write(out / "observations.json", observations)
        write(out / "ordinary.json", groups["ordinary"])
        write(out / "S-review.json", groups["S"])
        write(
            out / "manifest.json",
            {
                "direction": cfg["direction"],
                "complete": not times,
                "frames": len(rows),
                "ordinary": len(groups["ordinary"]),
                "S": len(groups["S"]),
                "anchors": anchors,
            },
        )
        print((out / "manifest.json").read_text())


if __name__ == "__main__":
    try:
        run()
    except (ValueError, TypeError, KeyError, AttributeError, OSError) as exc:
        sys.exit(f"POV: {exc}")
