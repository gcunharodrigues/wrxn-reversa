#!/usr/bin/env node
import { createHash } from 'node:crypto';
import { lstat, mkdir, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

// JSON syntax is a subset of YAML. Keep one registry without a runtime parser dependency.
const pins = JSON.parse(await readFile(new URL('../references/vendor-pins.yaml', import.meta.url), 'utf8'));
const [mode, output, ...arguments_] = process.argv.slice(2);
const highchartsAuthorized = arguments_.includes('--authorize-highcharts');
const targets = arguments_.filter(arg => arg !== '--authorize-highcharts');
const hash = bytes => createHash('sha256').update(bytes).digest('hex');

if (!['prepare', 'verify'].includes(mode) || !output || !targets.length) {
  console.error('Usage: node vendor-assets.mjs <prepare|verify> <output-dir> <skill-or-pin>... [--authorize-highcharts]');
  process.exit(2);
}

const selected = new Set();
function select(id) {
  if (selected.has(id)) return;
  const pin = Object.hasOwn(pins.libs, id) && pins.libs[id];
  if (!pin) throw new Error(`Unknown vendor pin: ${id}.`);
  selected.add(id);
  for (const dep of pin.requires) select(dep);
}

async function type(path) {
  try {
    const stat = await lstat(path);
    return stat.isDirectory() ? 'directory' : stat.isFile() && stat.nlink === 1 ? 'file' : 'blocked';
  } catch (error) {
    if (error.code === 'ENOENT') return 'missing';
    throw error;
  }
}

async function verify(root, file) {
  for (const path of [root, join(root, 'assets'), join(root, 'assets', 'vendor')]) {
    const kind = await type(path);
    if (kind === 'missing') return 'missing';
    if (kind !== 'directory') return 'blocked';
  }
  const dest = join(root, file.local);
  const kind = await type(dest);
  if (kind === 'missing') return kind;
  if (kind !== 'file') return 'blocked';
  return hash(await readFile(dest)) === file.sha256 ? null : 'SHA-256 mismatch';
}

async function prepare(root, file) {
  const dest = join(root, file.local);
  for (const url of [file.url, ...file.fallbacks]) {
    let bytes;
    try {
      const response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(15000) });
      if (!response.ok) continue;
      bytes = Buffer.from(await response.arrayBuffer());
    } catch {
      continue;
    }
    if (hash(bytes) !== file.sha256) continue;
    if (await verify(root, file) === 'blocked') return 'blocked';
    const parent = dirname(dest);
    await mkdir(parent, { recursive: true });
    const stage = await mkdtemp(join(parent, '.prepare-'));
    try {
      const temp = join(stage, 'asset');
      await writeFile(temp, bytes);
      await rename(temp, dest);
    } finally {
      await rm(stage, { recursive: true });
    }
    return null;
  }
  return 'no source returned bytes matching the pinned SHA-256';
}

const root = resolve(output);
const vendorMissing = [];
try {
  for (const target of targets) {
    for (const id of Object.hasOwn(pins.usage, target) ? pins.usage[target] : [target]) select(id);
  }
  for (const id of selected) {
    for (const file of pins.libs[id].files) {
      let reason = await verify(root, file);
      if (reason && reason !== 'blocked' && mode === 'prepare') {
        reason = id.startsWith('highcharts') && !highchartsAuthorized
          ? 'confirm applicable Highcharts license before preparation'
          : await prepare(root, file);
      }
      if (reason) vendorMissing.push({ asset: file.local, reason });
    }
  }
} catch (error) {
  console.error(error.message);
  process.exitCode = 2;
}
console.log(JSON.stringify({ vendorMissing }, null, 2));
if (vendorMissing.length) {
  console.error('Resolve each listed asset with the explicit prepare phase before generating the affected page.');
  process.exitCode ||= 1;
}
