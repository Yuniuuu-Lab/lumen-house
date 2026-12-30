import { writeFile, rename, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { crc32 } from 'node:zlib';
import { files, root, regular, sealName, manifest } from './files.mjs';

// Conservative heuristics for a public sample. A separate review is still needed.
const risks = [
  [
    'personal path',
    /(?:\/(?:Users|Volumes|home|private\/var|mnt\/data|root)\/|[A-Z]:[\\/]Users[\\/]|file:\/\/\/)/i,
  ],
  ['mail address', /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i],
  ['local host', /\b[\w-]+\.local\b/i],
  ['hardware address', /\b(?:[a-f0-9]{2}[:-]){5}[a-f0-9]{2}\b/i],
  ['device identifier', /\b[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}\b/i],
  ['private key', /-----BEGIN [A-Z ]*PRIVATE KEY-----/],
  ['credential', /(?:Bearer\s+[a-z0-9._-]{12,}|eyJ[\w-]{10,}\.[a-z0-9_-]{10,}\.[a-z0-9_-]{8,})/i],
  [
    'sensitive assignment',
    /(?:password|token|secret|access_key|api_key|latitude|longitude|address|serial_number|unique_id|device_id|ssid)\s*["']?\s*[:=]\s*["']?[\w.+/-]{6,}/i,
  ],
  ['telephone', /(?:^|[\s"'(])1[3-9]\d{9}(?=$|[\s"')])/m],
  ['source map', /sourceMappingURL\s*=/i],
];
export function scanText(name, text) {
  const value = text.replace(/data:image\/png;base64,[A-Za-z0-9+/=]+/g, 'PNG_DATA');
  for (const [reason, re] of risks) if (re.test(value)) throw new Error(reason + ' · ' + name);
  for (const m of value.matchAll(/(?<![0-9.])\d{1,3}(?:\.\d{1,3}){3}(?![0-9.])/g)) {
    if (m[0] !== '127.0.0.1' && m[0].split('.').every((n) => Number(n) <= 255))
      throw new Error('network address · ' + name);
  }
  if (
    name.startsWith('src/') &&
    /\b(?:fetch|WebSocket|XMLHttpRequest|sendBeacon|localStorage|sessionStorage|indexedDB|eval)\s*[.(]/.test(
      value,
    )
  )
    throw new Error('network, storage or dynamic code in browser source · ' + name);
  if (name.startsWith('examples/')) {
    const ids = value.matchAll(/\b(?:light|cover|media_player|scene)\.([a-z0-9_]+)/g);
    for (const [, id] of ids)
      if (!id.startsWith('lumen_example_')) throw new Error('non-example entity · ' + name);
  }
  if (name.startsWith('dist/')) {
    for (const match of value.matchAll(/https?:\/\/([^/"'\s]+)/g))
      if (match[1] !== 'www.w3.org') throw new Error('unexpected runtime origin · ' + name);
  }
}

const allowedChunks = new Set(['IHDR', 'PLTE', 'IDAT', 'IEND', 'tRNS', 'sRGB', 'gAMA', 'cHRM']);
export function inspectPNG(name, b) {
  const fail = () => {
    throw new Error('PNG metadata or invalid data · ' + name);
  };
  if (b.length < 33 || !b.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) fail();
  let position = 8,
    first = true,
    hasData = false;
  while (position + 12 <= b.length) {
    const len = b.readUInt32BE(position),
      type = b.toString('ascii', position + 4, position + 8);
    const end = position + 8 + len;
    if (
      end + 4 > b.length ||
      !allowedChunks.has(type) ||
      (first && type !== 'IHDR') ||
      crc32(b.subarray(position + 4, end)) !== b.readUInt32BE(end)
    )
      fail();
    if (type === 'IDAT') hasData = true;
    if (type === 'IEND') {
      if (!hasData || len !== 0 || end + 4 !== b.length) fail();
      return;
    }
    first = false;
    position = end + 4;
  }
  fail();
}

export function inspectGLB(bytes) {
  const n = bytes.readUInt32LE(12);
  if (
    bytes.toString('ascii', 0, 4) !== 'glTF' ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(8) !== bytes.length ||
    bytes.readUInt32LE(20 + n) !== bytes.length - 28 - n
  )
    throw new Error('Invalid glTF 2.0 envelope');
  const text = bytes.toString('utf8', 20, 20 + n);
  scanText('dist/lumen-house.glb', text);
  if (/"uri"\s*:|"extras"\s*:/.test(text)) throw new Error('External file or custom metadata in model');
  const doc = JSON.parse(text);
  if (doc.asset.generator !== 'Lumen House' || doc.images.length !== 4)
    throw new Error('Unexpected GLB manifest');
  for (const image of doc.images) {
    const view = doc.bufferViews[image.bufferView],
      start = 28 + n + view.byteOffset;
    inspectPNG('model texture', bytes.subarray(start, start + view.byteLength));
  }
}
export async function audit() {
  const records = new Map();
  for (const name of files) {
    const data = await regular(name);
    if (name.endsWith('.png')) inspectPNG(name, data);
    else if (name.endsWith('.glb')) inspectGLB(data);
    else {
      const text = new TextDecoder('utf-8', { fatal: true }).decode(data);
      scanText(name, text);
      if (name === 'dist/materials.html') {
        const embedded = [...text.matchAll(/data:image\/png;base64,([A-Za-z0-9+/=]+)/g)];
        if (embedded.length !== 4) throw new Error('Unexpected swatch data');
        for (const [, encoded] of embedded)
          inspectPNG('embedded swatch', Buffer.from(encoded, 'base64'));
      }
    }
    records.set(name, data);
  }
  const lock = JSON.parse(records.get('package-lock.json'));
  for (const [key, pkg] of Object.entries(lock.packages)) {
    if (!key) continue;
    if (
      !pkg.resolved?.startsWith('https://registry.npmjs.org/') ||
      !pkg.integrity?.startsWith('sha512-')
    )
      throw new Error('Unexpected dependency origin');
  }
  const license = (await readFile(join(root, 'node_modules/three/LICENSE'), 'utf8')).trim();
  for (const name of ['dist/demo.html', 'dist/lumen-house.js', 'THIRD_PARTY.md'])
    if (!records.get(name).includes(license)) throw new Error('Missing Three.js notice · ' + name);
  return records;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const records = await audit();
  console.log('Public file checks passed · ' + records.size + ' entries');
  if (process.argv.includes('--seal')) {
    const temporary = join(root, '.public-review-' + process.pid);
    await writeFile(temporary, manifest(records), { flag: 'wx' });
    await rename(temporary, join(root, sealName));
    console.log('Updated reviewed hashes. Inspect the diff before packaging.');
  }
}
