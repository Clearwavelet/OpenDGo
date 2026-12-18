# B 线数据准备

在项目根目录执行。保持 Mac 开盖联网，运行 oMLX。无需 Google key，外部请求仅用于获取官方地理数据及其托管的分块。Qwen 只请求本机 127.0.0.1:11434。已安装 Python 环境 route-sdk/.venv，本次增加 DracoPy 2.2.0、pyproj 3.8.0 和 mapbox-vector-tile 2.3.0。

```bash
./scripts/expand-route.sh start
./scripts/expand-route.sh status
./scripts/expand-route.sh log
```

Ctrl+C 只退出 log。要停止后台任务，先核对 ps -p "$(cat Routes/odakyu/output/route/worker.lock)" -o pid,command 显示 route-sdk/route/run.py，再运行 kill -TERM "$(cat Routes/odakyu/output/route/worker.lock)"。重新执行相同参数可续跑。原始下载按 URL 缓存，未完成的单个文件重新下载。几何按分块、DINO 按约 3 公里段、Qwen 按图片和提示词复用。聚类重新计算。锁防止多任务写入同一目录。若已停止且状态没有 complete，查看 run.log 末尾。partial 时查 errors.json 后原命令重跑。不要同时运行旧的分析任务。

默认项目为新宿至向ヶ丘遊園（平日 07:48 各駅停車），含登户。旧段沿用 Routes/odakyu/output/buildings 和 package/buildings。新增数据默认起点 3.7 km，终点为 N02 向ヶ丘遊園站中心（15.8918 km），半径 180 m，三路下载，最多 100 个有纹理对象做本地 Qwen 处理。可用 --from-km 3.7 --to-km 16 --radius 180 --jobs 3 --qwen 0 限定区间或仅使用已有推理缓存。--from-km 0 可重新覆盖已有段。--plan-only 只生成索引计划，--no-gsi 关闭轮廓补充。站点按线路投影得到，里程为几何长度，非运营里程。short-service.json 关联两批数据，short-stations.json、short-route.json 为短区间，stations.json 和 route.json 保留全线参考。previous_qwen 是旧段库中结果量，extension_cache_hits 是新增区间的缓存命中数，selected_cached 是选中样本中的命中数，new_qwen 是本次新增推理成功数。--to-km 83 可恢复到小田原。只生成平面路线，不要把 route.json 的 XZ 当成 XYZ。

Routes/odakyu/output/route 下 plan.csv 是索引初筛，plan.json 列出所选区间候选 URL。current.json 指向最近一次非计划运行的子目录。子目录内 coverage.csv 为每 500 米实测统计，inventory.json 为原始对象，catalog.json 为聚类和 Qwen 结果，S-review.json 是候选，missing.json 为 60 米内未展开立面或 Qwen 全部未知的补拍线索。tiles 保存仅几何 GLB，facades 保存分析图，records 保存分块结果。ranges 为墙面 0 或屋顶等 1、三角形起始序号和数量。目录按米数及半径命名。分块保留端点附近的重叠对象，按目录中 catalog.json 的建筑 ID 去重。基于旧工程的近似高程偏移，仅用于准备数据，尚未校准全线轨面及建筑净空。

PLATEAU 按行政区优先选择 LOD2，无可用索引时尝试 LOD1。无建筑记录的 500 m 段另取 GSI 实验矢量图中的多边形片段，保存为 footprints.json，ringsXZ 为新宿原点东、南坐标，height 为 null。瓦片边缘可能重复或截断，不计为独立三维建筑。楼高和纹理不可据此推定。没有修改游戏 public 目录。S 级清单不自动提交。

数据来源及加工记录：
- 国土交通省 国土数値情報 鉄道データ 令和5年 https://nlftp.mlit.go.jp/ksj/gml/data/N02/N02-23/N02-23_GML.zip ，小田原線筛选与站点投影。
- 国土交通省 PLATEAU https://docs.plateauview.mlit.go.jp/datasets/3d-tiles/ ，分块筛选、局部 ENU 转换、墙面展开和几何提取。
- 国土地理院 ベクトルタイル提供実験 https://www.gsi.go.jp/johofukyu/johofukyu40039.html ，experimental_bvmap 建筑轮廓筛选及坐标转换。

