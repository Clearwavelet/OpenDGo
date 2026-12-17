"""Make local contact sheets from project video, keeping exact source-frame references."""

import argparse, json, sys
from pathlib import Path
import cv2
import numpy as np

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from project import project, root


def stamp(t):
    s = int(t)
    return f"{s // 3600:02}:{s // 60 % 60:02}:{s % 60:02}"


def run():
    parser = argparse.ArgumentParser()
    parser.add_argument("recipe", type=Path)
    parser.add_argument("--out", type=Path, default=root / "output/route/pov-scout")
    args = parser.parse_args()
    cfg = json.loads(args.recipe.read_text())
    video = cv2.VideoCapture(str(root / project["video"]))
    if not video.isOpened():
        raise FileNotFoundError(project["video"])
    fps = video.get(cv2.CAP_PROP_FPS)
    args.out.mkdir(parents=True, exist_ok=True)
    index = []
    for page in cfg["pages"]:
        cols = page.get("cols", 5)
        w, h = page.get("size", [300, 100])
        samples = [
            (s, 0, 1)
            for start, end, step in page.get("ranges", [])
            for s in range(start, end, step)
        ]
        samples += page.get("crops", [])
        canvas = np.full(
            ((h + 22) * ((len(samples) + cols - 1) // cols), w * cols, 3), 24, np.uint8
        )
        for i, (t, left, right) in enumerate(samples):
            n = round(t * fps)
            video.set(cv2.CAP_PROP_POS_FRAMES, n)
            ok, im = video.read()
            if not ok:
                raise ValueError(t)
            H, W = im.shape[:2]
            top, bottom = page.get("vertical", [0.105, 0.70])
            img = im[
                round(H * top) : round(H * bottom), round(left * W) : round(right * W)
            ]
            x, y = i % cols * w, i // cols * (h + 22)
            canvas[y : y + h, x : x + w] = cv2.resize(
                img, (w, h), interpolation=cv2.INTER_AREA
            )
            label = f"{page['name']}{i + 1:02}"
            cv2.putText(
                canvas,
                label + "   " + stamp(t),
                (x + 5, y + h + 16),
                cv2.FONT_HERSHEY_SIMPLEX,
                0.46,
                (209, 227, 242),
                1,
                cv2.LINE_AA,
            )
            index.append(
                dict(
                    id=label,
                    seconds=t,
                    frame=n,
                    time=stamp(t),
                    crop=[left, top, right, bottom],
                )
            )
        if not cv2.imwrite(
            str(args.out / (page["name"] + ".jpg")),
            canvas,
            [cv2.IMWRITE_JPEG_QUALITY, 94],
        ):
            raise IOError(page["name"])
    video.release()
    (args.out / "index.json").write_text(json.dumps(index, indent=2))
    print(len(index), "samples")


if __name__ == "__main__":
    run()
