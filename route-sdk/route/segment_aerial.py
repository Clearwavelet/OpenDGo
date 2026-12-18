"""Resume SkyScapes Mask2Former segmentation of cached GSI tiles."""

import argparse
from pathlib import Path

import numpy as np
from PIL import Image
import torch
from transformers import AutoImageProcessor, Mask2FormerForUniversalSegmentation

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("route", type=Path)
parser.add_argument(
    "--device", default="mps" if torch.backends.mps.is_available() else "cpu"
)
parser.add_argument(
    "--model",
    type=Path,
    default=Path(__file__).resolve().parents[1] / "models/skyscapes",
)
args = parser.parse_args()
work = args.route / "work/route"
dest = work / "semantic"
dest.mkdir(exist_ok=True, parents=True)
files = sorted((work / "ortho").glob("17-*.jpg"))
if not files:
    parser.error("Download orthophotos first")
pending = [f for f in files if not (dest / (f.stem + ".png")).exists()]
print(len(files) - len(pending), "/", len(files), "cached", flush=True)
if not pending:
    raise SystemExit(0)
torch.set_num_threads(5)
proc = AutoImageProcessor.from_pretrained(
    args.model, local_files_only=True, use_fast=False
)
model = (
    Mask2FormerForUniversalSegmentation.from_pretrained(
        args.model, local_files_only=True, use_safetensors=True
    )
    .to(args.device)
    .eval()
)
assert model.config.num_labels == 20
print(args.device, len(files), "tiles", flush=True)
with torch.inference_mode():
    for i, f in enumerate(files, 1):
        p = dest / (f.stem + ".png")
        if p.exists():
            continue
        img = Image.open(f).convert("RGB").resize((768, 768), Image.Resampling.BICUBIC)
        inputs = proc(images=img, return_tensors="pt")
        out = model(pixel_values=inputs.pixel_values.to(args.device))
        labels = (
            proc.post_process_semantic_segmentation(out, target_sizes=[(256, 256)])[0]
            .cpu()
            .numpy()
            .astype(np.uint8)
        )
        tmp = p.with_suffix(".part")
        Image.fromarray(labels).save(tmp, format="PNG")
        tmp.replace(p)
        print(i, f.name, np.bincount(labels.ravel()), flush=True)
