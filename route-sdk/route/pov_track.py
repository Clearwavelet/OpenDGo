"""Track a single-frame observation over short baselines in the original video."""

import subprocess

import cv2
import numpy as np
from index import cache, read, root


class Tracker:
    def __init__(self, alignment, config):
        cv2.setNumThreads(1)
        self.t, self.m = np.asarray(alignment["anchors"]).T
        self.task = alignment["task"]
        video = read(root / "pov.json")
        self.blocked = config.get("excludeBuildings", []) + [
            [s["from"], s["to"]] for s in config["structures"] if s["type"] == "tunnel"
        ]
        self.fps = int(config.get("trackingFps", 2))
        if not 2 <= self.fps <= 12:
            raise ValueError("trackingFps outside 2–12")
        suffix = "" if self.fps == 2 else str(self.fps)
        dst = cache / (alignment["task"] + suffix + "-gray.raw")
        if not dst.exists():
            tmp = dst.with_suffix(".tmp")
            subprocess.run(
                [
                    "ffmpeg",
                    "-v",
                    "error",
                    "-i",
                    str(root / video["video"]),
                    "-vf",
                    f"fps={self.fps},scale=320:180:flags=area,format=gray",
                    "-f",
                    "rawvideo",
                    "-y",
                    str(tmp),
                ],
                check=True,
            )
            tmp.replace(dst)
        self.frames = np.memmap(dst, dtype="uint8", mode="r").reshape(-1, 180, 320)
        if len(self.frames) / self.fps < self.t[-1]:
            raise ValueError("truncated video")

    def extend(self, row, b, *, continuous=False):
        t = row["t"]
        im = cv2.imread(
            str(root / "output/pov-agent" / self.task / row["image"]),
            cv2.IMREAD_REDUCED_GRAYSCALE_2,
        )
        first = cv2.resize(im, (320, 180), interpolation=cv2.INTER_AREA)
        rect = np.array(b["box"]).reshape(2, 2) * [0.32, 0.18]
        (x, y), (u, v) = np.clip(rect.astype(int), [6, 5], [314, 145])
        if u - x < 16 or v - y < 16:
            return
        mask = np.zeros_like(first)
        mask[y:v, x:u] = 255
        pts = cv2.goodFeaturesToTrack(first, 100, 0.02, 4, mask=mask)
        if pts is None or len(pts) < 10:
            return
        pts = pts.reshape(-1, 2)
        for direction in (-1, 1):
            prev = first
            origin = current = pts
            for j in range((3 if continuous else 2) * self.fps):
                i = t * self.fps + j if direction > 0 else t * self.fps - 1 - j
                sec = (i + 0.5) / self.fps
                if not self.t[0] <= sec <= self.t[-1] or any(
                    a <= sec <= z for a, z in self.blocked
                ):
                    break
                img = self.frames[i]
                p, ok, err = cv2.calcOpticalFlowPyrLK(prev, img, current, None)
                back, ok2, _ = cv2.calcOpticalFlowPyrLK(img, prev, p, None)
                use = (
                    (ok[:, 0] == 1)
                    & (ok2[:, 0] == 1)
                    & (err[:, 0] < 20)
                    & (np.linalg.norm(back - current, axis=1) < 1.25)
                )
                if use.sum() < 9:
                    break
                origin, current = origin[use], p[use]
                prev = img
                transform, inliers = cv2.estimateAffinePartial2D(
                    origin, current, ransacReprojThreshold=2
                )
                if transform is None:
                    break
                good = inliers[:, 0] == 1
                if good.sum() < 9 or good.mean() < 0.65:
                    break
                origin, current = origin[good], current[good]
                if np.any(np.ptp(origin, axis=0) < [(u - x) * 0.32, (v - y) * 0.25]):
                    break
                a, c = transform[0, :2]
                if abs(c) > 0.12 or not 0.48 < a < 1.85 or direction * (a - 1) < -0.04:
                    break
                shifted = rect @ transform[:, :2].T + transform[:, 2]
                box = np.clip(shifted / [0.32, 0.18], 0, 1000).astype(int)
                if (box[1] - box[0]).min() < 45:
                    break
                m = float(np.interp(sec, self.t, self.m))
                if (
                    abs(m - row["camera_m_est"]) >= (2 if continuous else 5)
                    and np.linalg.norm(current - origin, axis=1).mean() > 3
                ):
                    yield (
                        {"t": sec, "camera_m_est": m},
                        dict(b, box=box.ravel().tolist()),
                    )
                    if not continuous:
                        break