## 离线正射影像与地物

需要当前项目的 N02、DEM 缓存、建筑清单和打包轨迹。下列命令从仓库根目录执行。超分专用 OpenCV 单独安装，避免替换分析环境中的 OpenCV。运行模拟器无需安装模型或 Python。

```bash
mkdir -p route-sdk/models
uv pip install --python route-sdk/.venv/bin/python --target route-sdk/models/sr-python --no-deps opencv-contrib-python-headless==4.12.0.88
curl -fL https://raw.githubusercontent.com/Saafke/FSRCNN_Tensorflow/master/models/FSRCNN_x2.pb -o route-sdk/models/FSRCNN_x2.pb
route-sdk/.venv/bin/python route-sdk/route/ortho.py
route-sdk/.venv/bin/python route-sdk/route/ground.py
npm run route:pack
npm test
```

- ortho.py 从国土地理院 seamlessphoto 取 z17 正射影像，同时缓存 z16 experimental_bvmap 矢量。以铁路中心线为基准选择半径约 240 米的相交瓦片，保留洞口缓冲区。网络中断后可重复执行。
- ground.py 用双边滤波抑制压缩噪声，再用 FSRCNN 做亮度通道 2 倍超分，混入部分双三次插值结果抑制锐化伪影。矢量轮廓约束水面、道路、铁路和屋顶。车影没有作为车辆实例提取。绿色区域按距离变换估计候选树冠，排除轨旁和楼体，点位与树高仅为场景估算。
- 两套建筑清单复用 package/ground。每个 GLB 带局部 ENU 网格及 JPEG，地图瓦片沿共享边界采样。source/data/planting.json 由场景入口导入。output/route/ground/compare.jpg 对比输入放大和最终底图。coverage.json 每行为瓦片 X、Y、植被像素、水面像素、道路掩膜像素、候选植株数。
- 地图数据与模型权重的使用条件各自独立。发布时请保留来源说明并按国土地理院的规定核对离线再分发用途。

## 三维街景

先完成上面的轨迹、正射影像和地形生成。线路根目录由 opendgo.json 或 OPENDGO_PROJECT 指定。修改轨迹后需要同步重建地形，避免不同版本的网格与街道错位。只改街景规则时执行下面三步，不需要重跑建筑识别。

```bash
route-sdk/.venv/bin/python route-sdk/route/streets.py
npm run route:pack
npm test
```

1. 在 source/data/streets.config.json 设定生成半径、分块长度、起点、行车侧、杆距与车距。单位为米。clearance 每行为生效里程、左界和右界，横向向右为正。reserved 按起点、终点和距轨道的最大距离保留既有手工场景，skip 按起终点跳过隧道及水域。
2. 编译器读取国土地理院 experimental_bvmap 的道路中心线和边线，以地面 GLB 三角形插值铺路。按宽度、纵坡、建筑和水域避让规则推算静态车辆、杆位与跨度。无可用连线的点生成路灯。近处绿化使用 seamlessphoto 颜色掩膜和连通域估计。输出 package/streets 下的 JSON、source/data/streets.json 和 output/route/streets/summary.json。统计中的 metres 是全部道路片段的累计长度，poles 包含独立路灯。
3. project.json 添加 "streets": "source/data/streets.json" 以开启线路包校验。场景入口调用 route-sdk/railway/Streets.ts 的 streets，传入索引、分块目录绝对 URL、轨道 frame 和 2×2 透明树叶图集。每帧用轨道米数调用返回的更新函数。分块编号为里程除以 chunk 向下取整，仅索引内分块生效。参考 Routes/odakyu/source/scene.ts。
4. 可选的 waiting、lines 和 verges 提供局部画面校准，字段顺序见 Routes/odakyu/source/data/streetDetails.ts。高度相对于轨道参考线，waiting 的车道偏移在左行道路取正。局部校准直接在运行时添加，需手动检查和既有模型的间距。只改这份校准时重新运行打包和测试即可。

## 建筑净空、立面与地下区间

