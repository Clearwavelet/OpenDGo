# 路线 SDK

## 两种制作方式

纯数据线路参照 ../Routes/sdk-check。只需要项目 ID、线路包清单和 XYZ 控制点。OpenDGo 按 gauge 创建基础轨道，并能加载本地 GLB。可通过项目 source/scene.ts 定制场景，参照小田急工程。自定义模块导出 setAssetBase 和 mount(scene)，后者返回每帧按里程调用的更新函数。pack.mjs 使用宿主 Three.js 和 mergeGeometries，场景应通过传入的资源根路径取文件。仅安装自己审核过的场景代码。pack 编译 track 时会执行项目源码。

日本地理数据制线使用 N02、PLATEAU 与 GSI。为每条线独立填写 project.json，可参考 ../Routes/odakyu/project.json。operator、line 是 N02 精确名称，first、last 是该线两端车站，terminal 是项目终点，startPoint 顺序为经度、纬度，origin 是 ENU 原点，verticalOffset 是需自行校准的高程修正。extensionStartKm 决定从何处续建，新线路从 0 开始。expectedStations 用于检查全线站数。当前自动寻路假定单一连通主线，环线、分岔和局部区间需要单独校验。水平轨迹不提供实测纵坡。地理数据分析产物应经过高程、净空与轨道检查后再加入可驾驶包。

## 命令与环境

在仓库根目录执行。默认项目取自 opendgo.json，可在 shell 设置 OPENDGO_PROJECT 为项目绝对路径。Python 环境为 route-sdk/.venv，可通过 OPENDGO_PYTHON 指向另一个解释器。依赖见 requirements.txt。共享权重存放于 models，可通过 OPENDGO_MODELS 改写。视觉服务仅连接本机 127.0.0.1:11434。工作缓存和结果写入所选项目的 work 和 output。

- ./scripts/expand-route.sh --plan-only 检查线路、车站及索引。start、status、log 用于后台下载，详见 [扩展流程](route/README.md)。
- ./scripts/analyze-line.sh --limit 0 使用已有缓存重新导出建筑。--no-publish 关闭增强 GLB 写入。该流程需要项目 track、原始和几何版两组同名分块。详见 [立面流程](buildings/README.md)。
- ./scripts/analyze-pov.sh 按项目 video 文件运行视觉分析。详见 [视频分析](facades/LINE.md)。facades 下的历史 106 米标定实验还需要对应的相机和参考数据。
- npm run route:pack -- Routes/项目ID 打包。npm run route:install -- Routes/项目ID 注册。npm test 校验所有已安装线路。

坐标转换器 geo/CoordinateSystem.ts 接受自定义 WGS84 原点。局部世界单位为米，X 向东，Y 向上，Z 向南。N02 的二维 route.json 仅为 XZ，不能直接作为三维控制点。

## 三维线路工具

- railway/Alignment.ts 支持接续已有轨道、平面高斯平滑、抛物线竖曲线及测线里程到三维弧长换算。轨道模块可导出 stations、tunnels 供 pack.mjs 更新清单。
- railway/Corridor.ts 按 200 m 分块生成四股道、股道分合、高架、挡墙、箱形隧道、站台、接触网和地形，释放视距外实例。接收线路端的区间、站台、材质和高程配置。
- route/elevation.py 从 GSI 标高瓦片按线路抽取横断面。route/profile.mjs 比较地图标高与模拟基准线。route/publish.py 按当前采集任务导出扩展建筑，要求已经打包延长后的轨道，目标使用现有局部 ENU 的轴对齐 3D Tiles 和非压缩 GLB。示例见 [小田急数据与精度说明](../Routes/odakyu/README.md)。

## 使用 WorkBuddy 分批分析前面展望

[视觉任务指令](route/WORKBUDDY.md) 可直接交给有视觉与本地文件访问能力的 WorkBuddy 会话。脚本本身不联网。由客户端处理的图像可能送往其云端。线路目录配置参考 [江之电](../Routes/enoden/pov.json)，独立于本地 Qwen 流程。

在仓库根目录运行 `route-sdk/.venv/bin/python route-sdk/route/pov_agent.py Routes/enoden next`。动作有 next、submit、status、export。每次提交原子保存一批，重复 next 继续未完成批次。普通采样默认 5 秒，复杂场景附近补采，短于采样间隔且未在基础帧出现的事件可能遗漏。以固定帧率视频为准。start 与 end 是含端点的整数秒，null 取最后完整秒。修改视频、方向或采样配置会分开保存任务。anchors 可后补为多个 [视频秒,线路米] 对，按时间递增。补好后 export 即可重新插值，无需重新标注。未覆盖区间保留空值。结果仅为视觉观测，后续还需匹配地理数据和生成场景。

[WorkBuddy 省额度指令](route/WORKBUDDY_FAST.md) 支持 compact 简写和跨帧引用。pov.json 的 grid 可取 2、3、4，每批分别为 4、9、16 帧，默认 2。改 grid 后重新 next，不改变任务编号和已提交记录。~ 只表示相邻缩略图近似，须肉眼核对信号和局部变化。简写复制的记录带 copied_from，不能当作独立观察。原有 rows 格式继续可用。
