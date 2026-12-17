from vision import *
import csv
from collections import defaultdict

# Bound test: a hit is only a lead, never authorisation to replace a building.
boxes = []
for a in csv.DictReader(open(root / cfg["plateau"])):
    if a["candidate"] == "1":
        corners = np.array([[float(a[c + s]) for c in "xyz"] for s in ("min", "max")])
        boxes.append((a["tile"], a["part"], corners))
bounds = np.stack([b[2] for b in boxes])


def match(r):
    fw, rt = axes(r["d"])
    pos = origin(r["d"]) + fw * r["mid"] + rt * r["x"]
    h = bounds[:, 1, 1] - bounds[:, 0, 1]
    dist = np.linalg.norm(
        np.maximum(0, np.maximum(bounds[:, 0] - pos, pos - bounds[:, 1]))[:, [0, 2]],
        axis=1,
    )
    idx = np.flatnonzero((h >= r["top"] * 0.78) & (dist < 4))
    hits = [
        dict(
            tile=boxes[i][0],
            part=boxes[i][1],
            distance=round(dist[i], 2),
            height=round(h[i], 1),
        )
        for i in idx
    ]
    return pos.tolist(), hits


rows = read(site / "predictions.json")
queue = []
for r in rows:
    result = r["result"]
    b, c = detect(r)
    r.update(color=c, proposals=b, windows=[])
    n = result.get("openings", 0)
    if (
        not r["occluded"]
        and result.get("type") == "building"
        and isinstance(n, int)
        and n > 0
        and r["coverage"] > 0.18
    ):
        r["windows"] = [a for a in b if a[3] >= ppm * 0.55 and a[2] / a[3] > 0.45][:n]
    r["position"], hits = match(r)
    if result.get("special") is True or any(
        t in str(result.get("reason"))
        for t in ["大型招牌", "特殊造型的", "竖排招牌", "拱形窗"]
    ):
        queue.append(
            dict(
                key=r["key"],
                status="plateau_review" if hits else "astra_review",
                candidates=hits,
                position=r["position"],
                station=r["d"],
                width=r["width"],
                observedTop=r["top"],
                sourceFrame=r["frame"],
                rect=r["rect"],
                reason=result.get("reason"),
                crop="evidence/" + r["key"] + ".jpg",
                ortho="evidence/" + r["key"] + ".png",
            )
        )
save(site / "catalog.json", rows)
save(site / "landmarks.json", queue)
print("windows", [(r["key"], len(r["windows"])) for r in rows if r["windows"]])
print("special", [(r["key"], r["status"]) for r in queue])
