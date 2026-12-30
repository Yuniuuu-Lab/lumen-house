# 部署手册

[返回项目](../README.md) · [绑定设备](CONTROLS.md) · [隐私边界](PRIVACY.md)

**推荐方案是一个 Home Assistant 实例、一张自适应卡片、Mac 和 iPhone 两个入口。** 给家里已有的 HA 增加一个独立仪表盘即可。演示图、GLB 和材质表只供本地查看，实际安装只需一个通用 JS 文件。

## 先选需要的软件

| 想做什么 | 必需 | 可选 |
| --- | --- | --- |
| Mac 本机预览 | Safari 或 Chromium 内核浏览器 | 无需 HA、Node.js、账号 |
| 控制家中设备 | 可登录的 Home Assistant、相关设备集成、写入 HA 配置目录的途径、管理仪表盘的权限 | HA OS 的 Samba share 等文件工具 |
| Mac 作为 HA 主机 | 对于下述新装路径，使用 Apple 芯片 Mac、macOS 14.5 以上、HA 安装器、UTM 和 HA OS | 已有 HA 跳过这一行 |
| iPhone 使用 | Safari 或 Home Assistant Companion，手机能够访问同一实例 | 添加到主屏幕 |
| 编辑模型 | 支持 glTF 2.0 的三维软件，例如 Blender | 只改程序模型可用文本编辑器 |
| 修改并重新编译 | Node.js 22.12 或更高、npm | Git、可选的 Playwright 浏览器测试环境 |

建议使用当前稳定版浏览器并启用图形加速。立体渲染需要 WebGL 2。浏览器失去图形上下文后会显示平面图。项目不依赖 HACS、远程 CDN、额外的设备网关或专门的 iOS 签名证书。个别设备自身可能仍需要厂商网关、账号或网络服务。

## 第 1 步 · 在 Mac 上试用

1. 将完整发布包解压到普通文件夹。打开 `index.html`，选择「进入样板间」，或直接用 Safari 打开 `dist/demo.html`。
2. 点任一房间，选一个灯位后调节亮度。切换到夜景，确认看到暖色光照。
3. 顶部应显示「离线演示」。操作只改变本页内存，刷新后复原。
4. 打开 `dist/materials.html` 可查看材质。`dist/lumen-house.glb` 是单独可编辑的三维资产。

## 第 2 步 · 确认唯一使用的 HA 实例

### 已经有 HA

