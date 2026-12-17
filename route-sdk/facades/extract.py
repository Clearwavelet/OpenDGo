from geo import *

rng = np.random.default_rng(12)
step = cfg["step"]
mesh = trimesh.load(root / cfg["mesh"], process=False)
p = world(mesh.vertices * [1, -1, -1])
s = tree.query(p[:, [0, 2]])[1]
frames = sorted(int(t.stem) for t in (rec / "geometry/dep").glob("*.npy"))
imgs = {i: cv2.imread(str(rec / f"all/{i:03}.jpg")) for i in frames}
depth = {i: np.load(rec / f"geometry/dep/{i}.npy") for i in frames}
H, W = imgs[frames[0]].shape[:2]


def rectify(row, base, along):
    # Project a metric grid at the fitted facade through all available training poses.
    w, h = [round(row[k] * ppm) for k in ("width", "top")]
    yy, xx = np.mgrid[:h, :w]
    q = base + ((xx - w / 2) / ppm)[..., None] * along
    q[:, :, 1] += (h - yy) / ppm
    val = np.zeros((h, w, 3), "f")
    weight = np.zeros((h, w), "f")
    hits = np.zeros_like(weight)
    best = 0
    sel = None
    for i in frames:
        if abs(ms[i] - row["d"]) > 90:
            continue
        M = T.T @ R[i]
        center = (base - cam[i]) @ M
        if center[2] < 3:
            continue
        xyz = (q - cam[i]).astype("f") @ M.astype("f")
        z = xyz[:, :, 2]
        uv = xyz[:, :, :2] * f / np.maximum(z[:, :, None], 0.05) + np.float32(
            [W / 2, H / 2]
        )
        D = depth[i]
        xy = uv * np.float32([D.shape[1] / W, D.shape[0] / H])
        diff = abs(cv2.remap(D, xy, None, cv2.INTER_NEAREST) - z)
        good = (diff < (0.55 + 0.023 * z)) & (z > 2)
        if good.sum() < 300:
            continue
        quality = good / (np.maximum(z, 2) ** 1.6 * (1 + diff**2 * 4))
        val += cv2.remap(imgs[i], uv, None, cv2.INTER_LINEAR) * quality[:, :, None]
        weight += quality
        hits += good
        score = quality.sum()
        if score > best:
            best = score
            x, y, ww, hh = cv2.boundingRect(uv[good].astype("f"))
            sel = [
                i,
                max(0, x - 65),
                max(0, y - 40),
                min(W, x + ww + 65),
                min(H, y + hh + 40),
            ]
    mask = hits >= 2
    if sel is None or mask.mean() < 0.063:
        return False
    i, x, y, u, v = sel
    im = imgs[i][y:v, x:u]
    if max(im.shape) > 560:
        im = cv2.resize(
            im,
            None,
            fx=560 / max(im.shape),
            fy=560 / max(im.shape),
            interpolation=cv2.INTER_AREA,
        )
    key = row["key"]
    row.update(frame=i, rect=[x, y, u, v], coverage=round(float(mask.mean()), 3))
    cv2.imwrite(str(ev / f"{key}.jpg"), im)
    ortho = np.clip(val / np.maximum(weight[:, :, None], 1e-8), 0, 255).astype("uint8")
    cv2.imwrite(str(ev / f"{key}.png"), np.dstack([ortho, mask.astype("uint8") * 255]))
    return True


rows = []
for d in range(round(ms.min() - step), round(ms.max() + step / 2), step):
    fw, rt = axes(d)
    rel = p[abs(s - d) <= step / 2] - at(d)
    u = rel @ fw
    x = rel @ rt
    y = rel[:, 1]
    for side in [-1, 1]:
        v = x * side
        pool = (v > 3) & (v < 27) & (y > 1.55) & (y < 18)
        for layer in range(cfg["layers"]):
            ids = np.flatnonzero(pool)
            if len(ids) < 800:
                break
            test = rng.choice(ids, min(5000, len(ids)), replace=False)
            best = 0
            for j, k in rng.choice(test, (450, 2)):
                if abs(u[k] - u[j]) < 2.3:
                    continue
                m = (v[k] - v[j]) / (u[k] - u[j])
                b = v[j] - u[j] * m
                if abs(m) > 0.55:
                    continue
                n = (abs(v[test] - b - m * u[test]) < 0.3).sum()
                if n > best:
                    best = n
                    slope = m
                    off = b
            if not best:
                break
            error = abs(v - off - u * slope)
            fit = pool & (error < 0.34)
            pool &= error > 1.85
            if fit.sum() < 600:
                continue
            a, b = np.percentile(u[fit], [1, 99])
            lo, top = np.percentile(y[fit], [2, 98])
            if b - a < 3 or top - lo < 1.6:
                continue
            mid = (a + b) / 2
            r = side * (off + mid * slope)
            base = at(d) + mid * fw + r * rt
            vec = fw + side * slope * rt
            row = dict(
                key=f"{d}{'L' if side > 0 else 'R'}{layer}",
                d=d,
                side=side,
                x=r,
                mid=mid,
                width=(b - a) * np.linalg.norm(vec),
                slope=side * slope,
                top=top,
                low=lo,
                points=int(fit.sum()),
            )
            if rectify(row, base, vec / np.linalg.norm(vec)):
                rows.append(row)
                print(
                    row["key"], round(r, 1), round(top, 1), row["coverage"], flush=True
                )
save(site / "layers.json", rows)
