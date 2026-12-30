import { devices, spaces } from '../core/plan.js';

const lamps = devices.filter((d) => d.kind === 'light');
export function mapPoint(w, h) {
  const scale = Math.min(w / 10.6, h / 8.75);
  return ([x, , z]) => [w / 2 + (x - 5.2) * scale, h / 2 + (z - 4.275) * scale];
}

// Move badges the shortest possible distance. Prefer the selection if space runs out.
// Never stack tap targets. The room/fixture list always stays available.
export function layoutPins(items, width, height, avoid = []) {
  const placed = [];
  const moves = [
    [0, 0],
    [0, -12],
    [0, 12],
    [-12, 0],
    [12, 0],
    [0, 24],
    [0, -24],
    [-23, 0],
    [23, 0],
    [-18, -18],
    [18, -18],
    [-18, 18],
    [18, 18],
    [0, -37],
    [0, 37],
    [-34, 0],
    [34, 0],
  ];
  for (const { key, x, y, w } of items) {
    if (width < w || height < 44 || x < 0 || y < 0 || x > width || y > height) continue;
    for (const [dx, dy] of moves) {
      const left = Math.max(0, Math.min(Math.floor(width - w), Math.round(x - w / 2 + dx)));
      const top = Math.max(0, Math.min(Math.floor(height - 44), Math.round(y - 22 + dy)));
      if (
        avoid.some(
          (p) => p.left < left + w + 1 && p.right + 1 > left && p.top < top + 45 && p.bottom + 1 > top,
        )
      )
        continue;
      if (
        placed.some(
          (p) =>
            p.left < left + w + 2 && p.left + p.w + 2 > left && p.top < top + 46 && p.top + 46 > top,
        )
      )
        continue;
      placed.push({ key, left, top, w });
      break;
    }
  }
  return placed;
}

export function arrange(root, project, layer, room, selected) {
  const panel = root.querySelector('.pins');
  const w = panel.clientWidth,
    h = panel.clientHeight;
  const all = layer === 'areas' ? spaces : layer === 'bulbs' ? lamps : [];
  const target = layer === 'areas' ? room : selected;
  const width = layer === 'areas' ? (root.querySelector('.outer').clientWidth < 651 ? 54 : 62) : 44;
  const items = all
    .map(({ key, pin }) => {
      const [x, y] = project(pin);
      return { key, x, y, w: width };
    })
    .sort((a, b) => Number(b.key === target) - Number(a.key === target));
  const origin = panel.getBoundingClientRect();
  const avoid = Array.from(root.querySelectorAll('.seg'), (nav) => {
    const b = nav.getBoundingClientRect();
    return {
      left: b.left - origin.left,
      right: b.right - origin.left,
      top: b.top - origin.top,
      bottom: b.bottom - origin.top,
    };
  });
  const placed = new Map(layoutPins(items, w, h, avoid).map((p) => [p.key, p]));
  for (const button of panel.querySelectorAll('button')) {
    const key = button.dataset.room || button.dataset.bulb,
      p = placed.get(key);
    button.hidden = !p;
    if (!p) continue;
    button.style.left = p.left + 'px';
    button.style.top = p.top + 'px';
  }
}