轨迹入口导出 envelope(m)，返回左界、右界、相对轨道的最低和最高保护高度。railway/Envelope.ts 的 trackLanes 与渲染器共用股道布局、并线和站台展宽。按米采样生成 work/buildings/envelope.json。发布时对调整落地高度后的建筑做平面凸包与连续净空四边形相交测试，并检查竖向重叠。考虑了站台、站房、高架桥墩、地道和隧道，边界仍是模拟用估值。局部侵入时跳过整栋，凹形轮廓可能被保守排除。

在项目根目录运行，依赖已采集的原始瓦片、清单和地面数据。使用 OPENDGO_PROJECT 切换线路。

```bash
npm run route:pack
# 仅对缺少 wallIndices 且还没有 face-links.json 的旧缓存执行一次
route-sdk/.venv/bin/python route-sdk/route/recover_faces.py
route-sdk/.venv/bin/python route-sdk/route/publish.py
node route-sdk/route/audit.mjs
npm test
npm run build
node route-sdk/check.mjs dist/routes
```

新采集直接记录展开图对应的墙面三角形。旧缓存恢复程序在临时目录重放解码，并验证全部墙面顶点与顺序一致后输出 face-links.json。保持原始 catalog.json 不变。发布时按面读取布局，只在首面采用模型给出的行列数，其他面使用各自的检测结果。聚类中至少两个有效材质标签且同一材质过半时，才允许用它补充缺失材质。扩展墙面 GLB 中 extras.styles 每行包含结束三角形编号（不含）、建筑用途、层数。extras.facades 由面在导出后的三角形编号索引。立面细节在运行时由 railway/Buildings.ts 生成。

当前批次目录由 output/route/current.json 指向。published.json 保存剔除与绑定信息，render-audit.json 在 Node 24 上用实际 GLB 和生成器统计窗户实例。bound 表示直接有 Qwen 布局或材质依据，fallback 仅有其他立面分析参数，unknown 使用基础几何及用途生成，clearance 因净空剔除。profileWindows 只统计带立面参数的三角形上的窗户，不代表每扇窗都经过实测。

railway/Tunnel.ts 的衬砌使用按米连续的纹理坐标。调用 corridor 时提供 concrete 重复纹理及 shield 区间（运行里程米）。仅在非站台、快慢线分层的盾构区间启用单线弧形衬砌，其他地下区间保留矩形结构。修改计划里程后先经线路的 distance 换算。小田急的盾构区间依据上行 POV 估计，未经过工程测量。

## POV 拼图初筛

在根目录运行 `route-sdk/.venv/bin/python route-sdk/route/pov_scout.py Routes/odakyu/source/data/pov-scout.json`。读取项目 video 字段指向的本地文件，不调用模型。每页 ranges 填起始秒、结束秒（不含）、步长秒，crops 填秒数和左右归一化坐标，vertical 为上下归一化坐标。结果保存在 output/route/pov-scout，index.json 将每格对应到视频帧。先看总览，再为重要目标添加局部裁切页。保留已有页名和格子顺序，避免观察记录错位。pov-observations.json 为本次人工复核清单，脚本不覆盖。上行画面左右与下行线路方向相反。建筑中心投影里程与拍摄时列车里程不同，候选需要多帧配准后才能写入场景。

## 街区参数与独立地标

project.json 的 observations 指向线路观测配置。小田急示例在 Routes/odakyu/source/data/pov-observations.json。街区按建筑中心对应的下行里程分配，start 含起点，end 不含终点。palette、accent 为十进制 RGB。shop、balcony、ribbon 为按用途选取的风格权重，属于美术估值。优先应用有效的逐墙分析数据。分区索引写入 GLB 的 extras.styles 第四列，未匹配时为 -1。

每个独立模型对应唯一 frame 和一个需要从普通建筑层排除的 candidate。m 为轨道弧长，x 向行车右侧为正，base 为相对轨道的落地高度。三维模型以地面中心为原点，局部 +Z 朝向轨道，+Y 朝上。width 沿轨道，depth 垂直轨道。placement 为 estimated 表示还没有完成多视图测量。优先级 S 暂时用 SDK 代理。screens 每行为起终里程、侧别、实板高度和透明上屏高度。

