import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, renameSync, rmSync, symlinkSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, posix, relative } from 'node:path';
import { buildManifest, hashFile, indexManifest, isUnder, normalizeRel } from './manifest.js';
import { isSafeRel, pathState, walkTree } from './reconcile.js';

export const CANONICAL_SKILLS_DIR = '.agents/skills';
const MODES = new Set(['copy', 'symlink']);
const LINK_REFUSALS = new Set(['EPERM', 'EACCES', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EINVAL']);

export function skillRoots(engines) {
  return [...new Set([CANONICAL_SKILLS_DIR, ...engines.map(engine => engine.skillsDir)])];
}

export function resolveSkillsMode(args = [], state = {}, platform = process.platform) {
  const copy = args.includes('--copy');
  const link = args.includes('--symlink');
  if (copy && link) throw new Error('Use either --copy or --symlink, not both.');
  if (Object.hasOwn(state, 'skills_mode') && !MODES.has(state.skills_mode)) {
    throw new Error('Invalid skills_mode in .reversa/state.json. Expected copy or symlink.');
  }
  return copy ? 'copy' : link ? 'symlink' : state.skills_mode ?? (platform === 'win32' ? 'copy' : 'symlink');
}

function linkTarget(mirror, canonical) {
  return normalizeRel(relative(dirname(mirror), canonical));
}

function gitLink(root, rel) {
  try {
    const staged = execFileSync('git', ['--literal-pathspecs', 'ls-files', '--stage', '-z', '--', rel], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    });
    const entry = /^120000 [a-f0-9]+ 0\t([^\0]+)\0$/.exec(staged);
    return entry?.[1] === rel;
  } catch { return false; }
}

export function ownedMirror(root, mirror, canonical, links) {
  if (!isSafeRel(mirror) || !isSafeRel(canonical) || !Object.hasOwn(links, mirror)) return null;
  const recorded = links[mirror];
  if (typeof recorded !== 'string' || isAbsolute(recorded) || normalizeRel(recorded) !== linkTarget(mirror, canonical)) return null;
  const type = pathState(root, mirror);
  const path = join(root, mirror);
  if (type === 'symlink' && readlinkSync(path) === recorded) return { type, recorded };
  if (type === 'file' && readFileSync(path).equals(Buffer.from(recorded)) && gitLink(root, mirror)) return { type, recorded };
  return null;
}

function tree(root, rel, recordHash) {
  const rows = [];
  for (const leaf of walkTree(join(root, rel), '', { directories: true })) {
    const path = `${rel}/${leaf.rel}`;
    const type = pathState(root, path);
    if (type === 'dir') rows.push({ path, type });
    else if (type === 'file') rows.push({ path, type, ...(recordHash ? { hash: hashFile(join(root, path)) } : {}) });
    else return { conflict: path };
  }
  return { rows: rows.sort((a, b) => a.path < b.path ? -1 : a.path > b.path ? 1 : 0) };
}

function intactCopy(root, rel, index, owned) {
  if (!owned.has(rel)) return { conflict: rel };
  const current = tree(root, rel, true);
  if (current.conflict) return current;
  const dirs = new Set();
  for (const path of index.keys()) {
    if (!isUnder(path, rel) || path === rel) continue;
    for (let dir = posix.dirname(path); dir !== rel; dir = posix.dirname(dir)) dirs.add(dir);
  }
  for (const { path, type, hash } of current.rows) {
    if (type === 'dir' ? !dirs.has(path) : !index.has(path) || index.get(path).hash !== hash) return { conflict: path };
  }
  return { type: 'dir', rows: current.rows };
}

function classify(root, rel, canonical, links, index, owned) {
  const type = pathState(root, rel);
  if (type === 'missing') return { type };
  const managed = ownedMirror(root, rel, canonical, links);
  if (managed) return managed;
  if (type === 'dir' && !Object.hasOwn(links, rel)) return intactCopy(root, rel, index, owned);
  return { conflict: rel };
}

export function planMirrors(root, engines, ids, state, index, mode) {
  const links = state.skill_links ?? {};
  const owned = new Set((state.created_files ?? []).map(normalizeRel));
  const operations = [];
  for (const dir of skillRoots(engines).slice(1)) {
    for (const id of ids) {
      const rel = `${dir}/${id}`;
      const canonical = `${CANONICAL_SKILLS_DIR}/${id}`;
      const before = classify(root, rel, canonical, links, index, owned);
      const verb = before.conflict ? 'Keep'
        : mode === 'symlink' ? before.type === 'symlink' && pathState(root, `${canonical}/SKILL.md`) === 'file' ? 'Check' : 'Link'
          : before.type === 'dir' ? 'Refresh' : 'Copy';
      operations.push({ id, dir, rel, canonical, before, verb, mode });
    }
  }
  return { operations, links, index, owned };
}

export function previewMirrors(plan) {
  for (const { verb, rel, before } of plan.operations) {
    if (verb === 'Check') continue;
    const note = before.conflict ? ` (conflict: ${before.conflict})` : verb === 'Link' ? ' (copy if linking is unavailable)' : '';
    console.log(`  ${verb} ${rel}${note}`);
  }
}

function replaceMirror(root, op, unchanged, { symlink = symlinkSync, rename = renameSync }) {
  const dest = join(root, op.rel);
  if (!unchanged()) return { changed: true };
  mkdirSync(dirname(dest), { recursive: true });
  const transaction = mkdtempSync(join(dirname(dest), `.${basename(dest)}.reversa-`));
  const next = join(transaction, 'next');
  const old = join(transaction, 'previous');
  let backup = false;
  let installed = false;
  let result;
  try {
    const target = linkTarget(op.rel, op.canonical);
    let fallback;
    if (op.mode === 'symlink') {
      try { symlink(target, next, 'dir'); }
      catch (error) { if (!LINK_REFUSALS.has(error.code)) throw error; fallback = error.code; }
    }
    let files;
    if (op.mode === 'copy' || fallback) {
      const source = tree(root, op.canonical, false);
      if (source.conflict) throw new Error(`Cannot copy non-regular entry ${source.conflict}.`);
      cpSync(join(root, op.canonical), next, { recursive: true, force: false, errorOnExist: true });
      files = source.rows.filter(row => row.type === 'file').map(row => row.path);
    }
    if (!unchanged()) return { changed: true };
    if (op.before.type !== 'missing') {
      rename(dest, old);
      backup = true;
    }
    try { rename(next, dest); }
    catch (error) {
      if (backup) {
        try {
          if (pathState(root, op.rel) !== 'missing') throw new Error('The destination was recreated.');
          rename(old, dest);
          backup = false;
        } catch {
          throw new Error(`Replacement failed (${error.code ?? error.message}); preserved previous entry at ${old}.`, { cause: error });
        }
      }
      throw error;
    }
    installed = true;
    result = files ? { files, fallback } : { target };
  } finally {
    if (installed || !backup) {
      try { rmSync(transaction, { recursive: true, force: true }); }
      catch (error) { if (installed) result.cleanup = transaction; else throw error; }
    }
  }
  return result;
}

export function recordChanges(root, manifest, writer, { written, removed } = { written: [], removed: [] }) {
  for (const { dropKey } of written) if (dropKey) delete manifest[dropKey];
  for (const { key } of removed) delete manifest[key];
  const keys = indexManifest(manifest);
  for (const [key, hash] of Object.entries(buildManifest(root, writer.manifestPaths))) {
    manifest[keys.get(normalizeRel(key))?.key ?? key] = hash;
  }
}

export function applyMirrors(root, plan, manifest, writer, operations = {}) {
  const links = { ...plan.links };
  const counts = { linked: 0, copied: 0, fallback: 0, kept: 0, failed: 0 };
  const canonicalIndex = indexManifest(manifest);
  for (const op of plan.operations) {
    if (op.before.conflict) { counts.kept++; continue; }
    const unchanged = () => JSON.stringify(op.before) === JSON.stringify(classify(root, op.rel, op.canonical, plan.links, plan.index, plan.owned));
    try {
      if (!unchanged()) {
        console.log(`  Kept ${op.rel} (changed since preview)`);
        counts.kept++;
        continue;
      }
      if (pathState(root, `${op.canonical}/SKILL.md`) !== 'file') throw new Error(`Unusable canonical skill ${op.canonical}.`);
      if (op.mode === 'symlink' && op.before.type === 'symlink') { counts.kept++; continue; }
      if (op.verb === 'Refresh') {
        const subset = new Map([...plan.index].filter(([rel]) => isUnder(rel, op.rel)));
        const refresh = writer.planSkill(op.id, op.dir, subset);
        const { written, removed } = writer.applyPlan(refresh, subset);
        for (const { key } of removed) delete manifest[key];
        for (const { rel } of written) manifest[subset.get(rel)?.key ?? rel] = hashFile(join(root, rel));
        counts.kept++;
        continue;
      }
      const result = replaceMirror(root, op, unchanged, operations);
      if (result.changed) { console.log(`  Kept ${op.rel} (changed during staging)`); counts.kept++; continue; }
      for (const [rel, entry] of plan.index) if (isUnder(rel, op.rel)) delete manifest[entry.key];
      writer.recordSkillRoot(op.rel);
      if (result.target) {
        links[op.rel] = result.target;
        counts.linked++;
      } else {
        delete links[op.rel];
        for (const source of result.files) {
          const baseline = canonicalIndex.get(source);
          if (baseline) manifest[op.rel + source.slice(op.canonical.length)] = baseline.hash;
        }
        counts.copied++;
        if (result.fallback) {
          counts.fallback++;
          console.log(`  Copied ${op.rel} (link unavailable: ${result.fallback})`);
        }
      }
      if (result.cleanup) console.log(`  Kept transaction backup at ${result.cleanup}; inspect it before removing.`);
    } catch (error) {
      counts.failed++;
      console.warn(`  Cannot install ${op.rel}: ${error.message}`);
    }
  }
  return { links, counts };
}

export function describeSkillLayout(mode, { linked, copied, kept, fallback, failed }) {
  console.log(`  Skills (${mode}): ${linked} linked, ${copied} copied (${fallback} fallback), ${kept} kept, ${failed} failed.`);
}
