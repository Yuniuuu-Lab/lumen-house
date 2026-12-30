import * as T from 'three';

// All patterns are drawn in memory. No image, environment map or URL is required.
const TAU = 2 * Math.PI;
const fract = (n) => n - Math.floor(n);
function rnd(x, y, seed = 3) {
  let n = Math.imul(x, 1619) + Math.imul(y, 31337) + seed;
  n = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d);
  n = Math.imul(n ^ (n >>> 12), 0x297a2d39);
  return ((n ^ (n >>> 15)) >>> 0) / 4294967296;
}
function noise(u, v, grid) {
  const ix = Math.floor(u * grid),
    iy = Math.floor(v * grid);
  const p = (x, y) => rnd((x + grid * 8) % grid, (y + grid * 8) % grid, grid) - 0.5;
  const s = (v) => v * v * (3 - 2 * v);
  const a = s(fract(u * grid)),
    b = s(fract(v * grid));
  return (
    ((1 - a) * p(ix, iy) + a * p(ix + 1, iy)) * (1 - b) +
    ((1 - a) * p(ix, iy + 1) + a * p(ix + 1, iy + 1)) * b
  );
}
const byte = (x) => Math.max(0, Math.min(255, Math.round(x)));
function image(size, pixel) {
  const data = new Uint8Array(size * size * 4);
  for (let j = 0; j < size; ++j)
    for (let i = 0; i < size; ++i) {
      const k = 4 * (j * size + i);
      const val = pixel(i / size, j / size, i, j);
      if (typeof val === 'number') {
        data[k] = data[k + 1] = data[k + 2] = byte(val);
        data[k + 3] = 255;
      } else {
        data[k] = byte(val[0]);
        data[k + 1] = byte(val[1]);
        data[k + 2] = byte(val[2]);
        data[k + 3] = byte(val[3] ?? 255);
      }
    }
  const t = new T.DataTexture(data, size, size);
  t.colorSpace = T.SRGBColorSpace;
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.magFilter = T.LinearFilter;
  t.minFilter = T.LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}
