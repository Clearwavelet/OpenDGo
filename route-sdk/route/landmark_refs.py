"""Export only deferred S-level reference packs. Keep source frames outside the game."""

import sys, json
from pathlib import Path
import cv2

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from project import project, root


def main():
    out = root / "output/route"
    observations = json.loads((root / project["observations"]).read_text())
    index = out / "pov-scout/index.json"
    times = (
        {i["id"]: i for i in json.loads(index.read_text())} if index.exists() else {}
    )
    dest = out / "Astra"
    source = cv2.VideoCapture(str(root / project["video"]))
    if not source.isOpened():
        raise FileNotFoundError(project["video"])
    fps = source.get(cv2.CAP_PROP_FPS)
    for r in observations["landmarks"]:
        if r["priority"] != "S":
            continue
        if r.get("placement") == "pov-flow":
            ref = dict(frame=round(r["sourceTime"] * fps), time=str(r["sourceTime"]))
        else:
            ref = times[r["frame"]]
        sub = dest / r["frame"]
        sub.mkdir(parents=True, exist_ok=True)
        samples = []
        for i, offset in enumerate([-2, -1, 0, 1]):
            n = ref["frame"] + round(offset * fps)
            source.set(cv2.CAP_PROP_POS_FRAMES, n)
            ok, frame = source.read()
            if not ok:
                raise ValueError(n)
            name = f"view-{i + 1}.jpg"
            samples.append(dict(file=name, frame=n, seconds=n / fps))
            if not cv2.imwrite(str(sub / name), frame, [cv2.IMWRITE_JPEG_QUALITY, 96]):
                raise IOError(name)
            if offset == 0:
                l, t, u, b = ref["crop"]
                h, w = frame.shape[:2]
                if not cv2.imwrite(
                    str(sub / "detail.jpg"),
                    frame[round(t * h) : round(b * h), round(l * w) : round(u * w)],
                ):
                    raise IOError(sub)
        (sub / "site.json").write_text(
            json.dumps(dict(**r, references=samples), ensure_ascii=False, indent=2)
        )
        (sub / "README.md").write_text(f"""# {r["frame"]} · {r["section"]}

{r["appearance"]}

参考视频为上行方向，建筑在画面{r["side"]}侧。主帧 {ref["time"]}。其余画面是相邻时刻，部分角度可能遮挡。未见立面按同类结构补全，避免将电线、列车和地图角标烘焙到贴图。

模型采用米制 GLB，原点在建筑地面投影中心，+Y 向上，+Z 朝向轨道。暂定宽 {r["width"]} 米、进深 {r["depth"]} 米、高 {r["height"]} 米、{r["floors"]} 层。尺寸和位置为估计，保留离线 PBR 纹理。无需另加地面或铁路。仅替换该编号的代理模型。
""")
        print(sub)
    source.release()


if __name__ == "__main__":
    main()
