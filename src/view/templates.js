import { icon } from './icons.js';
import { flat, vignette } from './graphics.js';
import { spaces, devices, scenes } from '../core/plan.js';
import { describe } from '../core/states.js';

const pressed = (b) => (b ? 'true' : 'false');
const disabled = (b) => (b ? ' disabled' : '');
const tool = (op, name, symbol, text = '') =>
  `<button type="button" data-do="${op}" title="${name}" aria-label="${name}">${icon(symbol)}${text}</button>`;
export function frame(cfg) {
  const demo = cfg.mode === 'demo';
  return `<div class="outer ${cfg.layout}" lang="zh-CN">
    <main class="shell">
      <header>
        <div class="logo">${icon('brand', 28)}</div>
        <div class="mast"><h1>微光居所</h1><span lang="en">LUMEN HOUSE</span></div>
        <div class="spacer"></div>
        <span class="total"></span>
        <span class="mode" role="status"></span>
        ${tool('help', '操作说明', 'help')}
      </header>
      <div class="panels">
        <section class="stage" aria-label="互动户型">
          <div class="toolbar">
            <nav class="seg" aria-label="视角">${tool('isometric', '立体视角', 'isometric', '<span>立体</span>')}${tool('plan', '俯视平面', 'plan', '<span>平面</span>')}</nav>
            <nav class="seg" aria-label="环境预览">${tool('day', '日间预览', 'day')}${tool('evening', '黄昏预览', 'sunset')}${tool('night', '夜间预览', 'night')}</nav>
          </div>
          <div class="viewport">
            <canvas aria-label="三维住宅，点房间切换，拖动旋转，双指缩放"></canvas>
            <div class="fallback" hidden>${flat}</div>
            <div class="pins">
            ${spaces.map((r) => `<button type="button" class="pin area" hidden data-room="${r.key}" aria-label="切换到${r.name}"><span><i></i>${r.name}</span></button>`).join('')}
            ${devices
              .filter((d) => d.kind === 'light')
              .map(
                (d) =>
                  `<button type="button" class="pin dot" hidden data-bulb="${d.key}" aria-label="查看${d.name}"><span>${icon(d.symbol, 18)}</span></button>`,
              )
              .join('')}
            </div>
          </div>
          <div class="hud">
            <nav class="seg layers" aria-label="图层">${tool('areas', '显示房间名', 'tag')}${tool('bulbs', '查看灯位', 'bulb')}${tool('clean', '隐藏标记', 'see')}</nav>
            <span class="guide">拖动旋转 · 双指缩放</span>
            <nav class="seg zoom" aria-label="缩放">${tool('minus', '缩小', 'minus')}${tool('reset', '恢复全景', 'reset')}${tool('plus', '放大', 'plus')}</nav>
          </div>
        </section>
        <aside aria-label="房间控制">
          <nav class="rooms" aria-label="切换房间">
            ${spaces.map((s) => `<button type="button" data-room="${s.key}">${icon(s.symbol, 19)}${s.name}</button>`).join('')}
          </nav>
          <div class="room-head"><h2></h2><span class="summary"></span><div class="spacer"></div>${tool('focus', '聚焦当前房间', 'focus')}</div>
          <div class="units"></div>
        </aside>
        <section class="scenes" aria-label="场景">
          ${scenes
            .map(
              (s) => `<button type="button" class="scene ${s.key}" data-scene="${s.key}">
              ${vignette(s.key)}<strong>${s.name}${icon('right', 16)}</strong><small>${demo ? s.hint : ''}</small>
            </button>`,
            )
            .join('')}
        </section>
      </div>
      <footer><span class="explain">${demo ? '虚构样板间 · 操作仅在本页模拟' : '状态来自 HA · 请以设备实际动作为准'}</span> <span>光照预览不控制设备</span></footer>
      <div role="status" aria-live="polite" class="toast" hidden></div>
      <dialog aria-labelledby="lumen-dialog-title"><div class="dialog-content"></div></dialog>
    </main>
  </div>`;
}

