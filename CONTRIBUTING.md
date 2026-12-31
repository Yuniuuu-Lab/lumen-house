# 构建、测试与本地发布

[项目入口](README.md) · [部署顺序](docs/INSTALL.md) · [模型调整](docs/MODEL.md) · [隐私检查](docs/PRIVACY.md)

## 本地运行

直接使用发布包时可以跳过构建。开发使用 Node.js 22.12 或更高版本和随附的 npm。环境示例为 Node.js 26，依赖版本固定在 `package-lock.json`。

在项目根目录运行以下命令。首次安装需要访问 npm 源或使用已准备好的离线缓存。

```sh
npm ci --ignore-scripts --no-audit --no-fund
npm run check
npm start
```

在本机浏览器打开 [预览页](http://127.0.0.1:4173/)。按 Ctrl+C 停止服务。服务只接受回环请求，只返回演示 HTML。浏览器也可直接打开 `dist/demo.html`。不需要本地 HA、云端密钥或真实设备。

| 命令 | 用途 |
| --- | --- |
| `npm run build` | 由源码生成独立卡片、演示、GLB、纹理和材质手册 |
| `npm test` | 运行 Node 测试，需要已生成的 `dist` |
| `npm run audit:files` | 检查列出的公开文件、二进制元数据、依赖来源与许可声明 |
| `npm run check` | 顺序执行构建、测试、公开文件检查 |
| `npm run seal` | 人工批准文件后，重新记录各文件的 SHA-256。该命令更新 `PUBLIC.sha256` |
| `npm run release` | 重新验证，逐字节对照批准过的摘要，生成本地 ZIP 和校验文件 |

`package.json` 的 `private` 属性防止误发到 npm。许可范围见 [LICENSE](LICENSE)。所有命令都不包含上传、推送、HA 安装或设备调用步骤。

## 结构

- [src/core](src/core/) 定义位置、配置白名单、演示数据、状态解释和受限动作。增加一种操作时，先扩展能力校验和单元测试。
- [src/model](src/model/) 生成原创建筑、家具、灯光与程序纹理。
- [src/view](src/view/) 负责相机、手势、点位避让、界面与平面备用图。
- [src/card.js](src/card.js) 实现 HA 自定义卡片，[src/editor.js](src/editor.js) 提供可视化绑定。参阅 [HA 自定义卡片](https://contributors.home-assistant.io/frontend/custom-ui/card/) 和 [hass 前端对象](https://contributors.home-assistant.io/frontend/reference/hass-object/)。
- [tools](tools/) 提供打包、模型导出和隐私检查。生成物由构建脚本重建，不在 `dist` 内手工改代码。

## 可选浏览器测试

需要 Python 3、Playwright 和 WebKit、Chromium 两个测试浏览器。请使用独立虚拟环境。下面的下载只用于开发测试。

```sh
python3 -m venv .venv
.venv/bin/python -m pip install playwright
.venv/bin/python -m playwright install webkit chromium
.venv/bin/python tests/browser.py
```

若已有 Chrome，可添加 `--chrome` 使用独立的临时浏览器配置。`--engine webkit` 或 `--engine chromium` 可限定引擎。测试页面始终使用离线上下文。模拟 HA 请求由测试代码在内存中接收，不能操作真实设备。

检查包含 1440 × 960、1140 × 760、852 × 393、430 × 932、390 × 844 和 320 × 640 六种尺寸。每个浏览器另跑无 WebGL 平面模式和模拟 HA 两组。测试检查目标尺寸、遮挡、灯位与房间、触控、场景确认、权限、停止键、断线与资源清理。加入 `--matrix` 还会在 35 种尺寸、两种布局与两种图层下验证触控面积和标记避让，两种引擎合计 280 个组合。浏览器模拟不能替代真实手机、厂商集成和电机行程验收。

## 贡献记录

[Codex](https://github.com/codex)（OpenAI 编程助手）参与了以下工作。复查这些改动时，使用仓库自带的虚构户型和模拟数据即可。

| 贡献 | 从哪里看 | 怎样验证 |
| --- | --- | --- |
| 3D 样板间与手机灯位 | [模型](src/model/house.js) · [标记避让](src/view/pins.js) | 运行 [浏览器测试](tests/browser.py) 的 `--matrix` 模式，检查小屏下按钮的触控面积和遮挡 |
| Home Assistant 控制与状态反馈 | [指令处理](src/core/actions.js) | [控制测试](tests/actions.test.mjs) 模拟请求已被接受、设备却没有回报位置的情况，检查超时后不会自动重发 |
| 发布前的隐私检查 | [公开文件检查](tools/check.mjs) | [隐私测试](tests/privacy.test.mjs) 检查未批准的路径、图片附加信息和疑似凭据能否被拦截 |

提交贡献时，请注明改动范围和复现步骤。涉及户型或设备故障时，用示例房间与虚构设备复现问题，不要附上自家的实体清单、截图或日志。

## 更新与审核

1. 只在虚构示例上开发。新增公开文件时，将相对路径同时加入 `tools/files.mjs` 和 `.gitignore` 中的精确例外。目录默认排除新文件。任何真实映射、照片、录屏和原始日志都不应进仓库。
2. 同步版本号、锁文件、资源地址与说明。运行 `npm run check` 和可选浏览器测试。对照 [隐私检查表](docs/PRIVACY.md)，人工查看所有变更，尤其是模型、图片和新增依赖。
3. 只有确认这些字节可公开之后才运行 `npm run seal`。检查 `PUBLIC.sha256` 的差异。版本、运行时或压缩库变化可能使输出不同。摘要不符时先查原因，不能用重新记录摘要来跳过审查。
4. 运行 `npm run release`。输出位于 `release/`。已有同名且内容不同的归档不会被覆盖。ZIP 中没有 Git 历史、依赖目录、用户文件权限、扩展属性或原文件时间。
5. 在新目录验证压缩包和文件摘要。以下命令使用首个版本号，其他版本相应替换。

```sh
cd release
shasum -a 256 -c lumen-house-1.0.0.zip.sha256
unzip lumen-house-1.0.0.zip
cd lumen-house-1.0.0
shasum -a 256 -c PUBLIC.sha256
npm ci --ignore-scripts --no-audit --no-fund
npm run check
```

## 对外发布

将核对过的压缩包解压到空白目录。若要在代码托管平台开源，使用全新仓库，在本机复核提交作者、邮箱和全部暂存文件。先本地检查，再由项目维护者决定公开范围。公开后可把带版本号的归档与校验文件作为发行附件。提交反馈时只给出版本、浏览器、虚构复现步骤和预期结果。

