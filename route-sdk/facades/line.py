"""Full-route offline visual inventory. Time is in source video seconds."""

import argparse, base64, fcntl, hashlib, html, json, os, tempfile, subprocess, time, urllib.request
from pathlib import Path
import cv2, numpy as np

base = Path(__file__).resolve().parent
import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from project import root,project,sdk,models,package
os.environ["JOB"] = str(base / "sam.json")
from sam_model import Segmenter, cfg

cv2.setNumThreads(3)
model = cfg["model"]
url = "http://127.0.0.1:11434/v1"


class LocalOnly(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


client = urllib.request.build_opener(urllib.request.ProxyHandler({}), LocalOnly())
prompt = """Analyze this train cab frame. Locate up to THREE most prominent nearby distinct buildings, station structures or bridges. Prefer one on each side if visible. Tight bounding boxes, one object each. Exclude sky, tracks, vehicles, vegetation, poles and distant skyline. Never invent names. Return ONLY JSON {"objects":[{"box":[x1,y1,x2,y2],"kind":"building","material":"tile","layout":"short visible window layout and distinctive shapes in Chinese","rare":false}]}. Coordinates normalized 0 to 1000, top left origin. kind must be building, station, bridge or tower. rare=true ONLY for an unmistakable unique iconic landmark with extraordinary silhouette or complex custom architecture. Ordinary apartment blocks, platform roofs, standard bridges, signs and colored stairs are false. Empty scene or tunnel interior: {"objects":[]}."""


def write(path, data):
    tmp = path.with_suffix(".tmp")
    tmp.write_text(
        data
        if isinstance(data, str)
        else json.dumps(data, ensure_ascii=False, indent=1, allow_nan=False)
    )
    tmp.replace(path)


def read(p):
    return json.loads(p.read_text())


def ask(path):
    jpg = base64.b64encode(path.read_bytes()).decode()
    msg = [
        dict(type="image_url", image_url=dict(url="data:image/jpeg;base64," + jpg)),
        dict(type="text", text=prompt),
    ]
    body = dict(
        model=model,
        temperature=0,
        max_tokens=420,
        chat_template_kwargs=dict(enable_thinking=False),
        messages=[dict(role="user", content=msg)],
    )
    req = urllib.request.Request(
        url + "/chat/completions",
        json.dumps(body).encode(),
        {"Content-Type": "application/json"},
    )
    with client.open(req, timeout=120) as r:
        ans = json.load(r)
    s = ans["choices"][0]["message"]["content"]
    s = s.split("</think>")[-1]
    start = min(i for i, c in enumerate(s) if c in "[{")
    obj = json.JSONDecoder().raw_decode(s[start:])[0]
    if isinstance(obj, list):
        obj = dict(objects=obj)
    if "box" in obj:
        obj = dict(objects=[obj])
    if not isinstance(obj["objects"], list):
        raise ValueError("bad objects")
    for x in obj["objects"]:
        b = np.asarray(x["box"], float)
        if (
            b.shape != (4,)
            or not np.isfinite(b).all()
            or min(b) < 0
            or max(b) > 1000
            or min(b[2:] - b[:2]) <= 0
        ):
            raise ValueError("bad box")
        x["box"] = b.tolist()
    return obj


def track(g, h, mask):
    p = cv2.goodFeaturesToTrack(g, 150, 0.01, 6, mask=mask)
    if p is None or len(p) < 10:
        return
    q, a, _ = cv2.calcOpticalFlowPyrLK(g, h, p, None)
    r, b, _ = cv2.calcOpticalFlowPyrLK(h, g, q, None)
    ok = (a * b).ravel().astype(bool) & (np.linalg.norm(p - r, axis=2).ravel() < 1.5)
    if ok.sum() < 9:
        return
    M, k = cv2.findHomography(p[ok], q[ok], cv2.RANSAC, 2.5)
    if M is None or k.sum() < 8 or k.mean() < 0.55:
        return
    hull = cv2.convexHull(p[ok][k.ravel() > 0])
    if cv2.contourArea(hull) < 0.08 * cv2.countNonZero(mask):
        return
    return dict(H=M.round(6).tolist(), inliers=int(k.sum()))


def analyze(t, paths, folder, sam, raw):
    im = cv2.imread(str(paths[t * 2]))
    g = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    near = {
        i: cv2.imread(str(paths[i]), 0) for i in (2 * t - 1, 2 * t + 1) if i in paths
    }
    sam.image(im)
    rows = []
    for j, item in enumerate(raw["objects"][:3]):
        key = f"{t:05}-{j}"
        x, y, u, v = box = (
            np.rint(np.array(item["box"], float) * [0.96, 0.54, 0.96, 0.54])
            .astype(int)
            .tolist()
        )
        if min(u - x, v - y) < 20:
            continue
        scores, logits = sam.predict(box, [(x + u) / 2, (y + v) / 2])
        idx = int(np.argmax(scores))
        mask = (cv2.resize(logits[idx].astype("f"), (960, 540)) > 0).astype(
            "uint8"
        ) * 255
        count = cv2.countNonZero(mask)
        inside = cv2.countNonZero(mask[y:v, x:u])
        quality = inside / max(1, count)
        valid = (
            quality > 0.65 and inside > 0.17 * (u - x) * (v - y) and scores[idx] > 0.52
        )
        row = dict(
            id=key,
            sec=t,
            frame=f"frames/{t * 2:06}.jpg",
            box_px=box,
            kind=item.get("kind"),
            material=item.get("material"),
            layout=item.get("layout"),
            rare=item.get("rare") is True,
            sam_score=round(float(scores[idx]), 3),
            valid=bool(valid),
        )
        if valid:
            row["mask"] = f"masks/{key}.png"
            if not cv2.imwrite(str(folder / row["mask"]), mask):
                raise IOError("mask write failed")
            row["views"] = [
                dict(sec=i / 2, frame=f"frames/{i:06}.jpg", **m)
                for i, h in near.items()
                if (m := track(g, h, mask))
            ]
            row["median_srgb"] = (
                np.median(im[mask > 0], axis=0)[::-1].astype(int).tolist()
            )
            # Candidates only. No grid completion or replacement windows.
            edges = cv2.Canny(g, 55, 145)
            contours, _ = cv2.findContours(
                edges, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE
            )
            windows = []
            for c in contours:
                a, b, w, h = cv2.boundingRect(c)
                if (
                    6 <= min(w, h)
                    and max(w, h) < min(160, 0.55 * max(u - x, v - y))
                    and 0.3 < w / h < 3
                    and cv2.contourArea(c) > 0.56 * w * h
                    and mask[b : b + h, a : a + w].mean() > 195
                ):
                    windows.append([a, b, w, h])
            row["rect_candidates_xywh"] = windows
        rows.append(row)
    return rows


def extract(movie, out, start, end):
    paths = {i: out / "frames" / f"{i:06}.jpg" for i in range(start * 2, end * 2)}
    if not all(p.exists() for p in paths.values()):
        with tempfile.TemporaryDirectory(dir=out) as tmp:
            subprocess.run(
                [
                    "ffmpeg",
                    "-nostdin",
                    "-loglevel",
                    "error",
                    "-xerror",
                    "-ss",
                    str(start),
                    "-i",
                    str(movie),
                    "-t",
                    str(end - start),
                    "-vf",
                    r"select=not(mod(n\,15)),scale=960:540",
                    "-fps_mode",
                    "vfr",
                    "-q:v",
                    "2",
                    "-start_number",
                    str(start * 2),
                    tmp + "/%06d.jpg",
                ],
                check=True,
            )
            for p in paths.values():
                (Path(tmp) / p.name).replace(p)
    return paths


def report(out, done, total, fail, eta):
    rows = [r for t in sorted(done) for r in done[t]]
    candidates = [
        r
        for r in rows
        if r["rare"] and r["valid"] and r["views"] and r["sam_score"] >= 0.72
    ]
    candidates.sort(key=lambda r: (len(r["views"]), r["sam_score"]), reverse=True)
    queue = []
    for r in candidates:
        if not any(
            abs(r["sec"] - x["sec"]) <= 6 and r["kind"] == x["kind"] for x in queue
        ):
            queue.append(r)
        if len(queue) >= 20:
            break
    status = dict(
        done=len(done),
        total=total,
        objects=len(rows),
        valid=sum(r["valid"] for r in rows),
        S_review=len(queue),
        errors=len(fail),
        remaining_hours=eta,
    )
    print(status, flush=True)
    write(out / "status.json", status)
    write(out / "errors.json", fail)
    write(out / "S-review.json", queue)
    write(
        out / "inventory.jsonl",
        "".join(json.dumps(r, ensure_ascii=False) + "\n" for r in rows),
    )
    page = (
        "<meta charset=utf-8><title>Odakyu · S</title><style>body{background:#141921;color:#eee;max-width:960px;margin:auto;font:16px system-ui}img{max-width:100%}a{color:skyblue}</style><h1>S 级候选 · 仅本地复核</h1>"
        + html.escape(str(status))
    )
    for r in queue:
        page += f"""<h2>{r["id"]} · {time.strftime("%H:%M:%S", time.gmtime(r["sec"]))}</h2><p>{html.escape(str(r["layout"]))} · <a href="{r["mask"]}">查看分割</a></p><img loading="lazy" src="{r["frame"]}">"""
    write(out / "review.html", page)


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--start", type=int, default=0)
    p.add_argument("--end", type=int)
    p.add_argument("--coarse", action="store_true")
    p.add_argument("--out", type=Path, default=root / "output/line")
    a = p.parse_args()
    movie = root / project["video"]
    cap = cv2.VideoCapture(str(movie))
    if abs(cap.get(cv2.CAP_PROP_FPS) - 30) > 0.001:
        raise RuntimeError("Expected 30 fps video")
    duration = int(cap.get(cv2.CAP_PROP_FRAME_COUNT) / 30)
    cap.release()
    end = min(a.end or duration, duration)
    if not 0 <= a.start < end:
        p.error("invalid time range")
    out = a.out.resolve()
    for name in ["frames", "masks", "raw", "records"]:
        (out / name).mkdir(parents=True, exist_ok=True)
    lock = (out / "worker.lock").open("a")
    try:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
    except BlockingIOError:
        raise SystemExit("already running")
    lock.seek(0)
    lock.truncate()
    lock.write(str(os.getpid()))
    lock.flush()
    meta = dict(
        size=movie.stat().st_size,
        mtime=movie.stat().st_mtime_ns,
        model=model,
        prompt=hashlib.sha256(prompt.encode()).hexdigest(),
        version=1,
    )
    if (out / "source.json").exists() and read(out / "source.json") != meta:
        raise SystemExit("source changed, choose new --out")
    write(out / "source.json", meta)
    times = list(range(a.start, end, 4))
    if not a.coarse:
        times += list(range(a.start + 2, end, 4))
    done = {
        t: read(path) for t in times if (path := out / "records" / f"{t}.json").exists()
    }
    fail = {}
    elapsed = []

    def save():
        eta = (
            round((len(times) - len(done)) * float(np.mean(elapsed[-50:])) / 3600, 2)
            if elapsed
            else None
        )
        report(out, done, len(times), fail, eta)

    save()
    if len(done) == len(times):
        return
    with client.open(url + "/models", timeout=10) as resp:
        if model not in [x["id"] for x in json.load(resp)["data"]]:
            raise RuntimeError("Start local Qwen in oMLX")
    sam = Segmenter()
    chunk = None
    consecutive = 0
    try:
        for t in times:
            if t in done:
                continue
            start = time.monotonic()
            if chunk != t // 60:
                chunk = t // 60
                paths = extract(
                    movie, out, max(a.start, chunk * 60 - 1), min(end, chunk * 60 + 61)
                )
            path = out / "raw" / f"{t}.json"
            if not path.exists():
                for attempt in range(2):
                    try:
                        write(path, ask(paths[t * 2]))
                        break
                    except (ValueError, KeyError, TypeError, IndexError, OSError) as e:
                        print("Qwen", t, repr(e), flush=True)
                        if attempt:
                            fail[t] = str(e)
                        else:
                            time.sleep(2)
            if not path.exists():
                consecutive += 1
                if consecutive >= 5:
                    raise RuntimeError(
                        "Five consecutive failures. Check oMLX and resume."
                    )
                continue
            consecutive = 0
            rows = analyze(t, paths, out, sam, read(path))
            write(out / "records" / f"{t}.json", rows)
            done[t] = rows
            elapsed.append(time.monotonic() - start)
            print(
                f"t={t}s objects={len(rows)} elapsed={elapsed[-1]:.2f}s [{len(done)}/{len(times)}]",
                flush=True,
            )
            if len(elapsed) <= 2 or len(done) % 10 == 0:
                save()
    finally:
        save()
    if fail:
        raise SystemExit("Incomplete: rerun to retry errors.json")


if __name__ == "__main__":
    main()
