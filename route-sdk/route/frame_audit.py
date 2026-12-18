"""Compare timestamp-aligned frames. Differences are diagnostics, not a realism score."""

import csv
import sys

import cv2
import numpy as np
from index import out, project, read, root


def metrics(image):
    h, s, v = cv2.split(cv2.cvtColor(image, cv2.COLOR_BGR2HSV))
    green = (h >= 30) & (h <= 90) & (s > 42) & (v >= 35)
    edges = cv2.Canny(cv2.cvtColor(image, cv2.COLOR_BGR2GRAY), 50, 125) > 0
    # Crop cab edges, sky, dashboard and station lower-thirds.
    sides = [np.s_[22:87, 20:85], np.s_[22:87, 139:204]]
    return np.array(
        [np.mean(channel[side]) for channel in [green, edges] for side in sides]
        + list(np.median(image[88:105, 94:130, :], axis=(0, 1))[::-1] / 255)
    )


def audit(tag):
    folder = out / "compare" / tag / "audit"
    frames = read(folder / "frames.json")
    video = cv2.VideoCapture(str(root / project["video"]))
    offset = read(root / "package/route.json")["pov"]["offset"]
    video.set(cv2.CAP_PROP_POS_MSEC, (frames[0]["t"] + offset - 0.12) * 1000)

    def decode():
        ok, img = video.read()
        if not ok:
            raise EOFError
        return video.get(cv2.CAP_PROP_POS_MSEC) / 1000, cv2.resize(
            img, (224, 126), interpolation=cv2.INTER_AREA
        )

    rows = []
    t, real = decode()
    for i, f in enumerate(frames):
        expected = f["t"] + offset
        while t < expected - 0.016:
            t, real = decode()
        if abs(t - expected) > 0.016:
            raise ValueError((i, t, expected))
        sim = cv2.imread(str(folder / f"{i}.jpg"))
        if sim is None or sim.std() < 2:
            raise ValueError(f"Empty render at {i}")
        delta = metrics(sim) - metrics(real)
        rows.append([f["t"], f["m"], (t - expected) * 1000, *delta])
    video.release()
    with (folder / "differences.csv").open("w", newline="") as file:
        writer = csv.writer(file)
        writer.writerow(
            [
                "video_s",
                "distance_m",
                "pts_error_ms",
                "green_left",
                "green_right",
                "edge_left",
                "edge_right",
                "road_R",
                "road_G",
                "road_B",
            ]
        )
        writer.writerows(np.round(rows, 5))
    a = np.asarray(rows)
    print(len(a), "frames, max time offset ms", abs(a[:, 2]).max())
    for col, name in [(3, "green"), (5, "edges"), (7, "road")]:
        d = np.abs(a[:, col : col + (3 if col == 7 else 2)]).mean(axis=1)
        print(
            name,
            "highest mean absolute difference by second",
            sorted(
                (
                    (round(float(np.mean(d[a[:, 0].astype(int) == t])), 3), int(t))
                    for t in np.unique(a[:, 0].astype(int))
                ),
                reverse=True,
            )[:5],
        )


if __name__ == "__main__":
    audit(sys.argv[1])
