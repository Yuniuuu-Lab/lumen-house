# 模型与材质

[离线色样](../dist/materials.html) · [材质参数](../dist/materials.json) · [GLB 模型](../dist/lumen-house.glb) · [原始纹理](../dist/textures/)

![暖白、橡木、浅石、金属与织物的配色参考](images/palette.png)

## 设计语言

用暖白灰泥和浅木地板铺底，在餐厨、浴室用浅灰石材，胡桃木柜体和香槟金属压住明度。沙发、织毯和起伏的帘布使用细织纹。少量鼠尾草绿、焦糖色和灰蓝玻璃拉开层次。日间看材质，黄昏看暖光层次，夜间看局部照明。

住宅采用完全虚构的六区布局。建模用米作单位，以 XZ 为地面，Y 轴朝上。墙体和玻璃按剖切展示缩短，方便从上方看到家具。样板间主轮廓约 10.4 × 8.55 米，属于视觉设计示例，不能作为施工或现场复原依据。

## 两种使用方式

### 直接编辑 GLB

1. 将 `dist/lumen-house.glb` 导入支持 glTF 2.0 的软件。在 Blender 中使用「文件 → 导入 → glTF 2.0」。[Blender glTF 说明](https://docs.blender.org/manual/en/3.0/addons/import_export/scene_gltf2.html)
2. 由材质名定位表面。模型内嵌所有 PNG，单独移动 GLB 无需重连贴图。玻璃和纱帘使用透明混合。三组帘布分别保留可缩放的部件与局部原点。
3. 在材质预览模式或自行布光后比较。静态资产不包含网页光照、交互标签、实时状态或动态光斑。不同的环境光和色彩管理会影响结果。
4. 静态几何按表面合批，便于实时展示。要移动某件家具，优先在源码中调整该家具的坐标和朝向。需要在 Blender 内逐件改造时，可先按松散部件分离相关网格。

发布版 GLB 含 58,016 个三角面、55 个网格和 4 张嵌入式程序纹理。参数表包含 46 款基础表面。GLB 只导出实际使用的材质，并为灯光另外建立独立发光材质，所以材质实例数会不同。

### 让卡片和模型一起变化

HA 模块在本地用程序模型生成三维场景。它不读取外部 GLB。单独替换 GLB 不会改变控制面板。若要两者一致，修改源码后运行 `npm run check`，重新生成卡片、HTML、色表、模型和纹理。

| 要改的内容 | 对应文件 |
| --- | --- |
| 色盘、粗糙度、金属度、透明度与纹理算法 | [materials.js](../src/model/materials.js) |
| 门窗、墙体、地面、帘布与露台 | [structure.js](../src/model/structure.js) |
| 客厅、餐厨、书房、卧室与浴室 | [lounge.js](../src/model/lounge.js) · [kitchen.js](../src/model/kitchen.js) · [rooms.js](../src/model/rooms.js) |
| 家具细节与基本几何构件 | [details.js](../src/model/details.js) · [kit.js](../src/model/kit.js) |
| 房间范围、图标、设备类型与灯位锚点 | [plan.js](../src/core/plan.js) |
| 光线、相机包围范围和交互 | [viewer.js](../src/view/viewer.js) |
| 无 WebGL 时使用的平面图、点位坐标变换 | [graphics.js](../src/view/graphics.js) · [pins.js](../src/view/pins.js) |
| GLB 和独立纹理的导出 | [model.mjs](../tools/model.mjs) |

## 保持同款观感

`library` 每条记录按「基色、粗糙度、金属度、纹理名、不透明度」排列。基色使用 sRGB，粗糙度、金属度和不透明度在 0 到 1 之间。举例来说，自然橡木的基色是 `#c5a38b`，粗糙度 0.65，金属度 0。模型会将程序纹理与基色相乘。单独打开纹理时看到浅灰图样是正常现象。

| 纹理 | 边长 | 用途 |
| --- | --- | --- |
| [boards.png](../dist/textures/boards.png) | 512 px | 木地板分缝、木结和明暗变化 |
| [grain.png](../dist/textures/grain.png) | 256 px | 柜体、护墙与格栅的纵向木纹 |
| [stone.png](../dist/textures/stone.png) | 512 px | 轻微石脉、矿点与拼缝 |
| [weave.png](../dist/textures/weave.png) | 256 px | 织毯、亚麻与纱帘 |

## 修改布局时的核对顺序

1. 从一份独立的私有工作副本开始。先改墙体、开口和家具，再改 `spaces` 的选区边界与 `pin`。若轮廓尺寸变化，还要调整相机包围范围、平面备用图和坐标变换。
2. 每盏参与视觉联动的灯在模型中必须有同键的 `glow`，帘布需要对应的 `curtain`。新增位置时同步修改模拟数据、示例、测试与房间表。
3. 使用不同宽度的浏览器核对标记位置、开合方向、控制对象和三种光照。若改变素材数量，需要同步更新模型校验。
4. 实际住宅的几何、朝向、摆设和窗位都可能识别家庭。自定真实户型属于私有资产。不能通过 `www` 分发真实模型或把它编入公开模块。保留公开样板间最简单。若需要私有建模部署，应先建立受认证、已验证的独立资源访问方案。

![蓝灰环境光与局部暖光](images/night.png)