场景通过 railway/Landmarks.ts 中的 landmarks 挂载，每帧传入列车里程更新可见范围。修改候选或街区后应同时重建场景及瓦片，避免重复楼体。

```bash
npm run route:pack
route-sdk/.venv/bin/python route-sdk/route/publish.py
node route-sdk/route/audit.mjs
npm test
npm run build
node route-sdk/check.mjs dist/routes
```

使用前一节的拼图索引运行 `route-sdk/.venv/bin/python route-sdk/route/landmark_refs.py`，只给 S 级准备原始帧、裁剪图与坐标说明。输出在 output/route/Astra 内，无需上传原视频。替换后的模型需要重新检查占地、侧别和轨道净空。

## 上行 POV 校正

先安装根目录 npm 依赖、本机 Chrome 和 route-sdk/requirements.txt 中的 Python 依赖。默认使用 route-sdk/.venv/bin/python，可用 PYTHON 指定解释器。项目须已在 OpenDGo 注册，含打包后的 PLATEAU 路线及本地原片。默认项目取自 opendgo.json，可用 OPENDGO_PROJECT 指向其他线路目录。

```bash
npm run route:review
route-sdk/.venv/bin/python route-sdk/route/test_survey.py
```

这条命令会重新打包线路、构建游戏、读取本地建筑目录、提取缺口帧，再启动临时 Vite 预览和本机 Chrome。每幅截图为 640 × 360，关闭游戏 UI。原片保持 16:9 与原始方向。查看线路目录下的 output/route/compare/sim/index.html、pairs.pdf 和 index.json。原片、截图和报告不会打入 Pages。历史对照可在重跑前复制 sim 到另一个目录。若更换原片，应同时更换 output/route/compare 缓存目录。

### 配置和定位

1. 在 project.json 里用 video 指向原片、review 指向校准 JSON、observations 指向场景引用的建筑表，可用 reviewBoxes 指向可见立面框。样例在 Routes/odakyu/source/data/pov-alignment.json 和 pov-boxes.json。当前接口支持恒定帧率、上行里程递减至零。package/route.json 需包含 pov 段，以及与视频相符的 duration、offset 和 metres 文件名。
2. anchors 为按时间递增的 [原片秒数, 实际样条米数]，用站台边、洞口、桥头和道口定位，区间内线性插值。legacy 可拼接已有逐帧里程表。checkpoints 是复查秒数。verticalFov 为垂直角度，pitch 为弧度，height 相对线路参考面。线路模块导出 reviewOffset(m) 返回横向及垂直偏移，并把它附在场景更新函数上。相机与光流共用该轨迹。切换股道还要在场景中添加对应渡线。
3. survey.py 读取 output/buildings/catalog.json 及 output/route/current.json 指向的 catalog.json。默认 binM 为 100 米，radiusM 为 180 米。区段里有 PLATEAU 建筑就保留几何，包括无纹理的建筑。隧道不补建。其余区段从进入缺口的第一帧开始采样，按相邻两站间距选择周期。shortM 默认为 1000 米，短区间每 5 秒，长区间每 10 秒。三个参数均可在 review JSON 里修改。统计依据为建筑中心，空档也可能是河面或空地。
4. 核对 gaps 中的原始帧，框出同一静止立面，避开天空、字幕、列车、树冠和电线。box 为归一化 [左,上,宽,高]，t 为原片秒数。默认与前 0.4 秒的帧做双向 LK 光流，dt 可调。将两帧像素反投影到相机射线，在水平面交会，按线路法向求可见墙面的 faceX。检查 gaps/survey.json 中的内点数、离散度和所在区段。短基线、弱视差、散乱跟踪均不写入。
5. 只有确认可见且落入无数据段的候选才可补建。给相应框增加 approved 为 true 和 site 对象。site 使用 observations.landmarks 同样的 frame、form、priority、section、appearance、side、width、depth、height、floors、base、wall、accent、text 字段。frame 为唯一编号，尺寸和基底为米，颜色为十进制 RGB。无 candidate。脚本用可见墙面和半进深估计建筑中心，不推断背面或楼层。仅 S 级导出给 Astra。场景需使用 SDK 的 landmarks 渲染器，work/buildings 下要有 pack 导出的 review、route 和 envelope JSON。

