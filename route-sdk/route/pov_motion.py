"""Measure approximate radial image expansion and stillness using the cab video."""

import subprocess

import cv2
import numpy as np
from index import cache, read, root, save


def measure(src):
    cv2.setNumThreads(1)
    cmd = [
        "ffmpeg",
        "-v",
        "error",
        "-i",
        str(src),
        "-vf",
        "fps=5,scale=320:180:flags=area,format=gray",
        "-f",
        "rawvideo",
        "-",
    ]
    yy, xx = np.mgrid[100:137:5, 95:230:6]
    pts = np.stack([xx, yy], -1).reshape(-1, 2).astype("f")
    rays = pts - [160, 90]
    velocities = []
    last = None
    with subprocess.Popen(cmd, stdout=subprocess.PIPE) as proc:
        while data := proc.stdout.read(57600):
            gray = np.frombuffer(data, dtype="uint8").reshape(180, 320)
            if last is not None:
                nxt, ok, err = cv2.calcOpticalFlowPyrLK(
                    last, gray, pts, None, winSize=(11, 11), maxLevel=2
                )
                use = (ok[:, 0] == 1) & (err[:, 0] < 22)
                flow = ((nxt - pts) * rays).sum(1) / (rays**2).sum(1)
                # Suppress panning with balanced samples on either side of the optic axis.
                sides = [flow[use & (rays[:, 0] * sign > 0)] for sign in [-1, 1]]
                expansion = (
                    float(np.mean([np.median(x) for x in sides]))
                    if min(map(len, sides)) >= 10
                    else None
                )
                diff = cv2.absdiff(last, gray)[20:145, 40:265]
                velocities.append(
                    [
                        round(len(velocities) * 0.2 + 0.2, 1),
                        expansion,
                        int(np.percentile(diff, 80)),
                    ]
                )
            last = gray
        if proc.wait():
            raise RuntimeError("ffmpeg decode failed")
    return velocities


if __name__ == "__main__":
    survey = read(root / "survey.json")
    config = read(root / "pov.json")
    src = root / config["video"]
    save(
        cache / "motion.json",
        {"task": survey["task"], "size": src.stat().st_size, "samples": measure(src)},
    )
