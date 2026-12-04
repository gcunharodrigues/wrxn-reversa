import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdirSync, readFileSync, readlinkSync, realpathSync, readdirSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import install from '../lib/commands/install.js';
import runUpdate from '../lib/commands/update.js';
import addEngine from '../lib/commands/add-engine.js';
import uninstall from '../lib/commands/uninstall.js';
import { ENGINES } from '../lib/installer/detector.js';
import { hashFile, indexManifest, loadManifest, saveManifest } from '../lib/installer/manifest.js';
import { applyMirrors, planMirrors, resolveSkillsMode } from '../lib/installer/skill-layout.js';
import { Writer } from '../lib/installer/writer.js';

// The layout cases cover the preservation path of `update --keep-edits`.
const update = (args = []) => runUpdate(args.includes('--copy') && args.includes('--symlink') ? args : [...args, '--keep-edits']);

const canonical = '.agents/skills';
const mirror = '.claude/skills';
const statePath = '.reversa/state.json';
const text = file => readFileSync(file, 'utf8');
const state = () => JSON.parse(text(statePath));
const manifest = () => indexManifest(loadManifest(process.cwd()));
const skill = (root, id) => `${root}/${id}/SKILL.md`;

function useFile(input) {
  const run = spawnSync('git', input.args, { input: input.body, encoding: 'utf8', timeout: 3000 });
  assert.equal(run.status, 0, run.stderr);
  return run.stdout.trim();
}

export async function testLinkedLayout(select) {
  select.install(['codex']);
  await install(['--symlink']);
  const id = 'reversa-forward';
  const base = skill(canonical, id);
  const view = skill(mirror, id);
  const original = text(base);
  const originalHash = manifest().get(base).hash;
  assert.ok(!existsSync(mirror));
  select.add(['claude-code', 'kiro']);
  await addEngine();
  for (const root of [mirror, '.kiro/skills']) {
    const path = `${root}/${id}`;
    assert.ok(lstatSync(path).isSymbolicLink());
    assert.equal(readlinkSync(path), `../../.agents/skills/${id}`);
    assert.equal(realpathSync(path), realpathSync(`${canonical}/${id}`));
    assert.equal(state().skill_links[path], readlinkSync(path));
    assert.ok(!manifest().has(skill(root, id)));
  }
  assert.equal(text(view), original);
  assert.equal(text(`${mirror}/${id}/agents/openai.yaml`), text(`${canonical}/${id}/agents/openai.yaml`));
  assert.ok(existsSync(skill(mirror, 'reversa-plan')));
  const position = { flow: 'forward', orchestrator: id, agent: id, skill_path: realpathSync(view),
    step: 'Inspect linked skill', step_index: null, step_total: null, status: 'ready' };
  const run = spawnSync(process.execPath, [`${mirror}/reversa/scripts/session-state.mjs`, realpathSync('.')], {
    input: JSON.stringify({ op: 'claim', identity: { harness: 'omp', session: 'links' }, position }), encoding: 'utf8', timeout: 3000,
  });
  assert.equal(run.status, 0, run.stderr + run.stdout);
  const { generation } = JSON.parse(run.stdout);
  const release = spawnSync(process.execPath, [`${mirror}/reversa/scripts/session-state.mjs`, realpathSync('.')], {
    input: JSON.stringify({ op: 'release', identity: { harness: 'omp', session: 'links' }, generation }), encoding: 'utf8', timeout: 3000,
  });
  assert.equal(release.status, 0, release.stderr + release.stdout);
  writeFileSync(base, original + '\nCanonical edit.\n');
  writeFileSync(`${canonical}/${id}/local.md`, 'Untracked canonical file.\n');
  await update(['--copy']);
  assert.equal(state().skills_mode, 'copy');
  assert.ok(lstatSync(`${mirror}/${id}`).isDirectory());
  assert.equal(text(view), text(base));
  assert.equal(text(`${mirror}/${id}/local.md`), 'Untracked canonical file.\n');
  assert.equal(manifest().get(view).hash, originalHash);
  assert.ok(!manifest().has(`${mirror}/${id}/local.md`));
  await update(['--symlink']);
  assert.equal(state().skills_mode, 'symlink');
  assert.ok(lstatSync(`${mirror}/${id}`).isDirectory(), 'copies of local changes cannot be replaced');
  assert.ok(lstatSync(`${mirror}/reversa-scout`).isSymbolicLink());
  assert.equal(manifest().get(view).hash, originalHash);
}