```bash
# 默认只做诊断。显式 --apply 才会修改已批准且通过净空检查的建筑表
route-sdk/.venv/bin/python route-sdk/route/survey.py --boxes Routes/odakyu/source/data/pov-boxes.json
route-sdk/.venv/bin/python route-sdk/route/survey.py --boxes Routes/odakyu/source/data/pov-boxes.json --apply
npm run route:review
```

复查时先看轨道消失点、站台起止、左右股道和坡度，再看屋顶、墙体及窗格。若同一帧两侧地物都提前出现，先检查锚点和镜头。只有单体有偏差时再改该建筑参数。没有可靠证据的物体留空。脚本不会自动识别所有建筑或独立完成视觉验收。

## POV 时间标定和建筑定位

使用完成的 pov-agent 批次、N02、GSI DEM 与 PLATEAU。以下命令从仓库根目录执行，依赖 ffmpeg 和 SDK Python 环境。采集阶段可用 expand-route.sh start 放到后台，status 检查完成再运行匹配。重跑复用已下载的瓦片和视频灰度缓存。

```bash
export OPENDGO_PROJECT="$PWD/Routes/enoden"
route-sdk/bin/expand-route.sh --radius 120 --no-gsi --qwen 0
route-sdk/.venv/bin/python route-sdk/route/elevation.py --center-only
for stage in pov_motion calibrate match_pov review_matches; do
  route-sdk/.venv/bin/python "route-sdk/route/$stage.py" || break
done
```

线路配置在 project.json、pov.json 和 survey.json。survey.task 指定原始采集目录。stops 按视频顺序填写站名、到停秒、启动秒，视频首尾未知事件用 null。第四项可为没有站号的信号场的线路米数。站号按 N02 线路顺序生成。structures 和 excludeBuildings 为人工复核的视频秒区间。horizontalFovDeg 为估计水平视场角。原始观测和采集配置不会被覆盖。

输出在 output/route/survey。stops.csv 和 alignment.json 用视频秒和 N02 投影米数，停车保持里程不变，站间按平滑光流加权插值。站点采用 N02 车站中心参考位置，暂未测定司机室到停车标偏移。ground-center.json 为地面高程，不能直接用作隧道和桥梁轨面。原始 PLATEAU 高度基准与 DEM 需分别处理，匹配使用水平轮廓和相对楼高。

matches.json 保存每个 ID 的候选及原因。单视角可用前后向光流追踪补充，几何投影考虑行车方向、视角、前景遮挡、层数及用途。bindings.json 只收纳多视角暂配，score 不是概率。placements.geojson 包含候选第一名及暂配对象的包围盒中心，导入前应筛选 status。review.html 可在本地浏览器对照原图与候选立面。图片路径依赖现有输出目录。本流程不会自动把候选材质写入游戏。

## 生成单线可驾驶线路

江之电提供了可直接运行的包。在根目录运行 `npm run dev`，选择江ノ島電鉄線或打开 `/?route=enoden`。本地视频只在选取 POV 对照时使用。已标定线路可以按以下顺序重新生成，必须先有当前项目的地图缓存、标定与匹配结果。

```sh
export OPENDGO_PROJECT=Routes/enoden
route-sdk/.venv/bin/python route-sdk/route/build_local.py
npm run route:pack -- Routes/enoden
npm run route:install -- Routes/enoden
npm test
```

在 layout.json 中填写线路参数。platforms 每项依次为相对司机的站台侧别（左 -1、右 1）、长度、宽度及类型。branches 每项依次为参考站号或信号场名、相对停目起止米数、带符号的股道间距及连接方式。loop 两端接轨，siding 末端设车挡，start 从起点引入。elevationControls、spans 和 limitsByMapM 使用原始 N02 里程，生成时统一转为发车方向的三维弧长。已知长度的结构可在 survey.json 以 lengthM 约束光流里程，entry 则给出视频中实际进入结构的时刻。修改标定后要重跑 calibrate、match_pov、review_matches，再重新制包。

