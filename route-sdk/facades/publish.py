from geo import *
import shutil

ref = root / cfg["reference"]
for name in [
    "nature",
    "three.core.js",
    "three.module.js",
    "world.js",
    "city.glb",
    "Three-LICENSE",
    "loaders",
    "utils",
    "sources.txt",
    "objects.glb",
]:
    p = ref / name
    if p.is_dir():
        shutil.copytree(p, site / name, dirs_exist_ok=True)
    else:
        shutil.copy(p, site / name)
shutil.copy("review.html", site / "review.html")
shutil.copy(ref.parent / "启动.command", site.parent / "启动.command")
pov = site / "pov"
pov.mkdir(exist_ok=True)
poses = []
for i, d in enumerate(ms):
    pos = cam[i] + axes(d)[1] * cfg["trackOffset"]
    forward = R[i, :, 2] @ T
    up = -R[i, :, 1] @ T
    poses.append(dict(d=d, p=pos.tolist(), f=forward.tolist(), u=up.tolist()))
    shutil.copy(rec / f"all/{i:03}.jpg", pov / f"{i}.jpg")
H, W = cv2.imread(str(pov / "0.jpg")).shape[:2]
save(
    site / "shots.json",
    dict(poses=poses, fov=np.degrees(2 * np.arctan(H / 2 / f)), ratio=W / H),
)
s = Path("viewer.html").read_text()
s = (
    s.replace("692.58", str(ms.min()))
    .replace("799.11", str(ms.max()))
    .replace("value=757", "value=" + str(ms[len(ms) * 3 // 8]))
)
(site / "index.html").write_text(s)
