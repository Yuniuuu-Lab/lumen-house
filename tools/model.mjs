import { deflateSync, crc32 } from 'node:zlib';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { createHome, levelShade, disposeTree } from '../src/model/house.js';
import { sample } from '../src/core/demo.js';

const pngNumber = (n) => {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n);
  return b;
};
export function png({ width, height, data }) {
  const chunk = (type, payload) => {
    const body = Buffer.concat([Buffer.from(type), payload]);
    return Buffer.concat([pngNumber(payload.length), body, pngNumber(crc32(body))]);
  };
  const stride = width * 4;
  const raw = Buffer.alloc(height * (stride + 1));
  for (let y = 0; y < height; y++)
    raw.set(data.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk('IHDR', Buffer.concat([pngNumber(width), pngNumber(height), Buffer.from([8, 6, 0, 0, 0])])),
    chunk('IDAT', deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

const align = (n) => (4 - (n % 4)) % 4;

// glTF 2.0 binary with embedded PNGs. Keep the curtain pivots editable in DCC tools.
export function model() {
  const scene = createHome(),
    initial = sample();
  for (const [id, rig] of scene.curtains) levelShade(rig, initial[id].position);
  const document = {
    asset: { version: '2.0', generator: 'Lumen House', copyright: 'Lumen House contributors · MIT' },
    scene: 0,
    scenes: [{ name: 'Lumen House', nodes: [] }],
    nodes: [],
    meshes: [],
    materials: [],
    images: [],
    textures: [],
    samplers: [{ magFilter: 9729, minFilter: 9987, wrapS: 10497, wrapT: 10497 }],
    buffers: [{ byteLength: 0 }],
    bufferViews: [],
    accessors: [],
  };
  const blocks = [],
    textures = new Map(),
    materials = new Map(),
    patterns = new Map();
  const append = (data, target) => {
    const offset = document.buffers[0].byteLength;
    const padding = align(data.byteLength);
    blocks.push(data, Buffer.alloc(padding));
    document.buffers[0].byteLength += data.byteLength + padding;
    return (
      document.bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: data.byteLength, target }) -
      1
    );
  };
  function accessor(attr, role) {
    const index = role === 'INDEX',
      data = attr.array;
    if (!data.every(Number.isFinite)) throw new Error('Non-finite model attribute');
    const bytes = Buffer.from(data.buffer, data.byteOffset, data.byteLength);
    const view = append(bytes, index ? 34963 : 34962);
    const record = {
      bufferView: view,
      componentType: index ? (data.BYTES_PER_ELEMENT === 2 ? 5123 : 5125) : 5126,
      count: attr.count,
      type: index ? 'SCALAR' : attr.itemSize === 3 ? 'VEC3' : 'VEC2',
    };
    if (role === 'POSITION') {
      record.min = [Infinity, Infinity, Infinity];
      record.max = [-Infinity, -Infinity, -Infinity];
      for (let i = 0; i < data.length; i++) {
        record.min[i % 3] = Math.min(record.min[i % 3], data[i]);
        record.max[i % 3] = Math.max(record.max[i % 3], data[i]);
      }
    }
    return document.accessors.push(record) - 1;
  }
  function texture(t) {
    if (!textures.has(t)) {
      const data = png(t.image);
      patterns.set(t.name, data);
      const source =
        document.images.push({ name: t.name, mimeType: 'image/png', bufferView: append(data) }) - 1;
      textures.set(t, document.textures.push({ name: t.name, source, sampler: 0 }) - 1);
    }
    return textures.get(t);
  }
  function material(m) {
    if (!materials.has(m)) {
      const pbr = {
        baseColorFactor: [...m.color.toArray(), m.opacity],
        roughnessFactor: m.roughness,
        metallicFactor: m.metalness,
      };
      if (m.map) pbr.baseColorTexture = { index: texture(m.map) };
      const def = { name: m.name, pbrMetallicRoughness: pbr, doubleSided: true };
      if (m.transparent) def.alphaMode = 'BLEND';
      if (m.name.startsWith('Diffuser ') && initial[m.name.slice(9)]?.on)
        def.emissiveFactor = [0.92, 0.69, 0.43];
      materials.set(m, document.materials.push(def) - 1);
    }
    return materials.get(m);
  }
  function object(o) {
    const node = { name: o.name };
    if (o.position.lengthSq()) node.translation = o.position.toArray();
    if (o.quaternion.w !== 1) node.rotation = o.quaternion.toArray();
    if (o.scale.x !== 1 || o.scale.y !== 1 || o.scale.z !== 1) node.scale = o.scale.toArray();
    if (o.isMesh) {
      // Static primitives are batched by finish. Runtime light decals are not baked in.
      if (o.material.isMeshBasicMaterial) return null;
      const g = mergeVertices(o.geometry, 1e-6);
      const a = g.attributes;
      g.normalizeNormals();
      const attributes = {
        POSITION: accessor(a.position, 'POSITION'),
        NORMAL: accessor(a.normal, 'NORMAL'),
      };
      if (o.material.map) attributes.TEXCOORD_0 = accessor(a.uv, 'UV');
      const primitive = {
        attributes,
        indices: accessor(g.index, 'INDEX'),
        material: material(o.material),
      };
      node.mesh = document.meshes.push({ name: o.name, primitives: [primitive] }) - 1;
      g.dispose();
    }
    const children = o.children.map(object).filter((n) => n !== null);
    if (children.length) node.children = children;
    return document.nodes.push(node) - 1;
  }
  document.scenes[0].nodes.push(object(scene.root));
  disposeTree(scene.root);
  const json = Buffer.from(JSON.stringify(document));
  const jsonLength = json.byteLength + align(json.byteLength),
    binLength = document.buffers[0].byteLength;
  const head = Buffer.alloc(20),
    chunk = Buffer.alloc(8);
  head.write('glTF');
  head.writeUInt32LE(2, 4);
  head.writeUInt32LE(28 + jsonLength + binLength, 8);
  head.writeUInt32LE(jsonLength, 12);
  head.write('JSON', 16);
  chunk.writeUInt32LE(binLength, 0);
  chunk.write('BIN', 4);
  const glb = Buffer.concat([head, json, Buffer.alloc(align(json.byteLength), 32), chunk, ...blocks]);
  return { glb, patterns };
}