function boards(u, v, i, j) {
  const row = Math.floor(v * 12),
    t = fract(v * 12),
    d = fract(u + row * 0.271);
  const phase = TAU * rnd(row, 7);
  const wave = Math.sin(TAU * d + phase) * 0.09 + Math.sin(6 * TAU * d + t * 5) * 0.027;
  const fibre = Math.sin(51 * t + 6 * wave) + 0.56 * Math.sin(87 * t + 10 * wave + phase);
  const knot =
    Math.sin(Math.sqrt((d - 0.56) ** 2 * 90 + (t - 0.3) ** 2 * 0.4) * 42 + phase) *
    Math.exp(-60 * (d - 0.56) ** 2);
  const seam = t < 0.02 || d < 0.003 ? -39 : t < 0.05 ? 8 : 0;
  return 221 + 28 * (rnd(row, 1) - 0.5) + 6 * fibre + 7 * knot + seam + 12 * (rnd(i, j) - 0.5);
}
function stone(u, v, i, j) {
  const flecks = (rnd(i, j) - 0.5) * 15;
  const ink = 24 * noise(u, v, 3) + 14 * noise(u, v, 11) + 15 * noise(u, v, 44) + flecks;
  const sin = Math.sin((u + 2 * v + noise(u, v, 6) * 0.17 + 0.05 * noise(u, v, 24)) * TAU);
  const join = fract(u * 2) < 0.004 || fract(v * 2) < 0.004;
  const z = 234 + ink - (join ? 34 : 0) - 18 * Math.exp(-100 * sin * sin);
  return [z, z - 1, z - 3];
}
function weave(u, v, i, j) {
  const x = i % 5,
    y = j % 5;
  return (
    229 + (rnd(i, j) - 0.5) * 27 + Math.sin(((x + y) * TAU) / 5) * 10 + (x === 0 || y === 0 ? -14 : 1)
  );
}
function grain(u, v, i, j) {
  const k = u + 0.003 * Math.sin(TAU * v) + noise(u, v, 4) * 0.014;
  return 235 + 8 * Math.cos(TAU * k * 56) + 7 * Math.sin(TAU * k * 23) + 13 * (rnd(i, j) - 0.5);
}
export const library = {
  plaster: [0xf3f0ea, 0.92],
  rim: [0xf3f2ee, 0.9],
  ledge: [0xd6ccc0, 0.86],
  reveal: [0x3b3833, 0.62],
  ink: [0x292d2e, 0.5, 0.12],
  clay: [0xc7a38b, 0.89],
  shell: [0xe4dacf, 0.86],
  tile: [0xdacfc0, 0.45, 0.04, 'stone'],
  bathTile: [0xc5bcae, 0.51, 0.08, 'stone'],
  marble: [0xfffaf0, 0.33, 0.07, 'stone'],
  limestone: [0xe7d9c1, 0.55, 0.05, 'stone'],
  oak: [0xc5a38b, 0.65, 0, 'boards'],
  walnut: [0x725142, 0.57, 0, 'grain'],
  ash: [0xb89c84, 0.54, 0, 'grain'],
  slat: [0x84624e, 0.62, 0, 'grain'],
  nightOak: [0x48372f, 0.6, 0, 'grain'],
  cream: [0xe7dfd1, 0.79],
  metal: [0x646869, 0.29, 0.47],
  brass: [0xb99e70, 0.3, 0.55],
  steel: [0xaeb5b7, 0.22, 0.65],
  porcelain: [0xf8f5ed, 0.31],
  cotton: [0xfbf5ed, 0.9, 0, 'weave'],
  bone: [0xf3eadd, 0.94, 0, 'weave'],
  linen: [0xe0d3c2, 0.89, 0, 'weave'],
  rug: [0xf0e5d2, 0.97, 0, 'weave'],
  flax: [0xb7ab94, 0.94, 0, 'weave'],
  cord: [0xa28c74, 0.79],
  moss: [0x6c7566, 0.87, 0, 'weave'],
  sage: [0xa9afa0, 0.95, 0, 'weave'],
  plum: [0x836752, 0.85, 0, 'weave'],
  amber: [0xc68142, 0.66],
  teal: [0x315758, 0.7],
  leaf: [0x506c4a, 0.85],
  herb: [0x769062, 0.88],
  pear: [0xa4b57b, 0.79],
  soil: [0x4b3c34, 1],
  terra: [0xa65837, 0.77],
  display: [0x162526, 0.23, 0.21],
  printed: [0xf3eee2, 0.74],
  water: [0x8caaab, 0.24, 0.09],
  veil: [0xeeebe1, 0.89, 0, 'weave', 0.75],
  glass: [0x9da9ab, 0.08, 0.08, null, 0.28],
  coffee: [0x654236, 0.48],
  taupe: [0x91806c, 0.85],
  mist: [0xc6ccc5, 0.52],
  butter: [0xf0c589, 0.37],
};
export function surfaces() {
  const cache = new Map(),
    maps = new Map();
  const pattern = { boards, stone, weave, grain };
  function material(name) {
    if (cache.has(name)) return cache.get(name);
    if (!Object.hasOwn(library, name)) throw new Error('Unknown finish');
    const [color, roughness, metalness = 0, patternName, opacity = 1] = library[name];
    const m = new T.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      opacity,
      transparent: opacity < 1,
      depthWrite: opacity === 1,
      side: T.DoubleSide,
    });
    m.name = name;
    if (patternName) {
      if (!maps.has(patternName)) {
        const map = image(
          patternName === 'weave' || patternName === 'grain' ? 256 : 512,
          pattern[patternName],
        );
        map.name = patternName;
        maps.set(patternName, map);
      }
      m.map = maps.get(patternName);
    }
    cache.set(name, m);
    return m;
  }
  function decal(type) {
    if (cache.has(type)) return cache.get(type);
    const contact = type === 'occlusion';
    const map = image(128, (u, v) => {
      const r = Math.hypot(u * 2 - 1, v * 2 - 1);
      const a = contact ? Math.pow(1 - Math.min(1, Math.pow(r, 2)), 2) : Math.max(0, 1 - r) ** 2;
      return [255, 255, 255, 255 * a];
    });
    map.name = type;
    const mat = new T.MeshBasicMaterial({
      color: contact ? 0x39261a : 0xffca80,
      map,
      transparent: true,
      depthWrite: false,
      opacity: contact ? 0.42 : 0.5,
      blending: contact ? T.NormalBlending : T.AdditiveBlending,
      side: T.DoubleSide,
    });
    mat.name = type;
    cache.set(type, mat);
    return mat;
  }
  return { material, decal };
}
