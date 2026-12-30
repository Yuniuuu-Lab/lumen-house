import { readFile, lstat, realpath } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { join } from 'node:path';

// A release always starts from this explicit list. No glob, directory copy or VCS metadata.
export const root = await realpath(fileURLToPath(new URL('../', import.meta.url)));
const group = (dir, keys, ext = '') => keys.split(' ').map((key) => dir + '/' + key + ext);
export const files = [
  '.gitignore',
  'LICENSE',
  'THIRD_PARTY.md',
  'README.md',
  'CONTRIBUTING.md',
  'index.html',
  'package.json',
  'package-lock.json',
  ...group('docs', 'INSTALL CONTROLS MODEL PRIVACY', '.md'),
  ...group('docs/images', 'desktop landscape mobile night palette', '.png'),
  ...group('examples', 'dashboard card-demo auto mac iphone mapping resources', '.yaml'),
  'src/card.js',
  'src/editor.js',
  ...group('src/core', 'actions config demo plan states', '.js'),
  ...group('src/model', 'details house kit kitchen lounge materials rooms structure', '.js'),
  ...group('src/view', 'graphics icons pins templates viewer', '.js'),
  'src/view/layout.css',
  'src/view/mobile.css',
  ...group('tests', 'actions config model build privacy', '.test.mjs'),
  'tests/browser.py',
  ...group('tools', 'build check files model palette release serve zip', '.mjs'),
  ...group('dist', 'demo.html lumen-house.js lumen-house.glb materials.html materials.json'),
  ...group('dist/textures', 'boards grain stone weave', '.png'),
].sort();
export const source = files.filter((name) => !name.startsWith('dist/'));
export const sealName = 'PUBLIC.sha256';
export const sha = (data) => createHash('sha256').update(data).digest('hex');
export function manifest(records) {
  return Array.from(records, ([name, data]) => sha(data) + '  ' + name + '\n').join('');
}
export async function regular(name) {
  if (!files.includes(name) && name !== sealName) throw new Error('Unlisted release input');
  const path = join(root, name);
  if (!/^[A-Za-z0-9_./-]+$/.test(name) || name.includes('..') || name.startsWith('/'))
    throw new Error('Invalid source path');
  const info = await lstat(path);
  if (!info.isFile() || info.nlink !== 1 || (await realpath(path)) !== path)
    throw new Error('Expected a regular, unlinked file · ' + name);
  if (info.size > 12000000) throw new Error('Unexpectedly large file · ' + name);
  return readFile(path);
}
