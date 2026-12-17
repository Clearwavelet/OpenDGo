from geometry import *
import onnxruntime as ort
from sklearn.cluster import HDBSCAN, KMeans
from sklearn.preprocessing import RobustScaler
from sklearn.decomposition import PCA
from sklearn.neighbors import NearestNeighbors
from collections import defaultdict


def board(r):
    # Up to four distinct walls. Preserve aspect and order for face-specific predictions.
    buf = np.full((448, 448, 3), 124, "uint8")
    for i, f in enumerate(r["faces"][:4]):
        im = cv2.imread(str(out / f["image"]))
        h, w = im.shape[:2]
        k = 218 / max(w, h)
        a, b = max(1, round(w * k)), max(1, round(h * k))
        x = i % 2 * 224 + (224 - a) // 2
        y = i // 2 * 224 + (224 - b) // 2
        buf[y : y + b, x : x + a] = cv2.resize(im, (a, b))
    return buf


def embeddings(rows):
    cache = work / "dino.npz"
    model = models / "dino.onnx"
    if (
        digest(model.read_bytes())
        != "3afdc8bc63b50558d6e5770f5b799bb82455c2311183a2de43803f343a29d917"
    ):
        raise ValueError("DINO model mismatch")
    keys = [
        digest(b"".join((out / f["image"]).read_bytes() for f in r["faces"][:4]))
        for r in rows
    ]
    if cache.exists():
        with np.load(cache) as c:
            if keys == c["keys"].tolist():
                return c["emb"]
    opts = ort.SessionOptions()
    opts.intra_op_num_threads = 4
    sess = ort.InferenceSession(str(model), opts, providers=["CPUExecutionProvider"])
    result = []
    for i in range(0, len(rows), 8):
        a = np.stack(
            [
                cv2.resize(board(r), (224, 224), interpolation=cv2.INTER_AREA)[
                    :, :, ::-1
                ]
                for r in rows[i : i + 8]
            ]
        )
        a = (a.astype("f") / 255 - np.float32([0.485, 0.456, 0.406])) / np.float32(
            [0.229, 0.224, 0.225]
        )
        v = sess.run(None, {"pixel_values": a.transpose(0, 3, 1, 2)})[0][:, 0]
        result.append(v / np.maximum(1e-7, np.linalg.norm(v, axis=1, keepdims=True)))
        if i % 240 == 0:
            print("DINO", i, len(rows), flush=True)
    emb = np.concatenate(result)
    np.savez(work / "tmp.npz", keys=keys, emb=emb)
    (work / "tmp.npz").replace(cache)
    return emb


def standard(x):
    a = np.clip(RobustScaler().fit_transform(x), -3, 3)
    return a / np.sqrt(max(0.001, np.mean((a * a).sum(1))))


def cluster(rows):
    priority = []
    for textured in (True, False):
        group = [r for r in rows if bool(r["faces"]) == textured]
        if not group:
            continue
        geom = []
        for r in group:
            x, h, z = r["size"]
            geom.append(
                [
                    min(x, z),
                    max(x, z),
                    h,
                    max(x, z) / min(x, z),
                    len(r["tri"]),
                    h / np.sqrt(x * z),
                ]
            )
        X = standard(np.log1p(geom))
        if textured:
            emb = embeddings(group)
            visual = standard(
                PCA(n_components=min(len(group), 20), random_state=0).fit_transform(emb)
            )
            desc = standard(
                [
                    [
                        *r["faces"][0]["rgb"],
                        r["faces"][0]["contrast"],
                        len(r["faces"][0]["cols"]),
                        len(r["faces"][0]["rows"]),
                    ]
                    for r in group
                ]
            )
            X = np.column_stack([X * 0.55, visual * 0.65, desc * 0.4])
        n = len(group)
        labels = (
            HDBSCAN(
                min_cluster_size=min(12, n),
                min_samples=min(5, n),
                cluster_selection_method="leaf",
                n_jobs=2,
            ).fit_predict(X)
            if n >= 6
            else np.zeros(n, int)
        )
        knn = NearestNeighbors(n_neighbors=min(8, n)).fit(X).kneighbors(X)[0][:, -1]
        rare = np.searchsorted(np.sort(knn), knn) / n
        # Noise is not a single architectural family. Subdivide it only for sampling.
        noise = np.flatnonzero(labels < 0)
        buckets = {}
        if len(noise):
            sub = KMeans(
                n_clusters=max(1, len(noise) // 32), n_init=3, random_state=17
            ).fit_predict(X[noise])
            buckets = dict(zip(noise, sub))
        members = defaultdict(list)
        for i, r in enumerate(group):
            label = int(labels[i])
            r["cluster"] = ("T" if textured else "G") + (
                str(label) if label >= 0 else "N" + str(buckets[i])
            )
            r["outlier"] = label < 0
            d = r["distance"]
            x, h, z = r["size"]
            r["score"] = round(
                float(
                    0.34 * min(1, np.sqrt(max(x, z) * h) / (d + 10))
                    + 0.23 * rare[i]
                    + 0.18 * min(1, np.log1p(len(r["tri"])) / 6)
                    + 0.25 * np.exp(-d / 60)
                ),
                4,
            )
            r["rarity"] = round(float(rare[i]), 4)
            members[r["cluster"]].append(i)
        if textured:
            for ids in members.values():
                ctr = X[ids].mean(0)
                rep = group[min(ids, key=lambda k: np.linalg.norm(X[k] - ctr))]
                rep["representative"] = True
                priority.append(rep)
    print(
        "Clusters",
        len(set(r["cluster"] for r in rows)),
        "representatives",
        len(priority),
    )
    return sorted(
        [r for r in rows if r["faces"]],
        key=lambda r: -(r["score"] + 1.1 * r.get("representative", 0)),
    )
