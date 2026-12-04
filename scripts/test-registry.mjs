// Repository registry of a hub: `repo add`, `repo remove`, `repo list` (R8 to R12).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, realpathSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { addRepository, listRepositories, removeRepository, readRegistry } from '../lib/installer/registry.js';
import { hashContent } from '../lib/installer/manifest.js';

const CLI = fileURLToPath(new URL('../bin/reversa.js', import.meta.url));
const VERSION = '1.11.1';
const root = realpathSync(mkdtempSync(join(tmpdir(), 'reversa-registry-')));
const hub = join(root, 'shop-specs');
const satellite = join(root, 'shop-web');

const json = path => JSON.parse(readFileSync(path, 'utf8'));
const state = dir => json(join(dir, '.reversa', 'state.json'));
const writeState = (dir, data) => {
  mkdirSync(join(dir, '.reversa', '_config'), { recursive: true });
  writeFileSync(join(dir, '.reversa', 'state.json'), JSON.stringify(data));
};
const gitInit = dir => {
  mkdirSync(dir, { recursive: true });
  const run = spawnSync('git', ['init', '-q'], { cwd: dir });
  if (run.error || run.status !== 0) mkdirSync(join(dir, '.git'));
};
// A minimal installation: the registry reads only the installation record and the manifest.
const installation = (dir, fields) => {
  gitInit(dir);
  writeState(dir, { version: VERSION, skills_language: 'pt', active: null, completed: [], ...fields });
  const skill = '.agents/skills/reversa/SKILL.md';
  mkdirSync(join(dir, '.agents/skills/reversa'), { recursive: true });
  writeFileSync(join(dir, skill), 'Skill\n');
  writeFileSync(join(dir, '.reversa/_config/files-manifest.json'), JSON.stringify({ [skill]: hashContent('Skill\n') }));
};
const refused = async (promise, code) => {
  await assert.rejects(promise, error => {
    assert.equal(error.code, code, error.message);
    return true;
  });
};
const problems = () => listRepositories(hub)[0].problems.join('\n');

try {
  installation(hub, {});
  installation(satellite, { role: 'satellite', skills_language: 'en' });

  // R10: the ID matches [a-z][a-z0-9-]{1,31} and `hub` is reserved.
  for (const id of ['Web', 'w', '1web', 'web_1', `w${'x'.repeat(32)}`, 'hub', '']) {
    await refused(addRepository(hub, id, '../shop-web'), 'invalid_id');
  }
  // R10: the path must be a Git repository with a satellite installation of the same version.
  await refused(addRepository(hub, 'web', '../missing'), 'not_found');
  await refused(addRepository(hub, 'web', '.'), 'hub_itself');
  mkdirSync(join(root, 'plain'));
  await refused(addRepository(hub, 'web', '../plain'), 'not_git');
  gitInit(join(root, 'bare-code'));
  await refused(addRepository(hub, 'web', '../bare-code'), 'not_installed');
  installation(join(root, 'other-standalone'), {});
  await refused(addRepository(hub, 'web', '../other-standalone'), 'not_satellite');
  installation(join(root, 'old-satellite'), { role: 'satellite', version: '1.10.0' });
  await refused(addRepository(hub, 'web', '../old-satellite'), 'version_mismatch');
  // A satellite is never a hub.
  await refused(addRepository(satellite, 'specs', '../shop-specs'), 'hub_not_standalone');
  assert.deepEqual(readRegistry(hub).repositories, []);

  // R8, R9: a valid satellite is written in both places; a different skills language is reported.
  const added = await addRepository(hub, 'web', '../shop-web', { now: '2026-12-04T12:00:00.000Z' });
  assert.match(added.warnings.join('\n'), /skills language English differs from the hub's Português/);
  assert.deepEqual(json(join(hub, '.reversa/repositories.json')), {
    'schema-version': 1,
    repositories: [{ id: 'web', path: '../shop-web', kind: 'satellite', 'added-at': '2026-12-04T12:00:00.000Z' }],
  });
  assert.deepEqual(state(satellite).coordinator, { path: '../shop-specs', 'repository-id': 'web' });
  assert.equal(problems(), '');
  // One registration per path.
  await refused(addRepository(hub, 'web-2', '../shop-web'), 'duplicate_path');
  // A satellite coordinated by another existing hub is refused.
  installation(join(root, 'second-hub'), {});
  await refused(addRepository(join(root, 'second-hub'), 'web', '../shop-web'), 'other_hub');

  // R12: version difference, edited skill files, and a moved satellite are reported.
  writeState(satellite, { ...state(satellite), version: '1.12.0' });
  assert.match(problems(), /version 1\.12\.0 differs from the hub's 1\.11\.1/);
  writeState(satellite, { ...state(satellite), version: VERSION });
  writeFileSync(join(satellite, '.agents/skills/reversa/SKILL.md'), 'Edited\n');
  assert.match(problems(), /1 skill file\(s\) differ from its bundle/);
  writeFileSync(join(satellite, '.agents/skills/reversa/SKILL.md'), 'Skill\n');
  renameSync(satellite, join(root, 'web-moved'));
  assert.match(problems(), /no satellite installation at \.\.\/shop-web: moved or removed/);

  // The CLI shows the same report and fails on a refusal.
  const cli = (...args) => spawnSync(process.execPath, [CLI, ...args], { cwd: hub, encoding: 'utf8', timeout: 10000 });
  const list = cli('repo', 'list');
  assert.equal(list.status, 0, list.stderr);
  assert.match(list.stdout, /web +\.\.\/shop-web/);
  assert.match(list.stdout, /moved or removed/);
  const bad = cli('repo', 'add', 'Web', '../web-moved');
  assert.equal(bad.status, 1);
  assert.match(bad.stdout, /Invalid repository ID "Web"/);

  // Recovery after a move: `repo add` again with the new path.
  const again = cli('repo', 'add', 'web', '../web-moved');
  assert.equal(again.status, 0, again.stdout + again.stderr);
  assert.equal(readRegistry(hub).repositories[0].path, '../web-moved');
  assert.deepEqual(state(join(root, 'web-moved')).coordinator, { path: '../shop-specs', 'repository-id': 'web' });
  assert.equal(problems(), '');

  // `repo remove` clears both records; an unknown ID is refused.
  await refused(removeRepository(hub, 'api'), 'not_registered');
  const removed = await removeRepository(hub, 'web');
  assert.equal(removed.cleared, true);
  assert.deepEqual(readRegistry(hub).repositories, []);
  assert.ok(!('coordinator' in state(join(root, 'web-moved'))));
  assert.match(cli('repo', 'list').stdout, /No repositories registered/);
  console.log('  ✓ repository registry');
} finally {
  rmSync(root, { recursive: true, force: true });
}
