import { kit } from './kit.js';
import { details } from './details.js';
import { structure } from './structure.js';
import { kitchen } from './kitchen.js';
import { lounge } from './lounge.js';
import { rooms } from './rooms.js';

export function createHome() {
  const k = kit(),
    pieces = details(k);
  structure(k);
  lounge(k, pieces);
  kitchen(k, pieces);
  rooms(k, pieces);
  return k.finish();
}

export function levelShade(rig, open) {
  const scale = 0.105 + 0.895 * (1 - Math.min(100, Math.max(0, open)) / 100);
  for (const p of rig.parts) p.scale[rig.roller ? 'y' : 'x'] = scale;
}

export function disposeTree(root) {
  const materials = new Set(),
    geometries = new Set(),
    maps = new Set();
  root.traverse((node) => {
    if (node.geometry) geometries.add(node.geometry);
    for (const m of [node.material].flat())
      if (m) {
        materials.add(m);
        if (m.map) maps.add(m.map);
      }
  });
  for (const item of [...geometries, ...materials, ...maps]) item.dispose();
}
