from geo import *
from PIL import Image
from functools import lru_cache


@lru_cache(None)
def surface(kind):
    # Periodic metric microrelief. glTF's G and B carry roughness and metallic.
    rough, metal, relief = {
        "paint": (0.71, 0, 0.20),
        "concrete": (0.88, 0, 0.54),
        "tile": (0.43, 0, 0.15),
        "metal": (0.37, 0.69, 0.1),
        "glass": (0.18, 0.09, 0.025),
        "frame": (0.41, 0.54, 0.19),
        "barrier": (0.85, 0.03, 0.61),
    }[kind]
    N = 256
    rng = np.random.default_rng(521)

    def noise(w, h):
        src = rng.normal(size=(h, w)).astype("f")
        y, x = np.mgrid[:N, :N].astype("f")
        return cv2.remap(
            src, x * w / N, y * h / N, cv2.INTER_CUBIC, borderMode=cv2.BORDER_WRAP
        )

    y, x = np.mgrid[:N, :N]
    grain = noise(N, N)
    streak = noise(136, 4)
    fine = noise(76, 76)
    field = (
        0.25 * grain
        + 0.32 * fine
        + 0.26 * noise(15, 16)
        + 0.27 * streak
        + 0.22 * noise(6, 6)
    )
    seam = np.zeros_like(y, dtype=bool)
    if kind == "tile":
        seam = (y % 16 < 2) | ((x + 32 * ((y // 16) % 2)) % 64 < 2)
    elif kind == "barrier":
        seam = (x % 256 < 2) | (y % 128 < 2)
    elif kind in ("paint", "concrete"):
        seam = (x % 256 < 1) | (y % 512 < 2)
    height = relief * field - seam * 0.64
    dx, dy = [(np.roll(height, 1, i) - np.roll(height, -1, i)) * 0.64 for i in [1, 0]]
    n = np.dstack([dx, -dy, np.ones_like(dx)])
    n /= np.linalg.norm(n, axis=2, keepdims=True)
    diffuse = np.clip(0.936 + field * relief * 0.23 - 0.18 * seam, 0.56, 1)
    mr = np.dstack([np.ones_like(dx), rough + field * 0.044, metal + 0 * field])

    def tex(a):
        return Image.fromarray((np.clip(a, 0, 1) * 255).astype("uint8"))

    return trimesh.visual.material.PBRMaterial(
        name=kind,
        baseColorTexture=tex(np.repeat(diffuse[:, :, None], 3, axis=2)),
        normalTexture=tex(0.5 + 0.5 * n),
        metallicRoughnessTexture=tex(mr),
        metallicFactor=1.0,
        roughnessFactor=1.0,
    )


def part(scene, name, kind, items):
    cube = trimesh.creation.box()
    v, c = zip(*items)
    v = np.array(v)
    c = np.array(c)
    # Separate each quad so normal maps and UVs do not bend around corners.
    ids = cube.faces[np.lexsort(cube.face_normals.T)].reshape(6, 2, 3)
    verts = []
    uv = []
    faces = []
    n = len(v)
    for j, pair in enumerate(ids):
        base, inv = np.unique(pair, return_inverse=True)
        verts.append(v[:, base])
        q = cube.vertices[base]
        ax = np.flatnonzero(np.ptp(q, axis=0) > 0)
        size = np.linalg.norm(v[:, [4, 2, 1]] - v[:, :1], axis=2)
        uv.append((q[None, :, ax] + 0.5) * size[:, None, ax] / 2)
        faces.append(inv.reshape(1, 2, 3) + 4 * (j * n + np.arange(n))[:, None, None])
    m = trimesh.Trimesh(
        np.vstack(verts).reshape(-1, 3), np.vstack(faces).reshape(-1, 3), process=False
    )
    m.visual = trimesh.visual.TextureVisuals(
        uv=np.vstack(uv).reshape(-1, 2), material=surface(kind)
    )
    m.visual.vertex_attributes["color"] = np.tile(
        np.repeat(c, 4, axis=0), (6, 1)
    ).astype("uint8")
    scene.add_geometry(m, node_name=name + "_" + kind, geom_name=name + "_" + kind)
