// Backups of replaced or removed files.
// Files are first copied to a staging folder (<dir>/<timestamp>/); when the command
// ends, the folder becomes one compressed archive (<dir>/<timestamp>.tar.gz).
// An archive is not read by any harness as live instructions or skills.
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'fs';
import { dirname, join } from 'path';
import { packArchive, unpackArchive } from '../utils/archive.js';
import { isSafeRel, pathState, walkTree } from './reconcile.js';
import { isUnder, normalizeRel } from './manifest.js';

export const UPDATE_BACKUPS = '.reversa/_backup';
export const UNINSTALL_BACKUPS = '_reversa_backup';
// Installation records are rebuilt by the installer and never restored from a backup.
const RECORDS = new Set(['.reversa/state.json', '.reversa/version', '.reversa/_config/files-manifest.json', '.reversa/_config/manifest.yaml']);

export const backupStamp = () => new Date().toISOString().replace(/[:.]/g, '-');

// Turns the staging folder into <folder>.tar.gz and removes the folder.
// Returns the archive path, or null when there is nothing to compress.
export function compressBackup(projectRoot, dirRel) {
  if (!dirRel || pathState(projectRoot, dirRel) !== 'dir') return null;
  const archiveRel = `${dirRel}.tar.gz`;
  if (pathState(projectRoot, archiveRel) !== 'missing') return null;
  const entries = [];
  for (const leaf of walkTree(join(projectRoot, dirRel))) {
    if (leaf.regular) entries.push({ path: leaf.rel, data: readFileSync(join(projectRoot, dirRel, leaf.rel)) });
  }
  if (entries.length === 0) return null;
  writeFileSync(join(projectRoot, archiveRel), packArchive(entries), { flag: 'wx' });
  rmSync(join(projectRoot, dirRel), { recursive: true, force: true });
  return archiveRel;
}

// Archives in a backup folder, oldest first.
export function listBackups(projectRoot, dirRel) {
  if (pathState(projectRoot, dirRel) !== 'dir') return [];
  return readdirSync(join(projectRoot, dirRel))
    .filter(name => name.endsWith('.tar.gz') && pathState(projectRoot, `${dirRel}/${name}`) === 'file')
    .sort()
    .map(name => `${dirRel}/${name}`);
}

export function readBackup(projectRoot, archiveRel) {
  return unpackArchive(readFileSync(join(projectRoot, archiveRel)));
}

// Restores files from an archive.
// mode 'missing': only files that do not exist now (the user's own files); nothing is overwritten.
// mode 'all': also files that exist with other content (an edited or older Reversa file replaces the new one).
// A path that is unsafe, behind a symlink, or an installation record is skipped.
export function restoreBackup(projectRoot, archiveRel, mode) {
  const result = { restored: [], skipped: [] };
  for (const { path, data } of readBackup(projectRoot, archiveRel)) {
    const rel = normalizeRel(path);
    const state = isSafeRel(rel) && !isUnder(rel, '.git') && !RECORDS.has(rel) ? pathState(projectRoot, rel) : 'blocked';
    const differs = state === 'file' && !readFileSync(join(projectRoot, rel)).equals(data);
    if (state === 'missing' || (mode === 'all' && differs)) {
      mkdirSync(dirname(join(projectRoot, rel)), { recursive: true });
      writeFileSync(join(projectRoot, rel), data);
      result.restored.push(rel);
    } else if (state !== 'file' || differs) result.skipped.push(rel);
  }
  return result;
}
