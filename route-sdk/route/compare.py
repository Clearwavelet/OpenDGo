"""Generate unmirrored inbound pairs at identical frame indices."""

import json, sys, html
from pathlib import Path
from PIL import Image
import cv2, numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from project import root, project, package, settings
from pov_scout import stamp

out = root / "output/route/compare"
route = settings(package / "route.json")
cfg = settings(root / project["review"])
pov = route["pov"]
metres = settings(package / pov["metres"])


def distance(t):
    idx = round((t - pov["start"]) * pov["fps"])
    if not 0 <= idx < len(metres):
        raise ValueError("Frame outside alignment")
    return metres[idx]


def video():
    cap = cv2.VideoCapture(str(root / project["video"]))
    if not cap.isOpened() or abs(cap.get(cv2.CAP_PROP_FPS) - pov["fps"]) > 0.001:
        raise ValueError("Check video FPS")
    return cap


def frame(cap, t):
    i = round(t * pov["fps"])
    cap.set(cv2.CAP_PROP_POS_FRAMES, i)
    ok, img = cap.read()
    if (
        not ok
        or abs(cap.get(cv2.CAP_PROP_POS_FRAMES) - i - 1) > 1
        or abs(img.shape[1] / img.shape[0] - 16 / 9) > 0.01
    ):
        raise ValueError(t)
    return img


def render(tag):
    dest = out / tag
    dest.mkdir(parents=True, exist_ok=True)
    refs = out / "video"
    refs.mkdir(exist_ok=True)
    cap = video()
    pages = []
    pdf = []
    nav = []
    rows = []
    index = []
    checks = set(cfg["checkpoints"])
    if (out / "gaps/survey.json").exists():
        checks.update(
            r["frame"] / pov["fps"]
            for r in settings(out / "gaps/survey.json")["samples"]
        )
    for t in sorted(checks):
        if int(t) == t:
            t = int(t)
        src = refs / f"{t}.jpg"
        if not src.exists():
            cv2.imwrite(
                str(src),
                cv2.resize(frame(cap, t), (640, 360), interpolation=cv2.INTER_AREA),
            )
        sim = dest / src.name
        if not sim.exists():
            continue
        m = distance(t)
        st = min(route["stations"], key=lambda s: abs(s["m"] - m))
        row = np.hstack([cv2.imread(str(p)) for p in (src, sim)])
        head = np.full((30, 1280, 3), 31, np.uint8)
        for x, text in [
            (
                10,
                f"POV    {stamp(t)}.{round(t * pov['fps']) % pov['fps']:02}f   {m:07.1f} m    {st['code']}   {m - st['m']:+.0f} m",
            ),
            (
                650,
                f"OpenDGo     < {route['stations'][0]['code']}       vFOV {cfg['verticalFov']} deg",
            ),
        ]:
            cv2.putText(
                head,
                text,
                (x, 21),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.55,
                (216, 232, 238),
                1,
                cv2.LINE_AA,
            )
        rows.append(np.vstack((head, row)))
        index.append(dict(time=t, m=m, nearest=st["name"]))
    for i in range(0, len(rows), 5):
        name = f"pairs-{1 + i // 5:02}.jpg"
        cv2.imwrite(str(dest / name), np.vstack(rows[i : i + 5]))
        pdf.append(Image.open(dest / name))
        label = html.escape(index[i]["nearest"])
        nav.append(f'<a href="#page{i}">{1 + i // 5:02} · {label}</a>')
        pages.append(
            f'<img id="page{i}" src="{name}" width="1280" style="max-width:100%;display:block">'
        )
    if not pdf:
        raise ValueError("No captures")
    pdf[0].save(
        dest / "pairs.pdf",
        save_all=True,
        append_images=pdf[1:],
        resolution=150,
        quality=95,
    )
    title = html.escape(
        route["stations"][-1]["name"] + " → " + route["stations"][0]["name"]
    )
    (dest / "index.html").write_text(
        f'<meta charset="utf-8"><title>{title} · OpenDGo</title><style>a{{color:#a7deef;display:inline-block;padding:8px}}body{{color:#eee;font:16px system-ui}}img{{margin:12px 0}}</style>'
        + '<body style="background:#111;margin:auto;max-width:1280px">'
        + f'<h2>{title}　·　{len(rows)} 组</h2><p>左侧为上行原片，右侧为相同估算里程的司机视角。里程从起点递增，正负偏移相对最近车站。<a href="pairs.pdf">PDF</a></p>'
        + "".join(nav)
        + "".join(pages)
    )
    (dest / "index.json").write_text(json.dumps(index, ensure_ascii=False, indent=2))
    print(len(rows), "/", len(checks), dest)
    if len(rows) != len(checks):
        raise SystemExit("Incomplete capture")


if __name__ == "__main__":
    render(sys.argv[1] if len(sys.argv) > 1 else "sim")
