import { known } from './plan.js';
import { connected, allowed } from './config.js';
import { interpret } from './states.js';

const inRange = (n, a, b) => Number.isInteger(n) && n >= a && n <= b;
const reject = () => {
  throw new Error('当前操作不可用，请先核对绑定和状态');
};

// Resolve the entity and its advertised capabilities again at the moment of dispatch.
export function prepare(cfg, hass, key, op, value) {
  if (
    !known.has(key) ||
    !connected(hass) ||
    !allowed(cfg, key) ||
    typeof hass.callService !== 'function'
  )
    reject();
  const id = cfg.entities[key],
    domain = known.get(key).kind;
  const before = interpret(domain, hass.states[id], true);
  if (!before.ops.includes(op)) reject();
  const target = { entity_id: id },
    data = {};
  let service;
  switch (op) {
    case 'on':
      service = 'turn_on';
      break;
    case 'off':
      service = 'turn_off';
      break;
    case 'level':
      if (!inRange(value, 1, 100)) reject();
      data.brightness_pct = value;
      service = 'turn_on';
      break;
    case 'kelvin':
      if (!inRange(value, before.min, before.max)) reject();
      data.color_temp_kelvin = value;
      service = 'turn_on';
      break;
    case 'open':
      service = 'open_cover';
      break;
    case 'stop':
      service = 'stop_cover';
      break;
    case 'close':
      service = 'close_cover';
      break;
    case 'position':
      if (!inRange(value, 0, 100)) reject();
      data.position = value;
      service = 'set_cover_position';
      break;
    case 'play':
      service = 'media_play';
      break;
    case 'pause':
      service = 'media_pause';
      break;
    case 'mute':
    case 'unmute':
      data.is_volume_muted = op === 'mute';
      service = 'volume_mute';
      break;
    case 'run':
      if (value !== true) reject();
      service = 'turn_on';
      break;
    default:
      reject();
  }
  return { key, op, value, domain, data, target, service, before };
}

// An acknowledgement is not a movement sensor. Only accept a matching changed HA value.
export function observed({ op, value, before }, s) {
  if (!s?.available || s.assumed) return false;
  switch (op) {
    case 'on':
    case 'off':
      return s.on !== before.on && s.on === (op === 'on');
    case 'level':
      return s.on && s.level !== null && before.level !== s.level && Math.abs(s.level - value) <= 1;
    case 'kelvin':
      return s.on && s.kelvin !== null && before.kelvin !== s.kelvin && Math.abs(s.kelvin - value) <= 50;
    case 'open':
    case 'close':
    case 'position': {
      const target = op === 'position' ? value : op === 'open' ? 100 : 0;
      if (s.position !== null)
        return s.position !== before.position && Math.abs(s.position - target) <= 1;
      return (
        op !== 'position' &&
        s.travel !== before.travel &&
        s.travel === (op === 'open' ? 'open' : 'closed')
      );
    }
    case 'stop':
      return ['opening', 'closing'].includes(before.travel) && ['open', 'closed'].includes(s.travel);
    case 'pause':
    case 'play':
      return s.playback !== before.playback && s.playback === (op === 'play' ? 'playing' : 'paused');
    case 'mute':
    case 'unmute':
      return s.muted !== before.muted && s.muted === (op === 'mute');
    default:
      return false;
  }
}

export class Requests {
  constructor(notify, timers = globalThis) {
    this.notify = notify;
    this.active = new Map();
    this.timers = timers;
  }
  cancel(key) {
    const p = this.active.get(key);
    if (p) this.timers.clearTimeout(p.timer);
    this.active.delete(key);
  }
  close() {
    for (const key of this.active.keys()) this.cancel(key);
  }
  has(key) {
    return this.active.has(key);
  }
  settle(p, message) {
    if (this.active.get(p.key) !== p) return;
    this.cancel(p.key);
    this.notify(p.key, message);
  }
  sync(state) {
    for (const p of this.active.values()) {
      if (observed(p, state[p.key])) this.settle(p, 'HA 已回报新状态');
    }
  }
  send(cfg, hass, key, op, value) {
    if (this.has(key) && op !== 'stop') return false;
    let p;
    try {
      p = prepare(cfg, hass, key, op, value);
    } catch {
      this.notify(key, '请检查权限、绑定或状态');
      return false;
    }
    this.cancel(key);
    this.active.set(key, p);
    p.timer = this.timers.setTimeout(
      () => this.settle(p, '未确认结果，请先核实设备'),
      p.domain === 'cover' ? 35000 : 12000,
    );
    this.notify(key, '等待 HA 回报…');
    const failed = () => this.settle(p, '请求失败，请先核实设备');
    try {
      Promise.resolve(hass.callService(p.domain, p.service, p.data, p.target, false)).then(() => {
        if (this.active.get(key) !== p) return;
        if (op === 'run') this.settle(p, 'HA 已接收场景，请核实设备');
        else this.notify(key, 'HA 已接收，等待状态…');
      }, failed);
    } catch {
      failed();
    }
    return true;
  }
}
