import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { request } from 'node:http';
import { once } from 'node:events';
import { parse } from 'yaml';
import { validate } from '../src/core/config.js';
import { known } from '../src/core/plan.js';
import { demoServer } from '../tools/serve.mjs';
import { library } from '../src/model/materials.js';

const doc = async (n) => parse(await readFile('examples/' + n + '.yaml', 'utf8'));
test('all example YAML files parse and start without authority to send a command', async () => {
  const dashboard = await doc('dashboard');
  const [view] = dashboard.views;
  assert.equal(view.type, 'panel');
  assert.equal(view.cards.length, 1);
  assert.deepEqual(view.cards[0], await doc('card-demo'));
  const variants = ['auto', 'mac', 'iphone', 'mapping', 'card-demo'];
  const layouts = ['auto', 'desktop', 'mobile', 'auto', 'auto'];
  for (const [i, id] of variants.entries()) {
    const cfg = await doc(id);
    assert.equal(cfg.type, 'custom:lumen-house-card');
    const checked = validate(cfg);
    assert.equal(checked.controls, false);
    assert.equal(checked.layout, layouts[i]);
    if (id === 'mapping') {
      assert.equal(Object.keys(cfg.entities).length, known.size);
      for (const key of known.keys()) assert.match(cfg.entities[key], /\.lumen_example_/);
    } else assert.equal(Object.keys(checked.entities).length, 0);
  }
  const resource = (await doc('resources')).lovelace.resources[0];
  const pkg = JSON.parse(await readFile('package.json'));
  assert.equal(resource.url, '/local/lumen-house/lumen-house.js?v=' + pkg.version);
  assert.equal(resource.type, 'module');
});
test('offline demo is self-contained and script hash matches its policy', async () => {
  const html = await readFile('dist/demo.html', 'utf8'),
    js = await readFile('dist/lumen-house.js', 'utf8');
  const script = html.match(/<script>([\s\S]+)<\/script>/)[1];
  assert.ok(script.startsWith(js));
  assert.ok(html.includes("connect-src 'none'"));
  assert.ok(
    html.includes("script-src 'sha256-" + createHash('sha256').update(script).digest('base64') + "'"),
  );
  assert.doesNotMatch(html, /<script [^>]*src=|<link .*href=|<iframe/);
  assert.ok(js.length < 1300000);
});
test('material specification and portable swatch book are in sync', async () => {
  const book = await readFile('dist/materials.html', 'utf8');
  const finishes = JSON.parse(await readFile('dist/materials.json'));
  assert.equal(Object.keys(finishes).length, 46);
  for (const [key, [color, roughness, metalness = 0, map, opacity = 1]] of Object.entries(library)) {
    const info = finishes[key];
    assert.equal(parseInt(info.color.slice(1), 16), color);
    assert.deepEqual([info.roughness, info.metalness, info.opacity], [roughness, metalness, opacity]);
    assert.equal(info.texture, map ? 'textures/' + map + '.png' : null);
    assert.ok(book.includes(' ' + key + '</td>'));
  }
  assert.equal(book.match(/<article>/g).length, 12);
  assert.doesNotMatch(book, /<script/);
});
test('loopback preview serves only the demo and cannot read the repository', async (t) => {
  const server = await demoServer();
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  t.after(() => server.close());
  const { address: host, port } = server.address();
  assert.equal(host, '127.0.0.1');
  function get(path, method = 'GET') {
    return new Promise((resolve, reject) => {
      const req = request({ host, port, path, method }, (res) => {
        const parts = [];
        res.on('data', (d) => parts.push(d));
        res.on('end', () => resolve([res.statusCode, Buffer.concat(parts).length]));
      });
      req.on('error', reject);
      req.end();
    });
  }
  assert.deepEqual(await get('/'), [200, (await readFile('dist/demo.html')).length]);
  assert.deepEqual(await get('/demo.html', 'HEAD'), [200, 0]);
  for (const name of ['/src/card.js', '/README.md', '/docs/', '/?other', '.git', '/dist/demo.html']) {
    assert.notEqual((await get(name.startsWith('/') ? name : '/' + name))[0], 200);
  }
  assert.deepEqual(await get('/', 'POST'), [405, 0]);
});