运行端使用 SDK 的 railway/LocalLine.ts 生成线路切片。建筑物使用净空裁切后的水平轮廓与相对楼高。保留的多视角暂配只用于推断立面颜色等线索，其余外观采用程序化生成。信号场按运营停车处理，不列入发车站菜单。对向列车为场景演示，未实现联锁调度。站台宽度、道岔边界、高架高度和限速为模拟参数。

如要生成双列对照，先启动开发服务器，然后将 REVIEW_URL 换成它的地址。图集会生成到项目 output/route/compare/sim/，不会加入发布包。

```sh
export OPENDGO_PROJECT=Routes/enoden
REVIEW_URL=http://127.0.0.1:5199 node route-sdk/route/capture.mjs
route-sdk/.venv/bin/python route-sdk/route/compare.py
```

### 连续帧复核与局部街景

在 survey.json 设置 `jointTracking: true` 后，match_pov.py 会从原始观测重新计算基础排名，对尚未暂配的候选做第二轮跟踪。每条原始观测前后最多跟踪 3 秒，新增视点需与已选相机位置至少相隔 2 米。跨距至少 5 米并通过前三名、投影分差和多视点投票检查后才可暂配。一般要求均分 0.64，至少四视点、首选不变、胜率不低于 80% 且分差至少 0.15 时采用多视点门槛 0.56。matches.json 中 joint 记录此次判定，缺少 score 表示有效视点或基线不足等情况。旧暂配优先占用同帧中的建筑。修改后依次运行 match_pov、review_matches、build_local，再打包安装。

layout.json 中 crossingsByMapM 与 crossingExclusions 配合指定道口。spans.coastWall、terrace 分别表示沿海挡土墙和高台围栏。island 是远景示意的局部 X、Z、半径和高度，单位为米。streetDetails 的位置均为 N02 米数，侧别沿驾驶方向左负右正。junctions 为斑马线位置，cars 为 [位置,侧别]，warnings 为 [位置,侧别,提示文字]，roadExits 为 [位置,分离侧别,道路延伸米数]。frontages 为 [位置,侧别,墙色,篷色,标签,样式]，样式支持 glass、wood、shutter。只选用同侧附近的临街轮廓，外观提示独立于建筑身份统计。

sections 以分组名保存 POV 秒数列表。以下命令使用已安装到开发服务器的线路包，只重拍指定分组。检查原片和模拟器的对齐时，请同时核对停车期间的时间和位置。

```sh
export OPENDGO_PROJECT=Routes/enoden
REVIEW_URL=http://localhost:5199 node route-sdk/route/capture.mjs coastal
route-sdk/.venv/bin/python route-sdk/route/compare.py coastal
```

### 共轨街段样板与逐帧检查

在 layout.json 中设置 `streetDetails.survey` 为 true 并提供 `street_running` 标定区间。首次构建会按共轨区间请求 GSI 正射影像和道路矢量，复用 work/route 缓存。处理时使用双边降噪、局部 ENU 投影、道路中心线和建筑遮罩、HSV 植被提取与树冠间距筛选。地面纹理通过本地 FSRCNN 放大 2 倍，缺模型时回退到双三次插值。输出目录中的 cover-*.png 蓝色为道路、绿色为植被、红色为建筑遮罩。运行包只需生成的 WebP 和 corridor.json。来源说明请随线路保留在 package/sources.txt。

street_bake.py 按左右侧分别对齐观测和 PLATEAU 临街轮廓，按最后可见里程排序，用候选评分、框中心投影和层高偏差估计权重。动态规划允许跳过观测或轮廓，每个轮廓在序列内最多出现一次。street-sequence.json 中 margin 为禁用该对后最优总分的降幅。styleOnly 为 true 时可引入外观参数，人工 frontages 优先，身份绑定仍由 bindings.json 管理。fixtures 每项是 [N02米数,侧别,类型]，支持 post、speed、parking、meter、cones、grove 和 signal。交通灯只作街景展示。

在生成、安装线路包并启动开发服务器后执行下列命令。分组取自 layout.json 的 sections。逐帧分析读取首尾时刻之间的所有视频显示时间戳，按里程表线性插值，需本机安装 FFprobe、Chrome 和 OpenCV。只对无剪辑、时间轴连续的分组运行。

