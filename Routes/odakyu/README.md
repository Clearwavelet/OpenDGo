# 小田急小田原線　新宿 → 向ヶ丘遊園

可驾驶下行预览覆盖 19 站，三维弧长约 15.889 km。默认匀速预览，到终点自动暂停。Page Down / Page Up 跳到下一站或上一站，空格暂停或继续。POV 逐帧同步仍限于新宿附近原有标定段。

## 数据与精度

- source/data/short-route.json、short-stations.json 由国土数値情報 N02 计算。平面里程 15,891.8 m，平滑和引入纵坡后由 SDK 按三维弧长换算各站位置。
- source/data/ground.json 为国土地理院 DEM5A 数据，缺值使用 DEM10B。每行依次为平面里程、中线横向偏移 −80、−40、−20、0、20、40、80 米处的地表标高。地表不能直接作为桥面、隧道或轨顶。
- 前 3.706 km 保留早期轨迹及手工场景。新增区间的纵断面控制点、轨距以外的股道间距、站台形式、明挖及覆盖区间见 source/data/extension.ts。数值为制作估算，尚缺运营方实测纵断面。蓝线基准面上方约 0.93 m 为轨顶。
- 参考 [工程纵断图第 5 页](https://www.gaisokkyo.jp/doromanage/wp-content/uploads/2020/07/32_007_Tokyo_Odakyu.pdf#page=5) 和 [JRTT 工程介绍](https://www.jrtt.go.jp/corporate/public_relations/magazine/asset/no57.pdf#page=27)。代代木上原至梅丘按上层缓行线建模。内侧急行线仅示意高程分离，未做可独立驾驶的下层线路。
- 上行视频按反向次序抽帧。5090–5180 秒对照向丘游园、登户和跨河段，5280–5330 秒对照成城学园前，5580–5754 秒对照梅丘方向洞口、地下段和东京都东北泽站出口。视频中的下北泽圆形急行隧道未直接套用到缓行线。
- package/extension 是两个 tileset 共用的扩展建筑，仅保留几何与派生参数。建筑净空初筛使用包围盒，不保证逐栋准确。无展开立面的区间采用推断外观。原始视频、work、output 仅保存在本地，旧段立面重算需要 output/OdakyuGo-Offline/site/plateau。

## 复现流程

从仓库根目录执行。运行模拟器只需要 npm 依赖及已打包的 package。

1. 已有 N02 和地形源数据时，可直接运行 `npm run route:pack` 刷新场景和线路清单，然后 `npm test`。
2. 重新取数时，先用 `./scripts/expand-route.sh --plan-only` 计算平面路线，再用 `route-sdk/.venv/bin/python route-sdk/route/elevation.py` 抽取地形。检查 output/route 下的 short-route.json、short-stations.json、ground.json 后复制至 source/data，再校准控制点并重新打包。不要在分析任务运行时替换数据。
3. `./scripts/expand-route.sh start` 继续建筑分析，`./scripts/expand-route.sh status` 看进度。project.json 中 skipSurfaceM 只跳过隧道核心区地表。缓存与输出按区间、半径和排除范围隔离。使用 --include-underground 可包含地下段地表。
4. 当前扩展任务产出 inventory.json 后可用 `route-sdk/.venv/bin/python route-sdk/route/publish.py` 导出建筑。它会修改线路包内的地形和两个 tileset。catalog.json 完成后再次执行可带入本批 Qwen 结果。发布前检查 output/route/current.json 的区间。
5. `node route-sdk/route/profile.mjs` 输出 output/route/profile.svg。使用 `npm run build` 和 `node route-sdk/check.mjs dist/routes` 校验静态交付包。

## 航拍地面

两套建筑清单引用同一组 package/ground 离线地面，沿线采集范围约为两侧各 240 米，跳过深埋隧道中部。新地面以 GSI 正射影像和 DEM 为基础，旧版 terrain.glb 留作源数据参考，运行清单不再引用。近轨道区域为防止遮挡做了高度修正。

参照 [SDK 正射影像流程](../../route-sdk/route/README.md) 重新制作。地图轮廓与不同年份影像可能有偏移，source/data/planting.json 中的树冠为识别候选。output/route/ground/compare.jpg 左侧是普通插值、右侧是加工结果。新增建筑筛选结果保存在当前任务的 published.json。
