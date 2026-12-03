import { lstatSync, readdirSync, rmdirSync } from 'fs';
import { join } from 'path';
import { hashFile, normalizeRel } from './manifest.js';

// A project-relative path that stays inside the project: no absolute path,
// no drive letter, no `.` or `..` segment.
export function isSafeRel(relPath) {
  const rel = normalizeRel(relPath);
  if (!rel || rel.startsWith('/') || /[:\0]/.test(rel)) return false;
  return rel.split('/').every(part => part && part !== '.' && part !== '..');
}

// Type of the entry at relPath, read without following symlinks:
// 'missing' | 'file' | 'dir' | 'symlink' | 'other' | 'blocked'.
// 'blocked' means an ancestor is a symlink or not a directory, so nothing
// below it belongs to this installation.
export function pathState(projectRoot, relPath) {
  if (!isSafeRel(relPath)) return 'blocked';
  const parts = normalizeRel(relPath).split('/');
  let current = projectRoot;
  for (let i = 0; i < parts.length; i++) {
    current = join(current, parts[i]);
    let stat;
    try {
      stat = lstatSync(current);
    } catch (err) {
      return err.code === 'ENOENT' ? 'missing' : 'blocked';
    }
    const last = i === parts.length - 1;
    if (stat.isSymbolicLink()) return last ? 'symlink' : 'blocked';
    if (stat.isDirectory()) {
      if (last) return 'dir';
      continue;
    }
    if (!last) return 'blocked';
    return stat.isFile() && stat.nlink === 1 ? 'file' : 'other';
  }
  return 'dir';
}

// Lists leaves of a real directory without following symlinks.
export function* walkTree(absDir, prefix = '', { directories = false } = {}) {
  for (const entry of readdirSync(absDir, { withFileTypes: true })) {
    const rel = `${prefix}${entry.name}`;
    if (entry.isDirectory()) {
      if (directories) yield { rel, regular: false };
      yield* walkTree(join(absDir, entry.name), `${rel}/`, { directories });
    } else {
      yield { rel, regular: entry.isFile() };
    }
  }
}

// Decides what a refresh may do with one installed file.
// A file is replaced only when it is absent or still byte-identical to what
// was installed; anything else is the user's and is kept.
//   { action: 'write', reason: 'new' | 'restore' | 'refresh' }
//   { action: 'keep',  reason: 'modified' | 'untracked' | 'conflict' }
//   { action: 'same' }
export function classifyTarget(projectRoot, relPath, index, sourceHash) {
  const state = pathState(projectRoot, relPath);
  const entry = index.get(normalizeRel(relPath));
  if (state === 'missing') return { action: 'write', reason: entry ? 'restore' : 'new' };
  if (state !== 'file') return { action: 'keep', reason: 'conflict' };
  if (!entry) return { action: 'keep', reason: 'untracked' };
  const current = hashFile(join(projectRoot, relPath));
  if (current !== entry.hash) return { action: 'keep', reason: 'modified' };
  return current === sourceHash ? { action: 'same' } : { action: 'write', reason: 'refresh' };
}

export function matchesBaseline(projectRoot, rel, hash) {
  const type = pathState(projectRoot, rel);
  return hash === undefined
    ? type === 'missing'
    : type === 'file' && hashFile(join(projectRoot, rel)) === hash;
}

export function pruneEmpty(dir) {
  try {
    rmdirSync(dir);
    return true;
  } catch (err) {
    if (['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(err.code)) return false;
    throw err;
  }
}
