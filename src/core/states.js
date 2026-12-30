import { known } from './plan.js';
import { allowed, connected, safeCurtain } from './config.js';

const valid = (n, min, max) =>
  typeof n === 'number' && Number.isFinite(n) && n >= min && n <= max ? Math.round(n) : null;
const bits = (attr) =>
  Number.isInteger(attr.supported_features) && attr.supported_features > 0 ? attr.supported_features : 0;
const stateNames = {
  on: '开启',
  off: '关闭',
  open: '已打开',
  closed: '已关闭',
  opening: '打开中',
  closing: '关闭中',
  playing: '播放中',
  paused: '已暂停',
  idle: '空闲',
  buffering: '缓冲中',
  standby: '待机',
};
const lightModes = ['color_temp', 'brightness', 'hs', 'rgb', 'rgbw', 'rgbww', 'xy', 'white'];
function blocked(status) {
  return { available: false, status, ops: [] };
}

// Deliberately copy only what the control needs. No raw attributes or histories in the UI.
export function interpret(kind, entity, writable) {
  if (!entity) return blocked('未找到');
  const { state } = entity,
    a = entity.attributes || {};
  if (state === 'unavailable') return blocked('不可用');
  if (!state || (state === 'unknown' && kind !== 'scene')) return blocked('状态未知');
  const s = {
    available: true,
    assumed: a.assumed_state === true,
    status: stateNames[state],
    ops: [],
    readOnly: !writable,
  };
  const add = (op, ok = true) => {
    if (writable && ok) s.ops.push(op);
  };
  if (kind === 'light') {
    if (!['on', 'off'].includes(state)) return blocked('状态未知');
    s.on = state === 'on';
    const modes = Array.isArray(a.supported_color_modes) ? a.supported_color_modes : [];
    s.dimmable = modes.some((v) => lightModes.includes(v));
    s.level =
      s.dimmable && valid(a.brightness, 0, 255) !== null ? Math.round(a.brightness / 2.55) : null;
    s.min = valid(a.min_color_temp_kelvin, 500, 30000);
    s.max = valid(a.max_color_temp_kelvin, 500, 30000);
    s.tunable = modes.includes('color_temp') && s.min !== null && s.max !== null && s.min < s.max;
    s.kelvin = s.tunable ? valid(a.color_temp_kelvin, s.min, s.max) : null;
    add(s.on ? 'off' : 'on');
    add('level', s.dimmable && s.on);
    add('kelvin', s.tunable && s.on);
  } else if (kind === 'cover') {
    if (!safeCurtain(a)) return blocked('请核对窗帘类型');
    if (!['open', 'closed', 'opening', 'closing'].includes(state)) return blocked('状态未知');
    s.position = valid(a.current_position, 0, 100);
    s.travel = state;
    const f = bits(a);
    s.adjustable = !!(f & 4) && s.position !== null;
    add('open', f & 1);
    add('close', f & 2);
    add('stop', f & 8);
    add('position', s.adjustable);
  } else if (kind === 'media_player') {
    if (!['playing', 'paused', 'idle', 'buffering', 'off', 'standby', 'on'].includes(state))
      return blocked('状态未知');
    const f = bits(a);
    s.playback = state;
    s.playing = state === 'playing';
    s.muted = typeof a.is_volume_muted === 'boolean' ? a.is_volume_muted : null;
    add(s.playing ? 'pause' : 'play', s.playing ? f & 1 : f & 16384);
    add(s.muted ? 'unmute' : 'mute', s.muted !== null && f & 8);
  } else if (kind === 'scene') {
    s.status = '已绑定';
    add('run');
  } else return blocked('类型不支持');
  return s;
}
export function readHome(cfg, hass) {
  const state = {};
  for (const [key, d] of known) {
    const id = cfg.entities[key];
    state[key] = !id
      ? blocked('未绑定')
      : !connected(hass)
        ? blocked('未连接')
        : interpret(
            d.kind,
            hass.states[id],
            allowed(cfg, key) && typeof hass.callService === 'function',
          );
  }
  return state;
}

export function describe(s, kind) {
  if (!s?.available) return s?.status || '未绑定';
  let text = s.status;
  if (kind === 'light' && s.on && s.level !== null) text = s.level + '%';
  if (kind === 'cover' && s.position !== null)
    text = (['opening', 'closing'].includes(s.travel) ? s.status : '开度') + ' ' + s.position + '%';
  if (kind === 'media_player' && s.muted) text += ' · 静音';
  if (s.assumed) text += ' · 估算';
  return text;
}