export async function testMirrorMigration({ beforeUpdate }) {
  await assert.rejects(install(['--copy', '--symlink']), /not both/);
  assert.ok(!existsSync('.reversa'));
  await install(['--copy']);
  const legacy = state();
  delete legacy.skills_mode;
  delete legacy.skill_links;
  writeFileSync(statePath, JSON.stringify(legacy));
  const modified = skill(mirror, 'reversa-forward-autonomous');
  const next = `${mirror}/reversa-forward`;
  const unknown = `${mirror}/reversa-add/local.md`;
  const unrecorded = skill(mirror, 'reversa-plan');
  const late = `${mirror}/reversa-quality/local.md`;
  const hashes = loadManifest(process.cwd());
  const index = indexManifest(hashes);
  const baseline = index.get(modified).hash;
  delete hashes[index.get(unrecorded).key];
  saveManifest(process.cwd(), hashes);
  writeFileSync(modified, 'Local edit.\n');
  writeFileSync(unknown, 'Personal note.\n');
  const originalState = text(statePath);
  await update(['--copy', '--symlink']);
  assert.equal(process.exitCode, 1);
  assert.equal(text(statePath), originalState);
  beforeUpdate(() => writeFileSync(late, 'Appeared while preview was open.\n'));
  await update(['--symlink']);
  beforeUpdate(undefined);
  await update();
  assert.ok(lstatSync(next).isSymbolicLink());
  assert.ok(!manifest().has(`${next}/SKILL.md`));
  assert.equal(text(modified), 'Local edit.\n');
  assert.equal(text(unknown), 'Personal note.\n');
  assert.equal(text(late), 'Appeared while preview was open.\n');
  assert.equal(manifest().get(modified).hash, baseline);
  assert.ok(!manifest().has(unrecorded));
  await install(['--symlink', '--keep-edits']);
  assert.ok(lstatSync(next).isSymbolicLink());
  assert.equal(text(modified), 'Local edit.\n');
}

export async function testMirrorUninstall() {
  await install(['--symlink']);
  const owned = `${mirror}/reversa-scout`;
  const retargeted = `${mirror}/reversa-add`;
  const gitPlaceholder = `${mirror}/reversa-audit`;
  const fakePlaceholder = `${mirror}/reversa-plan`;
  mkdirSync('outside');
  writeFileSync('outside/SKILL.md', 'Do not follow the link\n');
  unlinkSync(retargeted);
  symlinkSync(join(process.cwd(), 'outside'), retargeted, 'dir');
  rmSync(`${canonical}/reversa-scout`, { recursive: true });
  assert.ok(lstatSync(owned).isSymbolicLink() && !existsSync(owned));
  useFile({ args: ['init', '-q'] });
  for (const [path, mode] of [[gitPlaceholder, '120000'], [fakePlaceholder, '100644']]) {
    const raw = readlinkSync(path);
    unlinkSync(path);
    writeFileSync(path, raw);
    const hash = useFile({ args: ['hash-object', '-w', '--stdin'], body: raw });
    useFile({ args: ['update-index', '--add', '--cacheinfo', `${mode},${hash},${path}`] });
  }
  const fake = text(fakePlaceholder);
  await update(['--copy']);
  assert.ok(lstatSync(owned).isDirectory());
  assert.ok(lstatSync(gitPlaceholder).isDirectory());
  assert.equal(text(fakePlaceholder), fake);
  await update(['--symlink']);
  rmSync(`${canonical}/reversa-scout`, { recursive: true });
  assert.ok(lstatSync(owned).isSymbolicLink() && !existsSync(owned));
  await uninstall();
  assert.throws(() => lstatSync(owned), { code: 'ENOENT' });
  assert.ok(lstatSync(retargeted).isSymbolicLink());
  assert.equal(text('outside/SKILL.md'), 'Do not follow the link\n');
  assert.equal(text(fakePlaceholder), fake);
}

export async function testMirrorRollback() {
  assert.equal(resolveSkillsMode([], {}, 'win32'), 'copy');
  await install(['--copy']);
  const root = process.cwd();
  const writer = new Writer(root);
  const engines = ENGINES.filter(engine => engine.id === 'claude-code');
  const id = 'reversa-scout';
  const file = skill(mirror, id);
  const before = text(file);
  const hashes = loadManifest(root);
  const opts = planMirrors(root, engines, [id], state(), indexManifest(hashes), 'symlink');
  const result = applyMirrors(root, opts, hashes, writer, {
    symlink: () => { throw Object.assign(new Error('Link privilege not held'), { code: 'EPERM' }); },
  });
  assert.equal(result.counts.fallback, 1);
  assert.ok(lstatSync(`${mirror}/${id}`).isDirectory());
  assert.equal(text(file), before);
  assert.equal(result.links[`${mirror}/${id}`], undefined);
  const beforeFiles = readdirSync(mirror).sort();
  const failed = applyMirrors(root, opts, hashes, writer, {
    rename: (from, to) => {
      if (from.endsWith('/next')) throw Object.assign(new Error('Final rename denied'), { code: 'EIO' });
      renameSync(from, to);
    },
  });
  assert.equal(failed.counts.failed, 1);
  assert.equal(text(file), before);
  assert.deepEqual(readdirSync(mirror).sort(), beforeFiles);
  assert.equal(indexManifest(hashes).get(file).hash, hashFile(file));
}