function slider(d, s, op, busy) {
  const names = { level: '亮度', kelvin: '色温', position: '开度' };
  const temp = op === 'kelvin';
  const min = temp ? s.min : op === 'level' ? 1 : 0,
    max = temp ? s.max : 100;
  const value = s[op],
    suffix = temp ? ' K' : '%';
  const off = !s.ops.includes(op) || busy;
  return `<label class="adjust ${op}">
    <span>${icon(temp ? 'temp' : op === 'level' ? 'day' : 'curtain', 16)}${names[op]}</span>
    <output>${value === null ? '未回报' : value + suffix}</output>
    <input type="range" aria-label="${d.name}${names[op]}" data-key="${d.key}" data-change="${op}"
      min="${min}" max="${max}" step="1" value="${value ?? Math.round((min + max) / 2)}"
      class="${value === null ? 'missing' : ''}" style="--amount:${value === null ? 0 : Math.max(0, ((value - min) / (max - min)) * 100)}%"${disabled(off)}>
  </label>`;
}

export function row(d, s, expanded, busy) {
  const light = d.kind === 'light',
    cover = d.kind === 'cover',
    lit = light && s.on;
  const expandable = s.available && (light ? s.tunable || s.dimmable : true);
  const badge = s.readOnly ? ' · 只读' : '';
  const can = (op) => s.ops.includes(op) && (!busy || op === 'stop');
  const id = `data-key="${d.key}"`;
  const act = (op, name, symbol) =>
    `<button type="button" ${id} data-op="${op}" aria-label="${d.name}${name}"${disabled(!can(op))}>${icon(symbol, 17)}${name}</button>`;
  const detail = expandable && expanded;
  const label = `<span class="glyph">${icon(d.symbol, 21)}</span><span class="unit-name"><b>${d.name}</b>
     <small>${busy ? '等待 HA 回报…' : describe(s, d.kind) + badge}</small></span>`;
  const toggle = s.on ? 'off' : 'on';
  return `<article class="unit${lit ? ' lit' : ''}${detail ? ' expanded' : ''}" data-unit="${d.key}">
    <div class="line">
      ${expandable ? `<button type="button" class="choose" data-select="${d.key}" aria-expanded="${pressed(detail)}">${label}${icon('down', 16)}</button>` : `<div class="choose">${label}</div>`}
      ${light && s.available ? `<button type="button" class="switch" role="switch" aria-checked="${pressed(lit)}" aria-label="${d.name}电源" ${id} data-op="${toggle}"${disabled(!can(toggle))}><span></span></button>` : ''}
      ${!light && s.available && s.readOnly ? icon('lock', 17) : ''}
    </div>
    ${
      detail
        ? `<div class="detail">${
            light
              ? s.on
                ? (s.dimmable ? slider(d, s, 'level', busy) : '') +
                  (s.tunable ? slider(d, s, 'kelvin', busy) : '')
                : '<small>开灯后可调节灯光</small>'
              : cover
                ? `<div class="actions">${act('open', '打开', 'open')}${act('stop', '停止', 'stop')}${act('close', '关闭', 'shut')}</div>
      ${s.adjustable ? slider(d, s, 'position', busy) : '<small>设备未提供开度调节或位置回报</small>'}`
                : `<div class="actions">${s.playing ? act('pause', '暂停', 'pause') : act('play', '播放', 'play')}
      ${s.muted ? act('unmute', '取消静音', 'unmute') : act('mute', '静音', 'mute')}</div>`
          }
      ${!s.readOnly && s.ops.length === 0 ? '<small>设备未提供支持的操作</small>' : ''}
    </div>`
        : ''
    }
  </article>`;
}

export function guidance(demo, fallback) {
  return `<h2>使用指南</h2>
    <p>${demo ? '这里是虚构样板间。所有开关和调节仅在内存中演示，刷新即可复原。' : '此卡使用当前 HA 登录与权限。请核对房间、实际实体和已绑定场景的动作，未绑定或锁定的设备不能操作。'}</p>
    <ul>
    <li>${fallback ? '当前设备使用平面图，可通过下方房间按钮切换。' : '拖动可旋转，双指或加减按钮可缩放。放大后拖动可平移，点准星恢复全景。'}</li>
    <li>房间标签用于选房。点灯泡图层可选灯位，再用电源键开关。点设备名展开调节，滑块松手时提交。</li>
    <li>日间、黄昏和夜间只改变模型光线。杯盏、日落和台灯插图用于选择场景。</li>
    <li>${demo ? '演示窗帘即时到位。就餐场景仅调整餐厨色温，保留灯光开关和亮度。' : 'HA 的回报可能是估算值。若窗帘未动，请先核对设备，不要连续重试。'}</li>
    </ul>
    <button type="button" data-do="cancel" class="primary">知道了</button>`;
}