打开当前能正常控制设备的仪表盘，记录它在个人书签内的位置。在「设置 → 系统 → 备份」创建并确认可用的备份，妥善保存恢复材料。只需在这个实例继续。参见 [HA 备份说明](https://www.home-assistant.io/common-tasks/general/backups/)。

### 需要从 Mac 新建

1. 先看 [HA 官方 macOS 安装指南](https://www.home-assistant.io/installation/macos/)。Apple 芯片设备可由官方安装器引导安装 UTM、创建并启动 HA OS。Intel Mac 可作为客户端，另选官方支持的主机。
2. 对于新装，官方向导给出的通用起点是 4 个虚拟 CPU、4 GB 内存和 32 GB 磁盘。优先用稳定的局域网连接。桥接网络要能在家中网络获得地址。
3. 等实例完成初始化，在浏览器中打开安装器显示的入口，创建自己的管理员并设置备份。作为主机时须保证 Mac 和虚拟机在需要服务时保持运行。
4. 给用户日常使用的账号配置合适权限。手机与 Mac 共用同一个实例。浏览器能显示登录页只说明页面可达，还要确认目标设备能在这个实例中正常回报。

## 第 3 步 · 先让设备出现在 HA

- 在「设置 → 设备与服务」完成所需集成。已有设备无需重复配对。先核实房间、设备类型和原生操作，再把它们放到图上。
- 米家用户可参考小米维护的 [Xiaomi Home 集成](https://github.com/XiaoMi/ha_xiaomi_home)。登录由官方授权流程完成。卡片本身不保存厂商凭据。实际支持范围由型号、地区、网关和集成决定。
- 多盏灯统一控制时可以直接绑定原灯组，或在 HA 中创建[灯光组](https://www.home-assistant.io/integrations/group/)。避免同时绑定灯组与它的成员。
- 对还没识别出的设备留空。只使用控制卡的演示功能时，可先跳过本步。

## 第 4 步 · 安装通用模块

1. 找到 HA 配置目录，即 `configuration.yaml` 所在目录。HA OS 常见路径为 `/config`。已有受信任的文件管理方式时直接复用。
2. 如需在 Mac 上传文件，HA OS 可选官方 [Samba share](https://www.home-assistant.io/common-tasks/os/#installing-and-using-the-samba-share-app)。在受信任的内网按说明配置独立凭据。Mac 访达中按 `⌘K`，连接自己的 HA 文件共享，打开 `config`。不再使用共享时可停用它。
3. 在配置目录内创建 `www/lumen-house/`，只复制 `dist/lumen-house.js` 到该目录。若主机原本没有 `www`，先安排一次可中断的维护时间重启 HA。已有该目录时，添加本模块通常只需刷新资源。
4. 在「设置 → 仪表盘 → 右上角菜单 → 资源 → 添加资源」选择 **JavaScript 模块**。填入下面的相对路径。

```text
/local/lumen-house/lumen-house.js?v=1.0.0
```

5. 保存，刷新 Mac 浏览器。确认只有一个对应资源条目。若资源由 YAML 管理，用 [resources.yaml](../examples/resources.yaml) 作为合并参考，保留原资源，再按官方文档重新加载资源。两种方式选一种。

**公开目录的边界**　HA 对 `www` 下的静态文件不执行登录校验。能访问该入口的人有可能直接下载它们。只放通用模块，禁止放真实户型、映射、导出的仪表盘、备份、令牌、截图或配对码。参考 [资源注册](https://contributors.home-assistant.io/frontend/custom-ui/resources/) 和 [HA 静态文件说明](https://www.home-assistant.io/integrations/http/#hosting-files)。

## 第 5 步 · 新建面板

1. 在「设置 → 仪表盘 → 添加仪表盘」从空白开始，取一个不含地址的名称。打开该仪表盘并编辑视图，将类型选为「面板」。
2. 添加一张「微光居所 · Lumen House」卡片。如果没看到卡片选择器，用「手动」粘贴下面三行。面板视图只放这一张卡。
3. 保存，确认六个区域和控制面板均可见。参考 [仪表盘](https://www.home-assistant.io/dashboards/dashboards/) 与 [单卡面板](https://www.home-assistant.io/dashboards/panel/)。

```yaml
type: custom:lumen-house-card
mode: demo
layout: auto
```

需要整份仪表盘原始配置时，使用 [dashboard.yaml](../examples/dashboard.yaml)。它包含 `views`，只能用于新建空白仪表盘的原始配置编辑器。单张卡片编辑器用 [card-demo.yaml](../examples/card-demo.yaml) 即可。

## 第 6 步 · 先读后控

编辑卡片，运行方式选择「Home Assistant」。保持「允许本卡发出真实控制指令」关闭。按房间展开列表，在下拉菜单里给每个位置选择对应实体。先选一个容易观察的灯光位置即可。

| 情况 | 采用的卡片配置 | 适合的用法 |
| --- | --- | --- |
| 一套绑定，两端同步 | [auto.yaml](../examples/auto.yaml) | 推荐。随卡片可用宽度重排 |
| 独立 Mac 视图 | [mac.yaml](../examples/mac.yaml) | 宽屏优先，窄窗口自动降为单栏 |
| 独立手机视图 | [iphone.yaml](../examples/iphone.yaml) | 竖屏单栏，足够宽的手机横屏并排显示户型与控制 |
| 查全部位置的写法 | [mapping.yaml](../examples/mapping.yaml) | 虚构占位符，不可直接当实际绑定 |

保存并核对状态，确认实际房间、灯组关系、控制能力和场景内容后再启用。保留未核实位置的锁定开关。多张独立卡片各自保存映射，修改时需要同步。完整说明见[设备绑定](CONTROLS.md)。

## 第 7 步 · 让 iPhone 打开同一页

- **使用 Safari**　手机接入可信局域网或已配置的专网。打开自己的 HA 入口并登录，选择刚创建的仪表盘。在分享菜单中选择「添加到主屏幕」，需要时打开「作为网页 App 打开」。[Apple 操作说明](https://support.apple.com/zh-cn/guide/iphone/iphea86e5236/ios)
- **使用官方应用**　安装 Home Assistant Companion，选择现有服务器，或手动输入自己的 HA 入口。登录后打开相同仪表盘，查看顶部的运行模式。[Companion 连接说明](https://companion.home-assistant.io/docs/getting_started/)
- **在外使用**　优先复用已验证的 VPN 或受支持的安全远程访问。先验证手机上的 HA 原生页面能打开，再测试卡片。保持管理界面、文件共享和本机预览端口在私网内。[HA 远程访问](https://www.home-assistant.io/docs/configuration/remote/) · [安全配置](https://www.home-assistant.io/docs/configuration/securing/)

手机端是响应式 HA 页面。iOS 文件预览器可能不执行 HTML 内的脚本，推荐通过 HA 打开。Mac 上 `npm start` 的预览服务只接受本机请求。Apple「家庭」是另一个入口，可另行选择 [HomeKit Bridge](https://www.home-assistant.io/integrations/homekit/)，这个 3D 仪表盘仍由 HA 提供。安装卡片不需要重置现有桥或重新配对。

![横屏示例，户型与灯光控制并排显示](images/landscape.png)

## 第 8 步 · 验收与回退

| 检查 | 通过标准 |
| --- | --- |
| 模块 | 演示里可切换立体与平面，两个入口都能看到同一张卡 |
| 只读 | 已绑定的状态随 HA 更新，锁定和未绑定的设备不能直接控制 |
| 灯 | 确认现场适合操作后，先试一盏，实际位置、HA 回报、两端显示均一致 |
| 窗帘 | 仅在有人观察且行程安全时测试。核实帘布确有动作，避免把遥控器动作归因给本次指令 |
| 场景 | 先在 HA 检查动作范围，卡片二次确认后才发出请求 |
| 远程 | 使用移动网络和已授权的远程连接复核。公开包不填写任何自家地址 |

升级前保留上一版通用模块与私有仪表盘配置。替换模块后将原资源 URL 的 `v` 改为新版本，刷新两个客户端。回退时可先关闭卡片控制，再恢复旧模块和原资源版本。完全移除时只移去本卡、对应的单条资源和通用 JS 文件，保留原有设备、集成和桥接。

## 常见现象

| 现象 | 优先检查 |
| --- | --- |
| 显示「离线演示」 | 在 HA 里切换运行方式。单独打开 demo 只能体验 |
| 提示自定义元素不存在 | 文件路径、模块类型、创建 `www` 后是否重启、版本参数、重复资源与浏览器缓存 |
| 只出现平面图 | 尝试开启图形加速、关闭多余图形页面并刷新。平面和设备列表仍可使用 |
| 「未绑定」「未找到」或「HA 未连接」 | 依次核对绑定、实体是否存在、当前用户是否有权读取以及 HA 连接 |
| 可见但不能操作 | 全局控制开关、位置锁定、支持能力、当前状态和权限 |
| 指令发出但现场无变化 | 回到原生设备页核对实体和现场反馈。停止连续尝试，检查电机、网关、位置映射和集成 |

