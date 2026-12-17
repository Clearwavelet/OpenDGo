from geo import *


def detect(r):
    key = r["key"]
    rgba = cv2.imread(str(ev / f"{key}.png"), -1)
    im = rgba[:, :, :3].copy()
    mask = rgba[:, :, 3]
    gray = cv2.cvtColor(im, cv2.COLOR_BGR2GRAY)
    valid = mask > 0
    # Flag green occluders without claiming a tree species or precise leaf mask.
    hue, sat, val = cv2.split(cv2.cvtColor(im, cv2.COLOR_BGR2HSV))
    green = (hue >= 21) & (hue <= 88) & (sat > 48) & (val > 32)
    r["greenShare"] = round(float(green[valid].mean()), 3)
    r["occluded"] = r["greenShare"] > 0.52
    g = cv2.GaussianBlur(gray, (5, 5), 0)

    def smooth(q):
        return cv2.GaussianBlur(q.astype("f"), (0, 0), ppm * 0.65)

    avg = smooth(g * valid) / np.maximum(0.001, smooth(valid))
    # Two polarities: dark glass on a light wall and bright reflections on a dark one.
    cand = []
    for sign in [1, -1]:
        contrast = (avg - g) * sign
        for threshold in [12, 23, 36]:
            bw = np.uint8((contrast > threshold) & valid) * 255
            bw = cv2.morphologyEx(bw, cv2.MORPH_CLOSE, np.ones((5, 6), "uint8"))
            for c in cv2.findContours(bw, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)[
                0
            ]:
                x, y, w, h = cv2.boundingRect(c)
                if not (
                    0.35 < w / ppm < 3.9
                    and 0.43 < h / ppm < 2.45
                    and 0.35 < w / h < 4.8
                ):
                    continue
                fill = cv2.contourArea(c) / w / h
                if fill < 0.47 or y < 2 or x < 2 or x + w >= mask.shape[1] - 2:
                    continue
                area = valid[y - 2 : y + h + 2, x - 2 : x + w + 2].mean()
                if area < 0.91 or green[y : y + h, x : x + w].mean() > 0.42:
                    continue
                centre = r["top"] - (y + h * 0.5) / ppm
                if centre < 1.55:
                    continue
                # independently check horizontal and vertical lines
                a = gray[y - 2 : y + h + 2, x - 2 : x + w + 2]
                edge = []
                for dx, dy in [(1, 0), (0, 1)]:
                    sob = abs(cv2.Sobel(a, cv2.CV_32F, dx, dy))
                    proj = (sob > 36).mean(axis=dy)
                    edge.extend([proj[:7].max(), proj[-7:].max()])
                if sum(e > 0.30 for e in edge) < 3:
                    continue
                cand.append((float(fill * np.mean(edge) * area), [x, y, w, h]))
    hits = []
    for score, box in sorted(cand, reverse=True):
        x, y, w, h = box
        if any(
            abs(x + w / 2 - u - a / 2) < (w + a) * 0.41
            and abs(y + h / 2 - v - b / 2) < (h + b) * 0.41
            for u, v, a, b in hits
        ):
            continue
        hits.append(box)
    low, high = np.percentile(gray[valid], [36, 88])
    neutral = (gray >= low) & (gray <= high) & valid
    color = np.median(im[neutral][:, ::-1], 0).astype(int).tolist()
    return hits, color


if __name__ == "__main__":
    for p in read(site / "layers.json"):
        boxes, color = detect(p)
        if boxes:
            print(p["key"], len(boxes), color, boxes[:3])
