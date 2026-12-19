# OpenDGo

模拟器运行时只读取安装清单和线路、车辆资源。独立运行可在此目录安装 npm 依赖并执行 npm run dev。当前工作区已共用根目录依赖。开发和构建时保留同级 vehicles、Routes 目录及注册线路的 package。只需运行时可直接托管构建后的 dist。

## 线路包 v1

public/routes/index.json 中 default 为默认线路 ID，routes 列表中每项包含 id、title 和可选 scene 布尔值。切换线路会重新载入页面，释放上一条线的 WebGL 资源。路由参数为 ?route=线路ID。

每个 ../Routes/线路ID/package/route.json 包含 version 1、id、title、stations、speed、cameraHeight、alignment。stations 至少两项，含 code、name 和从零点开始沿行车方向递增的 m。limits 按里程递增排列，每项为 [起始米数, 限速 km/h]，缺省时用 speed。cameraHeight 为相对轨迹的驾驶视点高度。alignment 指向局部米制 [X,Y,Z] 控制点数组，由 CatmullRomCurve3 按弧长行驶。可选字段如下。

- gauge 给出轨距（米），用于无自制铁轨的基础线路。
- models 为相对路径 GLB 列表，统一使用线路局部坐标。
- tiles 和 enhancedTiles 指向本地 3D Tiles 清单，defaultBuildings 可设为 local。?buildings=local 和 ?buildings=base 可覆盖线路默认选择。
- credit、sources、lighting、pov 控制署名、来源、光照过渡和参考视频。字段类型见 src/Route.ts。
- 安装清单显式启用 scene 时会执行该包的 scene.js。该模块具有页面脚本权限，仅安装可信来源。普通 JSON 线路无需编写该模块。

## 驾驶

工作区根目录执行 npm run dev。在车票界面选择行程，手动驾驶时以 N 档静止起步。W / ↑ 向 P4 调档，S / ↓ 向 EB 调档。切换双柄后 W/S 加减牵引，↑/↓ 缓解或加深制动。制动优先。E 紧急制动，空格鸣笛，Esc 暂停，C 切换驾驶室与无遮挡展望，V 切换车外视角，I 进入或离开客室。游览模式的左窗和右窗视角位于首车座位。客室与车外视角不会自动接管手动驾驶，建议在游览模式体验。切换车型会重载行程。P 打开或退出 POV 对照。距停目 300 米内显示蓝色菱形标。POV 对照保留空格播放和左右键逐帧。

各站停车以 stations.m 为停目。进入 150 m 后出现距离尺，制动停车在 ±5 m 内算成功。每站 100 分，按停车偏差、时刻偏差和超速扣分。模拟到站时间按站距与区间限速生成，提前到达会等待至应到后 8 秒。关门后手动重新牵引。越标未满 10 m 时自行停车。越标达到 10 m 触发 EB，停稳后按 R 或点击提示以最高 5 km/h 自动倒车对标，也可在紧急制动后按 Enter 重试。提前停在 5 m 范围外时继续向前对标。右上角齿轮展开操作菜单。底部时刻表可左右拖动，松开 8 秒后恢复跟随。终点显示总分。

信号按本车与停目的距离切换，Y 与 YY 分别限制到 55 与 35 km/h，线路限速更低时取较低值。R 表示停车。以 HUD 和随下一站更新的动态灯为准，场景中原有装饰信号不参与逻辑。这是单车游戏规则，不对应实车闭塞或真实时刻表。

## 车辆接口

内置 ?vehicle=5000 或 ?vehicle=3000，分别采用 10 辆和 8 辆模拟编组，共用动力学。外观由 ../vehicles/odakyu.ts 生成。其他 ?vehicle=车辆ID 加载 public/vehicles/车辆ID/model.glb。模型单位米，Y 向上，+Z 为车辆前方，原点在钢轨顶面中心。

## 选择发车站和存档

打开右上角齿轮，选择发车站并点击「从此站出发」。除终点外的所有车站均可选择。新行程从该站的模拟发车时刻开始，积分清零。「重开」回到本次选择的起点。

「保存进度」会覆盖当前线路和车型的一个浏览器 Cookie 存档，保留 180 天。「读取存档」恢复驾驶状态后先暂停，点击继续或按 Esc 接管。换浏览器、换域名和清除 Cookie 后无法读取原存档。存档不跨设备同步。
