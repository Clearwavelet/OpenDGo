from pathlib import Path
import numpy as np, cv2, json, trimesh, os
from scipy.spatial import cKDTree

import sys
sys.path.insert(0,str(Path(__file__).resolve().parents[1]))
from project import root,project,sdk,models,package
cfg = json.loads(Path(os.getenv("JOB", "sample.json")).read_text())
rec = root / cfg["reconstruction"]
site = root / cfg["output"]
ev = site / "evidence"
ev.mkdir(parents=True, exist_ok=True)


def read(p):
    return json.loads(p.read_text())


def save(p, value):
    p.write_text(json.dumps(value, ensure_ascii=False, indent=1, allow_nan=False))


route = np.array(read(root / cfg["route"]))
ms = np.array(read(root / cfg["stations"]))
params = read(rec / "trajectory.json")
P = np.array(params["poses"])
C = P[:, :, 3]
R = P[:, :, :3]
f = params["f"]
scale = np.ptp(ms) / np.linalg.norm(np.diff(C, axis=0), axis=1).sum()
tree = cKDTree(route[:, [0, 2]])


def at(s):
    return np.stack([np.interp(s, np.arange(len(route)), v) for v in route.T], -1)


def axes(s):
    a = at(s + 1) - at(s - 1)
    a[1] = 0
    a /= np.linalg.norm(a)
    return a, np.array([-a[2], 0, a[0]])


target = at(ms) + [0, cfg["cameraHeight"], 0]


def flat(a):
    return (a - a.mean(0))[:, [0, 2]]


u, _, vt = np.linalg.svd(flat(C).T @ flat(target))
T = -np.eye(3)
T[np.ix_([0, 2], [0, 2])] = u @ vt
if np.linalg.det(T) < 0:
    # Use a proper 3D transform even when the path is nearly rank deficient.
    u[:, -1] *= -1
    T[np.ix_([0, 2], [0, 2])] = u @ vt


def world(p):
    return (p - C.mean(0) * scale) @ T + target.mean(0)


cam = world(C * scale)


def origin(d):
    return at(d) + axes(d)[1] * cfg["trackOffset"]


ppm = cfg["pixelPerMetre"]
