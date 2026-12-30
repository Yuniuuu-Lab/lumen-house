import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { scanText, inspectPNG, inspectGLB } from '../tools/check.mjs';
import { files, regular, sealName, manifest } from '../tools/files.mjs';
import { zip } from '../tools/zip.mjs';

test('only reviewed paths are candidates; hidden and personal directories stay out', async () => {
  assert.equal(files.length, new Set(files).size);
  const ignore = (await readFile('.gitignore', 'utf8')).split('\n');
  assert.ok(ignore.includes('*'));
  for (const path of [...files, sealName]) {
    assert.ok(ignore.includes('!/' + path));
    assert.doesNotMatch(path, /\.\.|node_modules|\.env|\.git\/|DS_Store|private\/|\.map$/i);
  }
  for (const path of [
    '.env',
    'private/config.yaml',
    '../outside',
    'node_modules/three/LICENSE',
    '.DS_Store',
  ])
    await assert.rejects(regular(path));
});
test('scanner rejects common identifiers and credential shapes without logging values', () => {
  const probes = [
    ['person', 'example.invalid'].join('@'),
    ['203', '0', '113', '17'].join('.'),
    ['', 'Users', 'example', 'file'].join('/'),
    ['ab', 'cd', 'ef', '12', '34', '56'].join(':'),
    ['example', 'local'].join('.'),
    'private' + '_' + 'token' + '=' + 'fictional',
    'Bearer ' + 'x'.repeat(23),
    '-----BEGIN ' + 'PRIVATE KEY-----',
    ['00112233', '1111', '2222', '3333', '444455556666'].join('-'),
  ];
  for (const p of probes)
    assert.throws(
      () => scanText('input', p),
      (err) => !err.message.includes(p),
    );
  assert.throws(() => scanText('examples/card.yaml', 'light.' + 'not_a_placeholder'));
  assert.throws(() => scanText('src/card.js', 'fetch' + '(url)'));
  assert.throws(() => scanText('dist/demo.html', 'https:' + '//example.invalid/file'));
  assert.doesNotThrow(() => scanText('examples/card.yaml', 'light.lumen_example_test'));
});
test('unknown image metadata or trailing material invalidates an asset', async () => {
  const b = await readFile('dist/textures/grain.png');
  inspectPNG('sample', b);
  assert.throws(() => inspectPNG('sample', Buffer.concat([b, Buffer.from('hidden')])));
  const tampered = Buffer.from(b);
  tampered[57] ^= 1;
  assert.throws(() => inspectPNG('sample', tampered));
  const glb = await readFile('dist/lumen-house.glb');
  inspectGLB(glb);
  assert.throws(() => inspectGLB(Buffer.concat([glb, Buffer.from('hidden')])));
});
test('the archive is deterministic, rejects traversal, and hashes change with content', () => {
  const a = [['project/readme', Buffer.from('public')]],
    b = [['project/readme', Buffer.from('edited')]];
  assert.deepEqual(zip(a), zip(a));
  assert.notEqual(manifest(a), manifest(b));
  assert.throws(() => zip([...a, ...b]));
  for (const path of ['/x', '../x', 'x/../z', 'x\\y', 'x//y'])
    assert.throws(() => zip([[path, Buffer.from('a')]]));
});
