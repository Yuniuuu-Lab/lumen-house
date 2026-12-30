import { known, spaces } from './plan.js';

const choices = (value, list, defaultValue) => {
  if (value === undefined) return defaultValue;
  if (!list.includes(value)) throw new Error('卡片选项不在支持范围内');
  return value;
};
const validKey = (k) => typeof k === 'string' && known.has(k);
export function validate(input = {}) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('请填写卡片配置');
  const mode = choices(input.mode, ['demo', 'home_assistant'], 'demo');
  const layout = choices(input.layout, ['auto', 'desktop', 'mobile'], 'auto');
  const view = choices(input.view, ['isometric', 'plan'], 'isometric');
  const daylight = choices(input.daylight, ['day', 'evening', 'night'], 'day');
  const room = choices(
    input.room,
    spaces.map((s) => s.key),
    'lounge',
  );
  const controls = choices(input.controls, [false, true], false);
  const locked = input.locked === undefined ? [] : input.locked;
  const raw = input.entities === undefined ? {} : input.entities;
  if (!Array.isArray(locked) || !locked.every(validKey))
    throw new Error('locked 仅接受有效的位置名称列表');
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('entities 需要按位置填写');
  const entities = Object.create(null),
    unique = new Set();
  for (const [key, id] of Object.entries(raw)) {
    if (!validKey(key)) throw new Error('发现未知设备位置，请检查示例中的位置表');
    if (
      typeof id !== 'string' ||
      id.length > 255 ||
      !/^[a-z_]+\.[a-z0-9_]+$/.test(id) ||
      id.split('.')[0] !== known.get(key).kind ||
      id.endsWith('.all') ||
      id.endsWith('.none')
    )
      throw new Error(known.get(key).name + ' 需要一个相符类型的实体');
    if (unique.has(id)) throw new Error('同一实体不能重复分配，请先移除旧位置');
    unique.add(id);
    entities[key] = id;
  }
  if (mode === 'demo' && (unique.size || controls))
    throw new Error('绑定前请先将 mode 设为 home_assistant，演示模式不接受实体或控制授权');
  return Object.freeze({
    mode,
    layout,
    view,
    daylight,
    room,
    controls,
    entities: Object.freeze(entities),
    locked: Object.freeze([...new Set(locked)]),
  });
}

export const defaults = Object.freeze({ type: 'custom:lumen-house-card', mode: 'demo', layout: 'auto' });
export const safeCurtain = (attributes) =>
  ['curtain', 'blind', 'shade'].includes(attributes?.device_class);
export const connected = (hass) =>
  !!hass?.states && hass.connected !== false && hass.connection?.connected !== false;
export const allowed = (cfg, key) =>
  cfg.mode === 'home_assistant' &&
  cfg.controls === true &&
  !!cfg.entities[key] &&
  !cfg.locked.includes(key);
