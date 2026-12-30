import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { devices } from '../src/core/plan.js';
import { createHome, disposeTree, levelShade } from '../src/model/house.js';
import { layoutPins, mapPoint } from '../src/view/pins.js';
import { model } from '../tools/model.mjs';

test('model has finite geometry and all lamp and curtain links', () => {
  const home = createHome();
  assert.deepEqual(
    new Set(home.lights.keys()),
    new Set(devices.filter((d) => d.kind === 'light').map((d) => d.key)),
  );
  assert.deepEqual(
    new Set(home.curtains.keys()),
    new Set(devices.filter((d) => d.kind === 'cover').map((d) => d.key)),
  );
  assert.ok(home.triangles > 25000 && home.triangles < 90000);
  home.root.traverse((o) => {
    if (!o.isMesh) return;
    for (const attr of Object.values(o.geometry.attributes))
      assert.ok(attr.array.every(Number.isFinite));
  });
  for (const rig of home.curtains.values()) {
    const axis = rig.roller ? 'y' : 'x';
    levelShade(rig, 100);
    assert.equal(rig.parts[0].scale[axis], 0.105);
    levelShade(rig, 0);
    assert.equal(rig.parts[0].scale[axis], 1);
    levelShade(rig, -1);
    assert.equal(rig.parts[0].scale[axis], 1);
  }
  disposeTree(home.root);
});
test('GLB embeds all images; no external URI, file references or generation timestamps', async () => {
  const { glb, patterns } = model();
  assert.deepEqual(glb, await readFile('dist/lumen-house.glb'));
  assert.equal(glb.toString('utf8', 0, 4), 'glTF');
  assert.equal(glb.readUInt32LE(4), 2);
  assert.equal(glb.readUInt32LE(8), glb.length);
  const length = glb.readUInt32LE(12);
  const doc = JSON.parse(glb.toString('utf8', 20, 20 + length));
  assert.equal(doc.asset.version, '2.0');
  assert.equal(doc.images.length, 4);
  assert.ok(doc.materials.length >= 40);
  assert.deepEqual([...patterns.keys()].sort(), ['boards', 'grain', 'stone', 'weave']);
  assert.ok(doc.nodes.some((n) => n.name === 'Fabric shade'));
  assert.ok(doc.nodes.some((n) => n.name === 'Curtain left'));
  assert.doesNotMatch(JSON.stringify(doc), /"uri"|https?:|file:|\bextras\b/);
  for (const v of doc.bufferViews) {
    assert.equal(v.byteOffset % 4, 0);
    assert.ok(v.byteOffset + v.byteLength <= doc.buffers[0].byteLength);
  }
  for (const image of doc.images) {
    const v = doc.bufferViews[image.bufferView],
      start = 28 + length + v.byteOffset;
    assert.deepEqual(glb.subarray(start, start + v.byteLength), patterns.get(image.name));
    assert.deepEqual(await readFile('dist/textures/' + image.name + '.png'), patterns.get(image.name));
  }
});
test('map markers stay disjoint and a list is preferred over overlapping targets', () => {
  const a = mapPoint(318, 244);
  const pins = devices
    .filter((d) => d.kind === 'light')
    .map((d) => {
      const [x, y] = a(d.pin);
      return { key: d.key, x, y, w: 44 };
    });
  const result = layoutPins(pins, 318, 244);
  assert.equal(result.length, pins.length);
  for (const p of result) {
    assert.ok(p.top >= 0 && p.top + 44 <= 244 && p.left >= 0 && p.left + 44 <= 318);
    for (const q of result)
      if (p !== q) assert.ok(Math.abs(q.left - p.left) >= 44 || Math.abs(q.top - p.top) >= 44);
  }
  const crowd = Array.from({ length: 6 }, (_, i) => ({ x: 24, y: 24, w: 44, key: String(i) }));
  assert.equal(layoutPins(crowd, 48, 48).length, 1);
  assert.equal(layoutPins(crowd, 48, 48, [{ left: 1, top: 2, right: 4, bottom: 5 }]).length, 0);
});