```sh
export OPENDGO_PROJECT=Routes/enoden REVIEW_URL=http://localhost:5199
route-sdk/.venv/bin/python route-sdk/route/test_street.py
node route-sdk/route/capture.mjs koshigoe
route-sdk/.venv/bin/python route-sdk/route/compare.py koshigoe
node route-sdk/route/frame_audit.mjs koshigoe
route-sdk/.venv/bin/python route-sdk/route/frame_audit.py koshigoe
```

output/route/compare/分组名/audit/differences.csv 按秒和行驶米数记录模拟器减去实景的左右绿色占比、边缘密度和下方中央路面颜色差。绿色墙面也会进入绿色统计。pts_error_ms 是解码时间差，无法反映空间标定误差。原片、审查图和中间文件均不进入游戏包。

### LocalLine 正射影像与地表模板

先完成线路标定及 build_local.py。使用单独的 Python 环境进行推理，避免更改 Route SDK 的 GIS 依赖。权重只在制作时使用，游戏不访问模型服务。

```sh
export OPENDGO_PROJECT=Routes/enoden
uv venv --python 3.13 route-sdk/models/sky-env
uv pip install --python route-sdk/models/sky-env/bin/python torch==2.11.0 torchvision==0.26.0 transformers==4.57.6 pillow numpy scipy
route-sdk/models/sky-env/bin/python -c "from huggingface_hub import snapshot_download; snapshot_download('RyanQchiqache/mask2former-large-dlr-skyscapes', revision='5b307fd0d4644d423f6c1f6f03776a58295ed6fb', local_dir='route-sdk/models/skyscapes', allow_patterns=['*.json','model.safetensors','README.md'])"
route-sdk/.venv/bin/python route-sdk/route/ortho.py
PYTORCH_ENABLE_MPS_FALLBACK=1 route-sdk/models/sky-env/bin/python route-sdk/route/segment_aerial.py "$OPENDGO_PROJECT"
route-sdk/.venv/bin/python route-sdk/route/semantic_ground.py
npm run route:pack -- "$OPENDGO_PROJECT"
```

