# OpenDGo

基于 Three.js 的浏览器铁路驾驶模拟器与制线工具。内置小田急新宿至向丘游园区间，19 站，约 15.9 公里，以及江之电镰仓至藤泽区间，15 站，约 9.9 公里。线路、车辆和运行规则均为模拟。

[在线驾驶](https://clearwavelet.github.io/OpenDGo/) · [操作指南](OpenDGo/README.md) · [制线工具](route-sdk/README.md)

| 部分 | 职责 | 入口 |
|---|---|---|
| [路线 SDK](route-sdk/README.md) | 数据采集、坐标、立面识别、聚类、制线、校验、安装 | route-sdk/bin，npm run route:pack |
| [小田急线路项目](Routes/odakyu/README.md) | 小田急专用数据、建模源码、POV、缓存、生成物 | Routes/odakyu/project.json |
| [车辆](vehicles/odakyu.ts) | 小田急 5000 形、3000 形和江之电 2000 形的车体、驾驶室、客室与编组 | vehicles/odakyu.ts、vehicles/enoden.ts |
| [OpenDGo](OpenDGo/README.md) | 加载已安装的线路包，渲染和模拟 | OpenDGo/src/main.ts |

使用 Node.js 24，在根目录首次运行 `npm ci`，再运行 `npm run dev`。在车票界面选择线路、方面、模式、光照和天气。小田急默认启用增强建筑，用 `?route=odakyu&buildings=base` 对比原有首段建筑。W/S 调档，空格鸣笛，Esc 暂停，C 切换驾驶室与展望，I 进入或离开客室，V 切换车外视角。POV 对照模式保留空格播放与拖动里程条。执行 `npm test` 检查类型、车站与线路资源，`npm run build` 生成可独立通过 HTTP 静态服务使用的 dist。生产包不依赖 Python、模型服务、原始视频或工作区符号链接。

## 新建一条线

在根目录执行以下命令，使用未占用的 ID。

```bash
npm run route:new -- my-line
npm run route:pack -- Routes/my-line
npm run route:install -- Routes/my-line
npm test
npm run dev
```

在页面选择 my-line 或在站点地址后追加 ?route=my-line。编辑 Routes/my-line/package 内的 route.json 和 alignment.json 即可制作纯数据线路。使用 TS 编写程序化场景时，修改源码后需要再次 pack。改标题或增删场景模块后再次 install。安装命令更新 OpenDGo/public/routes/index.json。opendgo.json 单独选择 SDK 默认制线项目。线路的源目录为 Routes/<id>/package，发布地址为站点下的 routes/<id>/。路径区分大小写。

## GitHub Pages

1. 在 GitHub 创建空仓库，将本地 main 推送到该仓库。
2. 在仓库 Settings → Pages → Build and deployment 将 Source 设为 GitHub Actions。
3. 在 Actions → OpenDGo Pages 选择 main 并点击 Run workflow。若首次推送发生在启用 Pages 前，重新运行即可。部署成功后在任务摘要中打开站点链接。

后续推送 main 会自动测试、构建并发布 dist，拉取请求只做验证。站点使用相对路径，支持仓库子目录。更改场景后先运行 `npm run route:pack`，将源码和生成的 package 一并提交。CI 不需要 Python、本地模型或视频。第三方素材说明见 [小田急数据来源](Routes/odakyu/package/plateau/sources.txt)。

## 本地文件

原始视频、work、output、模型权重和虚拟环境保留在本机，需另行备份。克隆仓库可直接运行模拟器，重新做视觉分析需恢复这些输入。只将可公开的运行资源放入 package 和 OpenDGo/public。不要把整个工作区作为站点根目录。
