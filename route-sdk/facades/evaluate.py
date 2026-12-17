from geo import *
from skimage.metrics import structural_similarity as ssim
import csv

records = []
for i in range(4, len(P), 8):
    assert not (rec / f"geometry/dep/{i}.npy").exists()
    ref = cv2.imread(str(site / f"pov/{i}.jpg"), 0)
    row = [i]
    for k in [1, 0]:
        im = cv2.imread(str(root / f"output/playwright/frame-{i}-{k}.png"), 0)
        gt = cv2.resize(ref, im.shape[::-1], interpolation=cv2.INTER_AREA)
        row.extend([ssim(gt, im), cv2.PSNR(gt, im)])
    records.append(row)
with (site.parent / "comparison.csv").open("w") as out:
    w = csv.writer(out)
    w.writerow(["frame", "old_ssim", "old_psnr", "new_ssim", "new_psnr"])
    w.writerows(records)
print(np.mean(records, axis=0))
