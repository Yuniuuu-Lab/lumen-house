import { mkdir, writeFile, lstat, realpath, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { root, regular, sealName, sha, manifest } from './files.mjs';
import { audit } from './check.mjs';
import { zip } from './zip.mjs';

const entries = await audit();
const expected = await regular(sealName);
if (!expected.equals(Buffer.from(manifest(entries))))
  throw new Error('Public files changed since review. Review the changes, then follow CONTRIBUTING.md.');
entries.set(sealName, expected);
const { version } = JSON.parse(entries.get('package.json'));
if (!/^\d+\.\d+\.\d+$/.test(version)) throw new Error('Invalid version');
const base = 'lumen-house-' + version,
  name = base + '.zip';
const archive = zip(Array.from(entries, ([path, data]) => [base + '/' + path, data]));
const dir = join(root, 'release');
await mkdir(dir, { recursive: true });
if ((await realpath(dir)) !== dir) throw new Error('Use a regular release directory');
async function save(file, bytes) {
  const path = join(dir, file);
  try {
    await writeFile(path, bytes, { flag: 'wx' });
  } catch (e) {
    if (e.code !== 'EEXIST') throw e;
    const stat = await lstat(path);
    if (!stat.isFile() || stat.nlink !== 1 || !(await readFile(path)).equals(bytes))
      throw new Error('Existing release differs. Use a new version number.');
  }
}
await save(name, archive);
await save(name + '.sha256', Buffer.from(sha(archive) + '  ' + name + '\n'));
console.log('Local release · ' + name + ' · ' + entries.size + ' files · ' + archive.length + ' bytes');
