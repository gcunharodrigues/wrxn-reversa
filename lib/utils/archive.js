// Minimal .tar.gz writer and reader for backups (ustar, regular files only).
// Node has gzip but no tar; the backups hold a few hundred small text files,
// so a small implementation avoids a dependency. Standard tools open the result.
import { gunzipSync, gzipSync } from 'zlib';

const BLOCK = 512;

function field(header, text, offset, length) {
  header.write(text, offset, length, 'utf8');
}

// Splits a path into the ustar `prefix` (155 bytes) and `name` (100 bytes) fields.
function splitPath(path) {
  if (Buffer.byteLength(path) <= 100) return { name: path, prefix: '' };
  for (let at = path.indexOf('/'); at !== -1; at = path.indexOf('/', at + 1)) {
    const prefix = path.slice(0, at);
    const name = path.slice(at + 1);
    if (Buffer.byteLength(prefix) <= 155 && Buffer.byteLength(name) <= 100) return { name, prefix };
  }
  throw new Error(`Path too long for the backup archive: ${path}`);
}

// entries: [{ path: 'relative/posix/path', data: Buffer }]
export function packArchive(entries) {
  const blocks = [];
  for (const { path, data } of entries) {
    const { name, prefix } = splitPath(path);
    const header = Buffer.alloc(BLOCK);
    field(header, name, 0, 100);
    field(header, '0000644\0', 100, 8);
    field(header, '0000000\0', 108, 8);
    field(header, '0000000\0', 116, 8);
    field(header, `${data.length.toString(8).padStart(11, '0')}\0`, 124, 12);
    field(header, `${Math.floor(Date.now() / 1000).toString(8).padStart(11, '0')}\0`, 136, 12);
    field(header, '        ', 148, 8);
    field(header, '0', 156, 1);
    field(header, 'ustar\0', 257, 6);
    field(header, '00', 263, 2);
    field(header, prefix, 345, 155);
    let sum = 0;
    for (const byte of header) sum += byte;
    field(header, `${sum.toString(8).padStart(6, '0')}\0 `, 148, 8);
    blocks.push(header, data, Buffer.alloc((BLOCK - (data.length % BLOCK)) % BLOCK));
  }
  blocks.push(Buffer.alloc(BLOCK * 2));
  return gzipSync(Buffer.concat(blocks));
}

const text = (buffer, offset, length) => {
  const slice = buffer.subarray(offset, offset + length);
  const end = slice.indexOf(0);
  return slice.subarray(0, end === -1 ? length : end).toString('utf8');
};

// Returns [{ path, data }] for the regular files of an archive written by packArchive.
export function unpackArchive(buffer) {
  const tar = gunzipSync(buffer);
  const entries = [];
  for (let at = 0; at + BLOCK <= tar.length;) {
    const header = tar.subarray(at, at + BLOCK);
    if (header.every(byte => byte === 0)) break;
    const size = parseInt(text(header, 124, 12).trim(), 8);
    if (!Number.isFinite(size) || size < 0) throw new Error('Corrupt backup archive.');
    const prefix = text(header, 345, 155);
    const path = prefix ? `${prefix}/${text(header, 0, 100)}` : text(header, 0, 100);
    const type = text(header, 156, 1);
    if (type === '0' || type === '') entries.push({ path, data: Buffer.from(tar.subarray(at + BLOCK, at + BLOCK + size)) });
    at += BLOCK + Math.ceil(size / BLOCK) * BLOCK;
  }
  return entries;
}
