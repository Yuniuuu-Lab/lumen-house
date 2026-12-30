// A fictional apartment designed for this repository. Units are metres.
// Anchors are view controls. They do not contain entity IDs or network details.
export const spaces = [
  { key: 'lounge', name: '客厅', symbol: 'sofa', pin: [2.6, 0.53, 5.21], bounds: [0, 3.42, 5.96, 7.2] },
  { key: 'dining', name: '餐厨', symbol: 'fork', pin: [2.53, 0.83, 1.99], bounds: [0, 0, 5.45, 3.42] },
  { key: 'suite', name: '卧室', symbol: 'bed', pin: [8.45, 0.66, 5.25], bounds: [6, 3.32, 10.4, 7.2] },
  {
    key: 'studio',
    name: '书房',
    symbol: 'book',
    pin: [9.05, 0.71, 1.52],
    bounds: [7.62, 0, 10.4, 3.28],
  },
  { key: 'bath', name: '浴室', symbol: 'bath', pin: [6.56, 0.6, 1.57], bounds: [5.48, 0, 7.6, 3.28] },
  {
    key: 'garden',
    name: '露台',
    symbol: 'leaf',
    pin: [3.18, 0.4, 7.9],
    bounds: [0.35, 7.2, 5.92, 8.55],
  },
];
export const devices = [
  // [key, zone, control, accessible name, icon, model anchor]
  ['ceiling', 'lounge', 'light', '客厅主灯', 'bulb', [2.75, 0.92, 5.15]],
  ['reading', 'lounge', 'light', '落地灯', 'floor', [4.98, 1.15, 6.46]],
  ['linen', 'lounge', 'cover', '纱帘', 'curtain', [3.25, 0.82, 7.08]],
  ['screen', 'lounge', 'media_player', '影音', 'tv', [0.32, 0.85, 4.9]],
  ['pendant', 'dining', 'light', '餐桌吊灯', 'pendant', [2.43, 1.38, 2.29]],
  ['counter', 'dining', 'light', '橱柜灯带', 'strip', [3.53, 1.11, 0.32]],
  ['pillow', 'suite', 'light', '床头灯', 'floor', [9.95, 0.75, 4.1]],
  ['rest', 'suite', 'light', '卧室主灯', 'bulb', [8.15, 1.07, 5.49]],
  ['drape', 'suite', 'cover', '遮光帘', 'curtain', [8.44, 0.88, 7.02]],
  ['desk', 'studio', 'light', '工作灯', 'floor', [9.73, 0.93, 0.53]],
  ['shade', 'studio', 'cover', '卷帘', 'curtain', [8.67, 0.9, 0.14]],
  ['mirror', 'bath', 'light', '镜前灯', 'strip', [7.29, 0.86, 2.14]],
  ['tree', 'garden', 'light', '庭院地灯', 'bulb', [0.99, 0.21, 7.92]],
].map(([key, space, kind, name, symbol, pin]) => ({ key, space, kind, name, symbol, pin }));
export const scenes = [
  { key: 'soft', name: '温馨', symbol: 'sunset', hint: '客厅 · 2700 K · 70%' },
  { key: 'meal', name: '就餐', symbol: 'fork', hint: '餐厨 · 2700 K' },
  { key: 'focus', name: '阅读', symbol: 'book', hint: '书房 · 4000 K' },
];
export const known = new Map(devices.map((d) => [d.key, d]));
for (const s of scenes) known.set(s.key, { ...s, kind: 'scene' });
export const limits = { x: 10.4, z: 8.55, center: [5.12, 0.32, 3.96] };
export const dimension = '10.4 × 8.55 m';
