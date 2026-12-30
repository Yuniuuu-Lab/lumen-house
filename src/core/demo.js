import { known } from './plan.js';
import { interpret } from './states.js';

const start = {
  ceiling: [true, 72, 3000],
  reading: [true, 58, 2700],
  pendant: [true, 65, 3500],
  counter: [false, 70, 3500],
  pillow: [true, 45, 2700],
  rest: [false, 85, 3300],
  desk: [false, 80, 4000],
  mirror: [false, 90, 3700],
  tree: [true, 52, 3000],
};
const fabric = { linen: 72, drape: 62, shade: 45 };

export function sample() {
  const data = {};
  for (const [key, { kind }] of known) {
    let raw;
    if (kind === 'light') {
      const [on, level, kelvin] = start[key];
      raw = {
        state: on ? 'on' : 'off',
        attributes: {
          supported_color_modes: ['color_temp'],
          min_color_temp_kelvin: 2200,
          max_color_temp_kelvin: 6500,
          brightness: Math.round((level * 255) / 100),
          color_temp_kelvin: kelvin,
        },
      };
    } else if (kind === 'cover') {
      raw = {
        state: 'open',
        attributes: {
          device_class: key === 'shade' ? 'shade' : 'curtain',
          supported_features: 15,
          current_position: fabric[key],
        },
      };
    } else if (kind === 'media_player') {
      raw = { state: 'paused', attributes: { supported_features: 16393, is_volume_muted: false } };
    } else raw = { state: 'unknown' };
    data[key] = interpret(kind, raw, true);
  }
  return data;
}

export function simulate(state, key, op, value) {
  const s = state[key];
  if (!s?.ops?.includes(op)) return;
  const switchLight = (k, on) => {
    Object.assign(state[k], {
      on,
      status: on ? '开启' : '关闭',
      ops: on ? ['off', 'level', 'kelvin'] : ['on'],
    });
  };
  const position = (p) =>
    Object.assign(s, { position: p, travel: p ? 'open' : 'closed', status: p ? '已打开' : '已关闭' });
  switch (op) {
    case 'on':
    case 'off':
      switchLight(key, op === 'on');
      break;
    case 'level':
    case 'kelvin':
      s[op] = value;
      break;
    case 'open':
      position(100);
      break;
    case 'close':
      position(0);
      break;
    case 'position':
      position(value);
      break;
    case 'play':
    case 'pause':
      s.playing = op === 'play';
      s.status = s.playing ? '播放中' : '已暂停';
      s.ops[0] = s.playing ? 'pause' : 'play';
      break;
    case 'mute':
    case 'unmute':
      s.muted = op === 'mute';
      s.ops[1] = s.muted ? 'unmute' : 'mute';
      break;
    case 'run':
      if (key === 'soft')
        for (const k of ['ceiling', 'reading']) {
          switchLight(k, true);
          Object.assign(state[k], { level: 70, kelvin: 2700 });
        }
      if (key === 'meal') for (const k of ['counter', 'pendant']) state[k].kelvin = 2700;
      if (key === 'focus') {
        switchLight('desk', true);
        state.desk.kelvin = 4000;
      }
      break;
  }
}
