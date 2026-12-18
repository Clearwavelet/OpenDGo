"""Classify original, unsharpened BGR ortho tiles. Hue uses OpenCV's 0..179 scale."""

from functools import lru_cache
import hashlib
from index import models
import cv2
import numpy as np


def cover(photo, building, roads, mapped_water, railway):
    b, g, r = cv2.split(photo.astype(np.float32))
    hue, sat, val = cv2.split(cv2.cvtColor(photo, cv2.COLOR_BGR2HSV))

    def mean(a, k):
        return cv2.blur(np.float32(a), (k, k))

    hard = building | roads | railway
    # Water can be grey in winter. Extend shorelines only over contiguous blue/cyan,
    # and require a wide, coherent core for unmapped water (exclude roofs and shade).
    blue = (
        (hue >= 83)
        & (hue <= 114)
        & (b - r >= 16)
        & (g - r >= 5)
        & ((val > 100) | (b - r > 35))
        & (sat >= 19)
    )
    water = mapped_water.copy()
    blobs = np.uint8((mean(blue, 5) > 0.56) & ~hard)
    _, ids, stats, _ = cv2.connectedComponentsWithStats(blobs)
    touch = cv2.dilate(mapped_water.astype("uint8"), np.ones((7, 7), "uint8"))
    connected = np.bincount(ids.ravel(), touch.ravel(), minlength=len(stats))
    core = cv2.distanceTransform(blobs, cv2.DIST_L2, 5)
    deep = np.bincount(ids.ravel(), (core > 7).ravel(), minlength=len(stats))
    area = stats[:, 4]
    accept = ((connected >= 12) & (area >= 32)) | ((area >= 1200) & (deep >= 120))
    accept[0] = False
    water |= accept[ids] & blue

    # Preserve isolated saturated green pixels. Grow desaturated winter crowns
    # only within a patch containing chromatic evidence and non-uniform texture.
    excess = 2 * g - r - b
    seed = (hue >= 32) & (hue <= 83) & (sat > 26) & (val > 23) & (excess > 8)
    olive = (g >= r - 4) & (g > b + 3) & (excess >= 5) & (val > 38) & (val < 178)
    support = mean(seed | olive, 11)
    texture = mean(g * g, 7) - mean(g, 7) ** 2
    grove = (
        (support > 0.28)
        & (mean(excess, 7) > 3)
        & (mean(g, 7) < 143)
        & (texture > 45)
        & (texture < 850)
        & (mean(texture, 11) < 900)
    )
    veg = (
        seed | grove | (olive & (support > 0.32) & (mean(g, 7) < 143) & (texture < 750))
    )
    veg = (
        cv2.morphologyEx(veg.astype("uint8"), cv2.MORPH_CLOSE, np.ones((3, 3), "uint8"))
        > 0
    )
    veg &= ~(water | hard | blue)
    trees = veg & ((mean(val, 5) < 121) | ((texture > 170) & (support > 0.28)))
    return veg, trees, water


@lru_cache(1)
def load_sr():
    model = models / "FSRCNN_x2.pb"
    if not model.exists() or not hasattr(cv2, "dnn_superres"):
        return None
    if (
        hashlib.sha256(model.read_bytes()).hexdigest()
        != "366b33f0084c7b3f2bf6724f0a2c77bca94fcec9d7b6d72389d330073b380d5c"
    ):
        raise ValueError("Unexpected FSRCNN model")
    cv2.setNumThreads(4)
    sr = cv2.dnn_superres.DnnSuperResImpl_create()
    sr.readModel(str(model))
    sr.setModel("fsrcnn", 2)
    return sr
