import { crc32, deflateRawSync } from 'node:zlib';

// Small, deterministic ZIP32 writer. Only regular files with simple UTF-8 names.
// No source path, archive comment, device metadata, Finder fields or timestamps from disk.
export function zip(records) {
  const payload = [],
    directory = [],
    unique = new Set();
  const fixedDate = ((2000 - 1980) << 9) | (1 << 5) | 1;
  let offset = 0;
  for (const [name, data] of records) {
    if (
      !/^[a-zA-Z0-9_./-]+$/.test(name) ||
      name.includes('..') ||
      name.startsWith('/') ||
      name.split('/').some((x) => !x || x === '.') ||
      unique.has(name)
    )
      throw new Error('Unsafe ZIP entry');
    unique.add(name);
    const key = Buffer.from(name);
    if (key.length > 65535 || data.length > 0xffffffff) throw new Error('ZIP32 limit');
    const body = deflateRawSync(data, { level: 9 });
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50);
    header.writeUInt16LE(20, 4);
    header.writeUInt16LE(0x800, 6);
    header.writeUInt16LE(8, 8);
    header.writeUInt16LE(fixedDate, 12);
    header.writeUInt32LE(crc32(data), 14);
    header.writeUInt32LE(body.length, 18);
    header.writeUInt32LE(data.length, 22);
    header.writeUInt16LE(key.length, 26);
    payload.push(header, key, body);
    const record = Buffer.alloc(46);
    record.writeUInt32LE(0x02014b50);
    record.writeUInt16LE(0x0314, 4);
    header.copy(record, 6, 4, 30);
    record.writeUInt32LE((0o100644 * 65536) >>> 0, 38);
    record.writeUInt32LE(offset, 42);
    directory.push(record, key);
    offset += header.length + key.length + body.length;
    if (offset > 0xffffffff || unique.size > 0xffff) throw new Error('ZIP32 limit');
  }
  const index = Buffer.concat(directory),
    end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50);
  end.writeUInt16LE(unique.size, 8);
  end.writeUInt16LE(unique.size, 10);
  end.writeUInt32LE(index.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...payload, index, end]);
}
