"""Prepare a local evidence archive only. No submission or remote client."""

from geo import *
from zipfile import ZipFile, ZIP_DEFLATED

queue = read(site / "landmarks.json")
with ZipFile(site.parent / "landmark-review.zip", "w", ZIP_DEFLATED) as z:
    z.write(site / "landmarks.json", "landmarks.json")
    z.writestr(
        "README.txt",
        "仅供人工复核，未提交。每条记录是候选面，同一建筑可能有多条记录。先核实类别与归属，勿将所有候选直接生成整栋建筑。position 是临轨面底部估计点，单位米，项目局部坐标 X 东、Y 上、Z 南。width 和 observedTop 是可见范围，非测量尺寸。PNG 透明部分缺少观测。sourceFrame 是片段抽帧序号。candidates 是 PLATEAU 空间初筛结果，非确认 ID。",
    )
    for r in queue:
        for k in ("crop", "ortho"):
            z.write(site / r[k], r[k])
        j = r["sourceFrame"]
        name = f"frames/{j:03}.jpg"
        if name not in z.namelist():
            z.write(rec / f"all/{j:03}.jpg", name)
