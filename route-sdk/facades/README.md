# 线路立面工作流

目标是把每个检测结果追溯到原图和深度层。训练后的高斯场与多视角深度是上游输入。默认只读本地推理缓存。浏览器和 GLB 不需要模型服务。

## 运行

从 OdakyuGo 根目录运行。使用现有 Python 3.12 虚拟环境、项目 Node 依赖和本机 Qwen。默认入口禁止缓存缺失时调用模型。--local-qwen 仅允许向配置的本机回环服务请求缺失的图片，结果按图片、提示和模型名的 SHA-256 保存到 Routes/odakyu/work/facade-cache。

```sh
route-sdk/.venv/bin/python route-sdk/facades/run.py
route-sdk/.venv/bin/python route-sdk/facades/run.py --from-stage assemble
route-sdk/.venv/bin/python route-sdk/facades/run.py --job route-sdk/facades/sample.json --scaffold-only
```

换路段请复制 sample.json 并改用单独的 output 目录，首次用 --local-qwen --scaffold-only。相对路径一律相对于项目根目录。重跑会更新指定输出目录中的派生文件。--from-stage infer 复用立面投影，catalog 复用语义结果，assemble 复用窗位和材质判断。首次推理依赖 127.0.0.1 的 oMLX 服务。仅核对缓存时不需要服务。

## 输入契约

- reconstruction 指向已解算的片段目录。trajectory.json 中 f 为像素焦距，poses 为相机到世界的 3×4 矩阵，OpenCV 轴向，主点假定在中心。all/000.jpg 等为等尺寸图像，geometry/dep/0.npy 等为相同裁剪比例的米制相机 Z 深度。仅有深度的帧参与重投影。
- mesh 是同一轨迹下的米制融合网格，X 右、Y 上、前方为负 Z。route 为从零里程起每米一个的项目局部坐标数组，stations 为逐帧里程数组。路线需涵盖片段以及前后余量。cameraHeight 与 trackOffset 为相对轨道参考线的米制偏移。当前单段水平刚体配准仅适合短距离，不能直接套用长线路。
- plateau 是 Routes/odakyu/work/objects/audit.py 产生的纯几何包围盒索引。只读本地数据。候选范围由位置距离和可见高度约束筛选。未确认一致性前不替换楼体。
- 纯自动路径无需 reference。scaffold.glb 按深度面生成保守体块，缺少有效观测处留空。可见顶高仅是下界，默认进深 8 米。每个体块不代表独立建筑。无需自定义站点里程或单栋楼 ID。
- 精修路径的 reference 是上一版的离线场景目录，要求有分组长方体 GLB、轨道与环境模块、远景和资源。assemble.py 的样本适配器约定每组首个盒体是主体、每盒 8 顶点。任意 PLATEAU 三角网格不可直接当这个输入。railway.mjs 复用现有项目沿线设施，发布的查看器面向本项目。未接入游戏主入口。

## 检查与复核

1. extract.py 分段迭代 RANSAC，按深度剔除前景，至少两个视角支持才保留。每窗最多三层，不是像素级全物体分割。
2. infer.py 将局部原片和投影图拼在一起给 Qwen。vision.py 对明暗两种极性做局部阈值、形态学、边缘检测和去重。绿色覆盖过高的层标为遮挡。窗位只是候选，来自原片的反光、阴影和遮挡会造成误差。
3. catalog.py 对比 PLATEAU。landmarks.json 只列待审的面，分流至 plateau_review 或 astra_review。handoff.py 输出本地 landmark-review.zip，不调用 Astra。重复地标仍需人工归并。
4. materials.py 生成平铺颜色、法线、粗糙度和金属度贴图。物理参数来自类目预设，光照未知，不能视为光学测量。binding.json 保存已绑定的窗位和来源。未观测的窗和背面沿用推测结构。
5. verify.py 重新读取 GLB 并检查材质、顶点和绕向。evaluate.py 依赖 Routes/odakyu/output/playwright/frame-{帧号}-{0或1}.png，需先在同机位截取两版画布。对照为同一查看器的上一版几何和新场景，包含设施变化。比较帧没有用于此次深度融合，部分曾用于之前人工观察。SSIM 受配准和光照影响，不能证明几何测量精度。
