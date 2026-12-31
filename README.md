# 微光居所 · Lumen House

把一套可以旋转、开灯和拉帘的住宅放进 Home Assistant。Mac 和 iPhone 读同一张卡片，房间、灯位、设备和场景跟随屏幕宽度重新排布。

**[从这里开始](index.html) · [部署顺序](docs/INSTALL.md) · [设备绑定](docs/CONTROLS.md) · [模型与材质](docs/MODEL.md) · [公开前检查](docs/PRIVACY.md)**

![暖白墙面、自然橡木和织物组成的虚构住宅，旁边是客厅灯光控制面板](docs/images/desktop.png)

## 先体验，再连接

解压完整发布包，在 Mac 上用浏览器打开 [dist/demo.html](dist/demo.html)。不用安装服务，也不用登录。试着点一下黄昏、灯泡图层或「餐厨」标签。打开「就餐」会先显示场景说明，确认后只在页面内模拟。刷新即可复原。

在自己的 Home Assistant 中使用时，按以下顺序操作。

1. 备份已有 HA。已有能正常使用的实例可以直接复用。
2. 只将 [lumen-house.js](dist/lumen-house.js) 放进 HA 配置目录下的 `www/lumen-house/`。
3. 进入「设置 → 仪表盘 → 右上角菜单 → 资源」，把 `/local/lumen-house/lumen-house.js?v=1.0.0` 添加为 JavaScript 模块。
4. 新建单卡面板，添加「微光居所」，用[演示配置](examples/card-demo.yaml)验证画面。
5. 在卡片编辑器选择 Home Assistant，按房间绑定，保持只读核对。确认实际位置和功能后，开启所需控制。
6. 用 iPhone 的 HA Companion 或 Safari 打开同一个仪表盘。推荐 [auto.yaml](examples/auto.yaml)，两端只绑定一次。

首次建立 `www` 目录需要安排一次 HA 重启。目录内文件可经 `/local/` 免登录访问。仅将通用模块放在那里，真实映射留在 HA 仪表盘内。详见 [HA 资源注册](https://contributors.home-assistant.io/frontend/custom-ui/resources/)。

## 你会得到什么

| 使用目标 | 打开或使用 | 所需软件 |
| --- | --- | --- |
| 离线体验 | [互动样板间](dist/demo.html) | 现代浏览器，3D 需要 WebGL 2 |
| 连接真实设备 | [HA 卡片模块](dist/lumen-house.js) 与[部署手册](docs/INSTALL.md) | 现有 HA、匹配的设备集成以及浏览器 |
| 分别配置设备 | [Mac](examples/mac.yaml) · [iPhone](examples/iphone.yaml) | HA 仪表盘编辑权限 |
| 改模型 | [独立 GLB](dist/lumen-house.glb) · [程序化模型源码](src/model/) | Blender 可选 |
| 配材质 | [色样手册](dist/materials.html) · [参数表](dist/materials.json) · [纹理](dist/textures/) | 浏览器或三维建模软件 |
| 二次开发 | [构建、测试与打包](CONTRIBUTING.md) | Node.js 22.12 以上及 npm |

## 交互范围

- 示例包含 6 个空间、9 个灯光位置、3 组窗帘、1 个媒体位置和 3 个场景入口。
- 灯位可以绑定单灯或 HA 灯组。色温、亮度、帘布开度和媒体操作按实体实际能力显示。
- 立体、平面、日间、黄昏和夜间可切换。图形加速不可用时保留平面示意图和设备列表。
- 真实控制仅在明确启用后使用当前 HA 会话。指令结果根据 HA 回报显示。超时不重发，停止键可优先处理。
- 公开版使用独立设计的虚构住宅和程序纹理。图上的编号、材质和演示值只用于示例。应用不需要真实 CAD、住址、定位、照片、摄像头数据或硬编码令牌。

<details>
<summary>手机、夜景与材质预览</summary>

<img src="docs/images/mobile.png" width="350" alt="手机单栏界面，包含三维样板间和设备控制">

![手机横屏首屏可以同时看到户型和灯光调节](docs/images/landscape.png)

![夜景预览与窗帘控制](docs/images/night.png)

![十二款主材与参数](docs/images/palette.png)

</details>

## 开发者入口

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm start
```

本机预览仅监听回环地址。安装到 HA 的成品已经打包，无需在 HA、Mac 或手机上额外安装 Node.js。修改后请依照[贡献指南](CONTRIBUTING.md)复查，尤其留意自建模型、图片、提交作者与设备配置。

## 贡献者

[**Codex**](https://github.com/codex) 是 OpenAI 的编程助手，参与开发了 Home Assistant 卡片和 3D 样板间，编写了灯位避让与模拟控制测试，并协助核对公开文件的隐私和完整性。[查看贡献记录与验证方法](CONTRIBUTING.md#贡献记录)。

## 许可

项目原创代码、虚构模型、纹理、图标、插图和说明采用 [MIT 许可](LICENSE)。Three.js 等依赖的声明见 [THIRD_PARTY.md](THIRD_PARTY.md)。本项目独立开发，与 Home Assistant、Apple 及设备厂商无隶属关系。

---

**English quick start**  
Open `dist/demo.html` locally for the offline sample. To connect Home Assistant, install only `dist/lumen-house.js` as a dashboard resource, add `custom:lumen-house-card` in a panel view, then bind entities privately in the editor. Control is off until enabled. The included residence, finishes and data are fictional. Keep private mappings and real floor plans out of public files.

