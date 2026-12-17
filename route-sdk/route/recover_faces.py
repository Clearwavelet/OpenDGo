"""Restore per-face indices for pre-indexed catalogs, without rerunning inference."""

from tempfile import TemporaryDirectory
from pathlib import Path
from scipy.spatial import cKDTree
from tiles import process
from index import out, read, save, cache, project
from geometry import load
import numpy as np


def recover():
    meta = read(out / "current.json")
    dest = out / meta["directory"]
    rows = read(dest / "catalog.json")
    tree = cKDTree(read(out / "route.json"))
    plan = {p["key"]: p for p in read(out / "plan.json")}
    links = {}
    for key in sorted({r["tile"] for r in rows if r["faces"]}):
        with TemporaryDirectory() as d:
            tmp = Path(d)
            for sub in ["facades", "tiles"]:
                (tmp / sub).mkdir()
            rebuilt = process(
                plan[key],
                cache / "raw" / (key + ".b3dm"),
                tmp,
                tree,
                meta["radius"],
                project.get("skipSurfaceM", []),
            )

            def walls(base):
                _, _, arr, ps = load(base / "tiles" / (key + ".glb"))
                return arr(ps[0]["attributes"]["POSITION"])

            if not np.array_equal(walls(tmp), walls(dest)):
                raise ValueError(key)
            for r in rebuilt:
                for face in r["faces"]:
                    links[face["image"]] = face["wallIndices"]
    for r in rows:
        for f in r["faces"]:
            if f["image"] not in links:
                raise ValueError(f["image"])
    save(dest / "face-links.json", links)
    print(len(links), "linked faces")


if __name__ == "__main__":
    recover()
