# 三天交付计划与全线本地分析

在 Mac 上保持 oMLX 运行，确认 11434 端口提供 sam.json 指定的 Qwen 视觉模型。接上电源并保持开盖。终端执行

```bash
# 在仓库根目录执行
mkdir -p Routes/odakyu/output/line
nohup ./scripts/analyze-pov.sh >Routes/odakyu/output/line/run.log 2>&1 </dev/null &
tail -f Routes/odakyu/output/line/run.log
```

Ctrl+C 只退出日志。用 cat Routes/odakyu/output/line/status.json 看进度，用 open Routes/odakyu/output/line/review.html 查看候选，手动刷新。需要停任务时先用 ps -p "$(cat Routes/odakyu/output/line/worker.lock)" -o pid,command 核实是 line.py，再运行 kill -TERM "$(cat Routes/odakyu/output/line/worker.lock)"。原命令重跑自动续跑。脚本只请求本机回环地址，拒绝代理和重定向。无需 Codex 常驻。不要同时移动视频、切换模型或清缓存。

* 第一天，默认先扫每 4 秒，再补每 2 秒。只想先扫一轮可加 --coarse，之后不加参数补齐。状态每十个成功关键帧更新，单帧成功立即保存。连续五帧请求失败会停机，零星失败跳过并写 errors.json，检查 oMLX 后重跑。局部试跑用独立目录，例如 ./scripts/analyze-pov.sh --start 6079 --end 6084 --out Routes/odakyu/work/line-test 。时间为原视频秒数，左闭右开，只处理完整秒。不要把时间占比当作线路里程占比。
* 第二天，计划以站点时间锚和轨迹定位，合并跨帧重复实例，用可靠几何约束校正立面，优先车站、近轨建筑、跨线桥。只对可见的窗列、阳台、外梯等建细节，未观察面标记推断。普通建筑由本地程序处理。抽查未入选建筑，防止漏掉特殊地标。
* 第三天，人工确认 S 级后才交给 Astra 定制。优先保证全线可跑、上下行净空、分块加载和帧率。时间不足时降低远景细节。后两天是计划，本脚本仅执行第一天的视频分析。

## 输出约定

Routes/odakyu/output/line/inventory.jsonl 每行是一次观测，id 为视频秒和帧内序号。路径相对 Routes/odakyu/output/line。frames 是 960×540 每秒两帧，文件编号为秒数乘二。raw 保存 Qwen 结果，records 是断点。box_px 为左上右下像素，mask 为 SAM2 二值图。valid 只表示通过分割分数和框覆盖检查。views.H 将当前帧像素映射至相邻半秒帧，仅为局部光流估计。median_srgb 含光照，不能直接作为 PBR 反照率。rect_candidates_xywh 是矩形轮廓，未经窗户分类。每帧最多保留三个主要目标。没有全局建筑 ID、真实深度或三维位置。

S-review.json 为本地复核队列。Qwen 标 rare、分割有效且分数至少 0.72、有相邻视角匹配才可入选。按匹配视角数和分割分数排序，同类前后 6 秒抑制重复，最多 20 条。完整记录仍在 inventory.jsonl 中，候选可以为空。不会自动上传或生成模型。
