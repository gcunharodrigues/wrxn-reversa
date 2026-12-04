// Primitives shared by the session helper and its modules: refusals, hashes, and paths that never follow a link.
import { createHash, randomUUID } from 'node:crypto';
import { closeSync, constants, fstatSync, lstatSync, mkdirSync, openSync, readFileSync, readlinkSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { isAbsolute, join } from 'node:path';

export class SessionError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

export function refuse(code, details) {
  throw new SessionError(code, details);
}

export const digest = value => createHash('sha256').update(value).digest('hex');
export const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
export const hex = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
export const hashOrMissing = x => x === null || hex(x);
export const singleLine = (x, limit) => typeof x === 'string' && x.length > 0 && x.length <= limit && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(x) && x.trim() === x;
export const skillId = x => typeof x === 'string' && /^reversa(?:-[a-z0-9]+)*$/.test(x);
export const iso = () => new Date().toISOString();
export const json = value => `${JSON.stringify(value, null, 2)}\n`;

export function stat(path) {
  try { return lstatSync(path); }
  catch (err) { if (err.code === 'ENOENT' || err.code === 'ENOTDIR') return null; throw err; }
}

export function checkout(root) {
  if (typeof root !== 'string' || !isAbsolute(root)) refuse('invalid_request', { field: 'checkout' });
  const physical = realpathSync(root);
  if (!lstatSync(physical).isDirectory()) refuse('unsafe_path');
  return physical;
}

export function parts(rel) {
  if (typeof rel !== 'string' || /[\\:\p{Cc}]/u.test(rel)) return null;
  const list = rel.split('/');
  return list.some(p => !p || p === '.' || p === '..') ? null : list;
}

export function safePath(root, rel, { createParents = false } = {}) {
  const list = parts(rel);
  if (!list) refuse('unsafe_path');
  let path = root;
  for (let i = 0; i < list.length; i++) {
    path = join(path, list[i]);
    const last = i === list.length - 1;
    const entry = stat(path);
    if (entry && !(last ? entry.isFile() : entry.isDirectory())) refuse('unsafe_path', { path: rel });
    if (!entry && !last && createParents) mkdirSync(path);
  }
  return path;
}

export function bytes(path) {
  try { return readFileSync(path); }
  catch (err) { if (err.code === 'ENOENT') return null; throw err; }
}

export const hash = data => data === null ? null : digest(data);

// Reads a regular file; a link put in its place after the check is not followed where the platform supports it.
function readNoFollow(path) {
  const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
  try {
    if (!fstatSync(fd).isFile()) refuse('unsafe_path');
    return readFileSync(fd);
  } finally { closeSync(fd); }
}

// What a path in a checkout is, without following any link: `missing`, `file`, `link`, or `other`.
// A link or non-directory among the parents makes the path `other`.
export function entryOf(root, rel) {
  const list = parts(rel);
  if (!list) return { kind: 'other' };
  let path = root;
  for (let i = 0; i < list.length; i++) {
    path = join(path, list[i]);
    const entry = stat(path);
    if (!entry) return { kind: 'missing' };
    if (i < list.length - 1 && !entry.isDirectory()) return { kind: 'other' };
    if (i === list.length - 1) {
      if (entry.isFile()) return { kind: 'file', path, size: entry.size, read: () => readNoFollow(path) };
      if (entry.isSymbolicLink()) return { kind: 'link', sha256: digest(`link:${readlinkSync(path)}`) };
    }
  }
  return { kind: 'other' };
}

export function parseObject(data, code, path) {
  let value;
  const text = data.toString('utf8');
  try { value = JSON.parse(text.charCodeAt(0) === 0xfeff ? text.slice(1) : text); }
  catch (err) { if (!(err instanceof SyntaxError)) throw err; }
  if (!object(value)) refuse(code, code === 'invalid_request' ? { field: 'request' } : { path });
  return value;
}

export function replace(path, content) {
  const temp = `${path}.${randomUUID()}.tmp`;
  const fd = openSync(temp, 'wx', stat(path)?.mode ?? 0o600);
  let renamed = false;
  try {
    try { writeFileSync(fd, content); }
    finally { closeSync(fd); }
    renameSync(temp, path);
    renamed = true;
  } finally {
    if (!renamed) unlinkSync(temp);
  }
}
