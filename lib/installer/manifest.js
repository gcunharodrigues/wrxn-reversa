import { createHash } from 'crypto';
import { readFileSync, existsSync, writeFileSync, mkdirSync, statSync } from 'fs';
import { join, dirname } from 'path';
import { readJsonSafe } from '../utils/json-safe.js';

export function hashFile(filePath) {
  if (!existsSync(filePath)) return null;
  if (statSync(filePath).isDirectory()) return null;
  return hashContent(readFileSync(filePath));
}

export function hashContent(content) {
  return createHash('sha256').update(content).digest('hex');
}

// Manifest keys keep the separators of the platform that wrote them.
// Every comparison goes through this form; the stored keys never change.
export function normalizeRel(relPath) {
  return relPath.replace(/\\/g, '/');
}

// True when relPath is relDir itself or lies inside it. Matches whole path
// segments: `skills/reversa-forward-autonomous` is not under `skills/reversa-forward`.
export function isUnder(relPath, relDir) {
  const path = normalizeRel(relPath);
  const dir = normalizeRel(relDir).replace(/\/+$/, '');
  return path === dir || path.startsWith(dir + '/');
}

// Map of normalized path → { key, hash }, where `key` is the stored key.
export function indexManifest(manifest) {
  const index = new Map();
  for (const [key, hash] of Object.entries(manifest)) {
    index.set(normalizeRel(key), { key, hash });
  }
  return index;
}

// Accepts relative paths; stores them as relative keys in the manifest.
// Always use this signature — never pass absolute paths.
export function buildManifest(projectRoot, relPaths) {
  const manifest = {};
  for (const relPath of relPaths) {
    const absPath = join(projectRoot, relPath);
    const hash = hashFile(absPath);
    if (hash) manifest[relPath] = hash;
  }
  return manifest;
}

export function saveManifest(projectRoot, manifest) {
  const manifestPath = join(projectRoot, '.reversa', '_config', 'files-manifest.json');
  mkdirSync(dirname(manifestPath), { recursive: true });
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2), 'utf8');
}

export function loadManifest(projectRoot) {
  const manifestPath = join(projectRoot, '.reversa', '_config', 'files-manifest.json');
  if (!existsSync(manifestPath)) return {};
  try {
    return readJsonSafe(manifestPath);
  } catch {
    return {};
  }
}
