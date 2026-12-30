import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { mkdir, readFile, writeFile, realpath, lstat } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { model } from './model.mjs';
import { palette } from './palette.mjs';
import { library } from '../src/model/materials.js';

const base = fileURLToPath(new URL('../', import.meta.url));
process.chdir(base);
const root = await realpath('.');
for (const dir of ['dist', 'dist/textures']) {
  await mkdir(dir, { recursive: true });
  if ((await realpath(dir)) !== resolve(root, dir)) throw new Error('Use regular build directories');
}
async function output(name, body) {
  const file = join('dist', name);
  const stat = await lstat(file).catch((e) => {
    if (e.code !== 'ENOENT') throw e;
  });
  if (stat && (!stat.isFile() || stat.nlink !== 1)) throw new Error('Unsafe output file');
  await writeFile(file, body);
}

const threeLicense = (await readFile('node_modules/three/LICENSE', 'utf8')).trim();
const bundle = await build({
  entryPoints: ['src/card.js'],
  bundle: true,
  minify: true,
  format: 'iife',
  loader: { '.css': 'text' },
  platform: 'browser',
  target: ['safari16.4', 'chrome110', 'firefox115'],
  charset: 'utf8',
  write: false,
  legalComments: 'none',
  sourcemap: false,
  banner: { js: `/*! Lumen House | MIT | Includes Three.js\n${threeLicense}\n*/` },
});
const js = bundle.outputFiles[0].text;
await output('lumen-house.js', js);
const script =
  js + `\nconst panel=document.querySelector('lumen-house-card');panel.setConfig({mode:'demo'});`;
if (/<\/script/i.test(script)) throw new Error('Unexpected closing script tag');
const hash = createHash('sha256').update(script).digest('base64');
const html = `<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'sha256-${hash}'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; object-src 'none'; base-uri 'none'; form-action 'none'">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#f3f2ec">
<title>微光居所 · Lumen House</title>
<style>body{margin:0;background:#f3f2ec}</style>
</head><body>
<noscript>请在浏览器中允许 JavaScript 以查看这套虚构样板间。</noscript>
<lumen-house-card></lumen-house-card>
<script>${script}</script>
</body></html>\n`;
await output('demo.html', html);
const { glb, patterns } = model();
await output('lumen-house.glb', glb);
const finishes = Object.fromEntries(
  Object.entries(library).map(([key, spec]) => {
    const [color, roughness, metalness = 0, texture, opacity = 1] = spec;
    return [
      key,
      {
        color: '#' + color.toString(16).padStart(6, '0'),
        roughness,
        metalness,
        opacity,
        texture: texture ? 'textures/' + texture + '.png' : null,
      },
    ];
  }),
);
await output('materials.json', JSON.stringify(finishes, null, 2) + '\n');
await output('materials.html', palette(finishes, patterns));
for (const [name, bytes] of patterns) await output('textures/' + name + '.png', bytes);
console.log('Built offline demo, Home Assistant card, GLB and ' + patterns.size + ' textures.');