segment_aerial.py 可用 --device cpu，按文件名跳过已有的 work/route/semantic/*.png。更换影像或模型时先移走对应缓存。地表烘焙成功后会写入 baked 标识，后续 build_local.py 自动重烘焙。首轮只在所有影像处理完毕后执行烘焙。线上只发布 nature/land-*.webp 与 corridor.json。车辆资源和 CC0 来源位于 OpenDGo/public/traffic。

SkyScapes 权重的模型卡标注 MIT，训练影像为 13 cm/像素。GSI z17 在江之电约为 1 m/像素，插值不会恢复细节。道路与水域依赖地理院矢量校正，草地及树冠以颜色和局部亮度补判。停车区结合模型与灰度筛选，车位沿轨道局部坐标排列。land 记录按里程、横距、类型存储。vehicle 是车形候选，park 为合成车辆，bay 为空车位，tree 为树冠采样点。均需对照实景复核。

江之电全线与共轨段共用 aerial_color.py。先在 z17 原图按绿色分量、邻域和纹理提取冬季树冠，排除道路、楼体及股道。水系保留地图范围，青蓝色仅用于连续岸线补充或大块开阔水面。面积与邻域阈值按约 1 米像素设置，其他层级需调整。可运行 `route-sdk/.venv/bin/python route-sdk/route/test_aerial.py` 检查基本颜色及排除规则。

semantic_ground.py 用上文的本地 FSRCNN 与 OpenCV contrib 放大两倍，缺失时回退到双三次插值，启动时打印实际方法。放大仅改善地表贴图采样，不能提高实测定位精度。复用已有分割结果时，改动颜色规则后运行 build_local.py 同步刷新共轨段和已启用的全线地表。

#### 住宅区与轨旁补景

semantic_ground.py 的 gardens 会在现有语义图、建筑轮廓和轨道里程上确定可布置的区域。verge 是靠轨绿化带，sapling 是庭院小树，shrub 和 hedge 分别是矮灌木与树篱，fence 是带栏杆的花圃，driveway 是住宅停车位与车辆。这些类型都是合成布景，不能当作测量或标注成果。按 180 米分块固定随机种子，重跑可复用语义分割缓存。更新后请用同一 OPENDGO_PROJECT 执行 test_street.py 检查道口、股道、站台、海侧、隧道等位置约束，再运行 route:pack。

#### 多尺度地表与近景草丛

运行上面的 semantic_ground.py 和 route:pack 即可更新。烘焙会在 corridor.json 中写入 groundDetail 版本 1。打包时同时保留 nature 下的 land-*.webp、mix-*.png 和 chips.png、sward.png、asphalt.png。无 groundDetail 的旧包继续走原来的地表路径。

- detail_maps.py 固定随机种子生成三张 512 × 512 细节图。RG 保存切线空间法线偏移，B 保存颗粒明暗。三张图和每块地表的 RGB 权重图均为线性数据。权重通道依次对应草地、碎石和硬质铺面。
- StreetMaterials.ts 使用沿线米制 UV 叠加法线、粗糙度和明暗细节。地表细节在 16–80 米淡出，道床在 14–70 米淡出。底色仍来自航拍烘焙。道床和共轨道路使用独立材质。
- Understory.ts 按 30 米分组复用两套网格，25–49 米缩小淡出。tuft 是语义地表上的草簇采样点。轨肩、花坛和灌木丛附近的补植由 LocalLine.ts 在加载时生成，属于美术推算。仅在有 groundDetail 标识的线路启用。
- 验证时先运行 test_aerial.py 和 test_street.py，再运行 npm test 和 npm run build。升级 Three.js 时需在浏览器检查 ShaderChunk 插入点、材质切换和车窗视角的斜视闪烁。

#### 离线建筑墙材

build_local.py 调用 walls.py，复用已有的 inventory、bindings 和可选 observations，不调用模型。每个可辨材质的观测 ID 只贡献一次街区统计，按首次可辨时的相机里程分入 250 米区段。明确匹配的房屋优先取标注，其他按建筑用途、高度、区段频率和建筑 ID 确定性选材。

corridor.json 的 walls 与 homes 按索引一一对应。p/s/t/c/w/m 分别为灰泥、横挂板、瓷砖、混凝土、木板、波纹金属。大写表示绑定记录提供材质线索，小写为推断。不要独立重排 homes。nature/walls.png 是线性数据图集，RG 存法线偏移、B 存明暗。Facade.ts 以米为单位沿轮廓展开，屋顶跳过，旧包无 walls 时保留顶点色。更新后运行 route:pack。

#### 窗型与室内视差

build_local.py 在墙材分配后运行 window_styles.py，复用 bindings 中的 windows、已校准的 observations、街道 profiles 与建筑用途。不需要新的权重或影像。corridor.json 中 windows 与 homes 同序，每栋两字符。第一位 p/b/l/v/s/w 分别为推拉、阳台、格窗、窄长、小窗、宽窗。大写表示有直接窗型标注。小写来自沿街风格或按用途和 250 米区段统计推断。第二位 d/f/r/c/- 表示深框、白框、百叶或雨户、窗帘、无特定提示。窗帘开合和室内物件均为布景。

Windows.ts 每区段使用一个实例批次。窗面向外，按真实宽高在局部坐标中计算视线与虚拟室内盒、柜台、窗帘的交点，使用不透明深度测试。24–68 米渐变至基础玻璃。近景窗台、阳台保留几何体。只对轨旁可见面布置窗户，旧线路包可回退至已有立面风格。打包后建议在车窗视角相邻里程检查遮挡、透视和窗帘稳定性。

#### 双向运行和室内陈设

route.json 的 direction 表示递增里程方向，up 为上行，down 为下行（缺省）。反向运行按末站停车标换算里程，镜像区间限速和有时刻数据的运行时分。场景和光照仍使用原始里程。可通过场景导出的 reviewOffset 提供反向股道的横向和垂直偏移。原视频对照保留在线路包默认方向。切换方向会从新起点重新开始，请先存档。

分块建筑可在 route.json 中通过 wallAtlas 指定与墙材同格式的图集。两条线复用 Windows.ts，基于窗户中心和建筑种子选取室内风格、陈设位置、配色和窗帘。音效来自 OpenDGo/public/audio/sources.txt 所列 CC0 录音。
