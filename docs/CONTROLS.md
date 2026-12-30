# 房间、设备与场景

[部署手册](INSTALL.md) · [完整示例](../examples/mapping.yaml) · [交互源代码](../src/card.js)

每个位置用人能读懂的固定名称标记，例如 `ceiling`。绑定时只在 HA 卡片编辑器里选择自己有权访问的实体。运行界面采用样板间的通用名称。自定义位置或显示名可修改 [plan.js](../src/core/plan.js) 后在独立的私有副本构建。

## 常用操作

| 操作 | Mac | 手机 |
| --- | --- | --- |
| 旋转 | 原始缩放下拖动画布 | 在画布上单指拖动 |
| 缩放与平移 | 加减键、按住修饰键滚轮，放大后拖动 | 双指捏合，放大后拖动 |
| 恢复全景 | 右下角准星 | 点准星 |
| 查看一个房间 | 点房间标签或房间列表，点房间标题旁的聚焦键 | 点房间标签或下方房间按钮 |
| 只看模型 | 左下角眼睛图标 | 同左 |
| 选择灯位 | 切到灯泡图层再选灯，使用设备行的电源键 | 选灯后在下方开关或调节 |
| 调节 | 点设备名展开，拖动滑块，松开提交 | 同左，页面可从模型外侧滚动 |
| 切换日夜 | 点击太阳、日落或月亮，只改变视觉效果 | 同左 |
| 场景 | 点击插画，阅读说明后确认 | 同左 |

键盘可以用 Tab 聚焦房间列表、按钮和滑块，方向键可调节滑块。图形模式提供单独的房间按钮，设备操作不依赖手势。旋转或缩放可能使部分标签移出画面，房间列表仍然可用。

## 推荐的最小配置

下面是只读起点。直接在 HA 编辑器选择实体就能完成绑定。

```yaml
type: custom:lumen-house-card
mode: home_assistant
layout: auto
controls: false
entities: {}
locked: []
```

| 参数 | 可选值 | 默认值 |
| --- | --- | --- |
| `mode` | `demo` 或 `home_assistant` | `demo` |
| `layout` | `auto`、`desktop`、`mobile` | `auto` |
| `view` | `isometric` 或 `plan` | `isometric` |
| `daylight` | `day`、`evening`、`night` | `day` |
| `room` | 下表任一房间键 | `lounge` |
| `controls` | YAML 布尔值 `true` 或 `false` | `false` |
| `entities` | 位置到单个实体的映射，单个 HA 灯组也视为一个实体 | 空映射 |
| `locked` | 需保持只读的位置键列表 | 空列表 |

演示模式拒绝配置真实实体或授权控制。实体必须与位置的类型一致，且不能重复、使用通配符或填多个目标。切换运行方式会关闭控制。要回到演示，可新建演示卡，保留原卡配置。

## 位置表

| 空间 | 灯光 `light` | 帘类 `cover` | 媒体 `media_player` |
| --- | --- | --- | --- |
| 客厅 `lounge` | `ceiling` 主灯、`reading` 落地灯 | `linen` 纱帘 | `screen` 影音 |
| 餐厨 `dining` | `pendant` 吊灯、`counter` 灯带 | — | — |
| 卧室 `suite` | `pillow` 床头灯、`rest` 主灯 | `drape` 遮光帘 | — |
| 书房 `studio` | `desk` 工作灯 | `shade` 卷帘 | — |
| 浴室 `bath` | `mirror` 镜前灯 | — | — |
| 露台 `garden` | `tree` 地灯 | — | — |

同一个手机和 Mac 共用卡片时，位置只需映射一次。按房间拆分组之前，先确认 HA 灯组与厂商灯组的成员。不同 ID 也可能指向同一盏灯，卡片无法推断所有厂商组成员。

### 灯光

开关分别调用 `light.turn_on`、`light.turn_off`。在灯已开启且支持时才提供 1–100% 的亮度设置。色温使用 `color_temp_kelvin`，按设备回报的上下限调节，支持开关的普通灯不会被当成可调色温灯。亮度和色温各自提交，只传改变的参数。参见 [HA 灯光动作](https://www.home-assistant.io/actions/light.turn_on/) 与[灯光属性](https://contributors.home-assistant.io/core/entities/light/)。

### 帘类

仅接受设备类别 `curtain`、`blind` 和 `shade`，无明确类别或属于门、闸的实体不会出现在可选窗帘中。卡片读取 `supported_features`，按能力提供 `open_cover`、`stop_cover`、`close_cover` 和 `set_cover_position`。开度 0% 表示闭合，100% 表示全开。未回报精确位置时不画虚构开度，也不提供百分比调节。参见 [HA 帘类实体](https://contributors.home-assistant.io/core/entities/cover/)。

### 媒体与场景

媒体仅支持设备明确提供的播放、暂停和静音操作。电视投屏实体的反馈不代表整机电源状态。参见 [HA 媒体播放器](https://www.home-assistant.io/integrations/media_player/)。

| 场景键 | 演示效果 | HA 实际行为 |
| --- | --- | --- |
| `soft` 温馨 | 客厅两灯开启，2700 K、70% | 运行绑定的场景 |
| `meal` 就餐 | 餐厨两灯设为 2700 K，原开关和亮度不变 | 运行绑定的场景 |
| `focus` 阅读 | 开启工作灯，4000 K | 运行绑定的场景 |

真实模式要求绑定审核过的 `scene` 实体。确认后只发送一次 `scene.turn_on`。演示参数不会自动写入你的 HA。HA 场景可能同时控制多个设备，请在 HA 中先核对动作，特别是灯组和其他自动化的联动。仅绑定符合用途的灯光场景。参考 [HA 场景](https://www.home-assistant.io/integrations/scene/)。

**锁定的位置只限制本卡对该位置的直接命令。** 一个已绑定场景仍可能影响其中的设备。请同时锁定未核实的场景。限制其他账号或别的界面访问时，应使用 HA 端的权限机制。

## 状态与指令结果

- 「HA 只读」表示可查看已绑定实体。「HA 控制」表示至少有一个位置允许发送请求，仍需服务器授权。
- 「HA 已接收」表示服务请求获回应。「HA 已回报新状态」需要观察到与目标匹配的变化。估算状态会加标记，不能单独确认到位。
- 灯光、媒体和场景最多等待约 12 秒，帘类最多约 35 秒。未确认时保留最后一次 HA 显示，不自动重发。帘类在设备支持时可优先发停止。
- 同一时段也可能有人在使用遥控器、厂商应用或其他控制器。界面无法仅靠状态变化判断实际动作由谁触发，最终以现场观察为准。
- 切换仪表盘、刷新或离开页面会清除待确认提示，不能撤回已向服务器提交的动作。

