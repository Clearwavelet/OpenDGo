# PLATEAU 建筑分析

默认入口在项目根目录运行。只处理本地 Offline 包与 package/plateau 对应的 118 个分块，按当前 TrackBuilder 生成每米采样的轨道参考线。运行中不访问外网。旧的 POV 分析独立保留在 scripts/analyze-pov.sh，两者不共用输出目录。没有定位到 ENU 的视频检测不会被强行绑定建筑。

```bash
# 在仓库根目录执行
mkdir -p Routes/odakyu/output/buildings
nohup ./scripts/analyze-line.sh >>Routes/odakyu/output/buildings/run.log 2>&1 </dev/null &
tail -f Routes/odakyu/output/buildings/run.log
```

- 同一时间只运行一份，重新执行相同命令可以复用缓存。Ctrl+C 只退出 tail。用 ps -p "$(cat Routes/odakyu/output/buildings/worker.lock)" -o pid,command 检查任务，确认是 route-sdk/buildings/run.py 后可用 kill -TERM "$(cat Routes/odakyu/output/buildings/worker.lock)" 停止。
- 默认 --limit 200，先取有纹理组的代表样本，再按基于距离、体量、复杂度及近邻稀有度的启发式评分选择。--limit 0 不访问 Qwen，使用已有缓存。--all 对所有可用纹理构件推理。--no-publish 只写 output 和 work。不能并发运行。
- 本机 oMLX 提供 route-sdk/facades/sam.json 指定的模型，地址固定为 127.0.0.1:11434。Qwen 每次读取一个构件最多四个面积、清晰度较高的墙面，按左上、右上、左下、右下的顺序输出布局。行列数量仅针对第一面。模型判断和 OpenCV 暗线峰值均为推测。保留原始尺寸，超出物理范围的行列计数会被过滤。未绑定墙面继续走项目原有生成器。
- Routes/odakyu/output/buildings/status.json 逐次更新，errors.json 记录失败。连续四次请求失败会提前导出并标为 partial。修复服务后重新运行。Routes/odakyu/work/buildings/qwen 逐样本缓存，保留已有结果。review.html、catalog.json、S-review.json 与 tiles 在导出阶段更新。S 级为最多 20 个待复核样本，不自动提交。T 为有真实纹理，G 为纯几何，N 为 HDBSCAN 离群样本经 KMeans 再分组。分组不能用作建筑身份。
- 游戏用 npm run dev，地址带 ?buildings=local 使用 package/buildings 增强版。小田急默认使用增强版，?buildings=base 走 package/plateau 原版。重新导出后刷新。生成的 GLB 只携带几何和每三角形的 extras.facades 参数，依次为颜色、布局、列数、层数、列中心、材质。Three.js 在运行时实例化窗户等细节，独立查看 GLB 看不到这些附加构件。GLB 不包含摄影纹理。原始照片仅用于分析及本地复核。
- 坐标来自本项目已转换到 ENU 的 GLB。仅支持无节点变换、紧密排列的现有导出格式。按毫米舍入顶点连通性拆件，排除过小构件。ID 是分块和连通分量编号，不是原始 CityGML 建筑 ID。精确匹配游戏现存三角形，不恢复已经为净空删除的几何。POV 线索仅来自已有标定区段的 4 米水平距离初筛。不能将局部抽查当作全线校验。
- 依赖沿用 route-sdk/.venv，加装 scikit-learn。DINOv2 使用 Xenova/dinov2-small 的 ONNX 量化版本，revision c2bb04a51fab207c420665f1946016107bffc701，文件 Routes/odakyu/work/buildings/dino.onnx，SHA256 在 cluster.py 校验。无需重新下载。数据来源及加工记录见 Routes/odakyu/output/OdakyuGo-Offline/site/plateau/sources.txt。
