import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { surfaces } from './materials.js';

// Right-handed metre coordinates. Floors lie on XZ. Heights use +Y.
// Merge static pieces per finish so hundreds of details cost only tens of draws.
export function kit() {
  const root = new T.Group();
  root.name = 'Lumen House';
  const { material, decal } = surfaces();
  const batches = new Map(),
    lights = new Map(),
    curtains = new Map();
  let local = new T.Matrix4();
  const matrix = (x, y, z, rx, ry, rz) =>
    new T.Matrix4().makeRotationFromEuler(new T.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z);
  function at(x, y, z, yaw, fn) {
    const prev = local;
    local = local.clone().multiply(matrix(x, y, z, 0, yaw, 0));
    try {
      fn();
    } finally {
      local = prev;
    }
  }
  function add(geometry, finish, x, y, z, ry = 0, rx = 0, rz = 0) {
    const m = typeof finish === 'string' ? material(finish) : finish;
    const g = geometry.index ? geometry.toNonIndexed() : geometry;
    if (geometry !== g) geometry.dispose();
    g.clearGroups();
    g.applyMatrix4(local.clone().multiply(matrix(x, y, z, rx, ry, rz)));
    if (!batches.has(m)) batches.set(m, []);
    batches.get(m).push(g);
  }
  function box(name, x, y, z, w, h, d, edge = 0, yaw = 0, lean = 0, roll = 0) {
    const r = Math.min(edge, Math.min(w, h, d) * 0.49);
    const g = edge ? new RoundedBoxGeometry(w, h, d, 1, r) : new T.BoxGeometry(w, h, d);
    if (
      ['oak', 'tile', 'bathTile', 'marble', 'limestone', 'ash', 'walnut', 'slat', 'nightOak'].includes(
        name,
      )
    ) {
      const p = g.attributes.position,
        n = g.attributes.normal,
        u = g.attributes.uv;
      for (let i = 0; i < p.count; i++) {
        const wall = Math.abs(n.getY(i)) < 0.5,
          side = Math.abs(n.getX(i)) > 0.6;
        const plank = name === 'oak';
        const k = plank ? 2.15 : name === 'tile' || name === 'bathTile' ? 1.56 : 1.25;
        u.setXY(
          i,
          (side ? p.getZ(i) + z : p.getX(i) + x) / k,
          (wall ? p.getY(i) + y : p.getZ(i) + z) / k,
        );
      }
    }
    add(g, name, x, y, z, yaw, lean, roll);
  }
  function cyl(name, x, y, z, r, h, top = r, n = 20) {
    add(new T.CylinderGeometry(top, r, h, n), name, x, y, z);
  }
  function ell(name, x, y, z, a, b, c, yaw = 0, lean = 0, roll = 0, n = 10) {
    add(new T.SphereGeometry(1, n, Math.max(5, n >> 1)).scale(a, b, c), name, x, y, z, yaw, lean, roll);
  }
  function ring(name, x, y, z, r, t) {
    add(new T.TorusGeometry(r, t, 6, 24), name, x, y, z, 0, Math.PI / 2);
  }
  function rod(name, base, tip, r = 0.015) {
    const a = new T.Vector3(...base),
      b = new T.Vector3(...tip);
    const v = b.clone().sub(a),
      c = b.clone().add(a).multiplyScalar(0.5);
    const g = new T.CylinderGeometry(r, r, v.length(), 8);
    g.applyQuaternion(new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize()));
    add(g, name, c.x, c.y, c.z);
  }
  function stain(m, x, y, z, w, d) {
    add(new T.PlaneGeometry(w, d), m, x, y, z, 0, -Math.PI / 2);
  }
  function shadow(x, z, w, d, y = 0.008) {
    stain(decal('occlusion'), x, y, z, w, d);
  }
  function glow(id, x, y, z, w, d) {
    if (!lights.has(id)) {
      const core = material('butter').clone();
      core.name = 'Diffuser ' + id;
      const patch = decal('pool').clone();
      patch.name = 'Pool ' + id;
      lights.set(id, { core, patch });
    }
    const { core, patch } = lights.get(id);
    stain(patch, x, y, z, w, d);
    return core;
  }
  function curtain(link, x, z, length, h, fabric = 'veil', roller = false) {
    const segments = Math.round(length * 32);
    const group = new T.Group();
    group.name = 'Fabric ' + link;
    const parts = [];
    for (const side of roller ? [0] : [-1, 1]) {
      const width = roller ? length : length * 0.51;
      const g = new T.PlaneGeometry(width, h, segments, 6);
      const pos = g.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const u = pos.getX(i) / width + 0.5,
          v = 0.5 - pos.getY(i) / h;
        const fold = roller ? 0.005 : 0.046;
        const w = Math.sin(u * Math.PI * 2 * Math.round(width / 0.15)) * (1 + 0.18 * v) * fold;
        pos.setXYZ(i, (roller ? u - 0.5 : -side * u) * width, -h * v, w);
      }
      g.computeVertexNormals();
      const mesh = new T.Mesh(g, material(fabric));
      mesh.position.x = (side * length) / 2;
      mesh.name = roller ? 'Shade' : side < 0 ? 'Curtain left' : 'Curtain right';
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      parts.push(mesh);
      group.add(mesh);
    }
    group.position.set(x, h + 0.045, z);
    root.add(group);
    curtains.set(link, { parts, roller });
  }
  function finish() {
    let triangles = 0;
    for (const [mat, list] of batches) {
      const g = mergeGeometries(list);
      const mesh = new T.Mesh(g, mat);
      const decal = mat.isMeshBasicMaterial;
      mesh.name = mat.name;
      mesh.castShadow = !decal && !mat.transparent;
      mesh.receiveShadow = !decal;
      if (decal) mesh.renderOrder = mat.name === 'occlusion' ? 1 : 2;
      triangles += g.attributes.position.count / 3;
      for (const original of list) original.dispose();
      root.add(mesh);
    }
    batches.clear();
    return { root, triangles, lights, curtains };
  }
  return { root, box, cyl, ell, ring, at, add, shadow, glow, curtain, rod, finish };
}
