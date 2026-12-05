import assert from 'node:assert/strict';
import { existsSync, linkSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, readlinkSync, realpathSync, readdirSync, renameSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import inquirer from 'inquirer';
import install from '../lib/commands/install.js';
import runUpdate from '../lib/commands/update.js';
import addEngine from '../lib/commands/add-engine.js';
import uninstall from '../lib/commands/uninstall.js';
import showStatus from '../lib/commands/status.js';
import setRole from '../lib/commands/role.js';
import { hashContent, hashFile, indexManifest, loadManifest, saveManifest } from '../lib/installer/manifest.js';
import { findBlock, removeRange, renderCard } from '../lib/installer/entry-block.js';
import { getPackageInfo } from '../lib/utils/package-info.js';
import { listBackups, readBackup, restoreBackup } from '../lib/installer/backup.js';
import { testLinkedLayout, testMirrorMigration, testMirrorUninstall, testMirrorRollback } from './installer-layout-cases.mjs';

// Run the command paths in a subprocess to verify their real console output.
// Only the interactive answers and the registry response are substituted.
const script = fileURLToPath(import.meta.url);
const { values } = parseArgs({ options: { scenario: { type: 'string' } } });
const STATE = '.reversa/state.json';
const CLI = fileURLToPath(new URL('../bin/reversa.js', import.meta.url));
const SETUP = '.reversa/setup.json';
const SUMMARY = '.reversa/_config/manifest.yaml';
const VERSION = '.reversa/version';
const MANIFEST = '.reversa/_config/files-manifest.json';
const CLAUDE = '.claude/skills';
const SHARED = '.agents/skills';
const CUSTOM = `${CLAUDE}/reversa-forward-autonomous/SKILL.md`;
const RESTORE = `${CLAUDE}/reversa-forward/SKILL.md`;
const SAME_SKILL = `${SHARED}/reversa-forward-autonomous/agents/openai.yaml`;
const SHARED_RESTORE = `${SHARED}/reversa-forward/SKILL.md`;
const LOST_HASH = `${CLAUDE}/reversa-add/SKILL.md`;
const OWN_NOTE = `${CLAUDE}/reversa-add/notes.md`;
const OLD = `${SHARED}/reversa-add/old/obsolete.txt`;
const OLD_EDITED = `${SHARED}/reversa-add/edited-obsolete.txt`;
const RETIRED = `${SHARED}/reversa-retired-test/SKILL.md`;
const FORWARD_ASSET = '.reversa/templates/roadmap-template.md';
const STACK_REFERENCE = `${SHARED}/reversa/references/stack-record.md`;
const LINK = `${CLAUDE}/reversa-add/linked`;
const SKILL_LINK = `${CLAUDE}/reversa-scout`;
const SAFE_OUTPUT = '_reversa_sdd/screen.md';
const DELEGATIONS = '.reversa/context/delegations/.gitignore';
// Files of a standalone installation that a satellite never gets (R3).
const HUB_ONLY = ['.reversa/plan.md', '.reversa/hooks.yml', '.reversa/setup.json', '.reversa/config.toml',
  '.reversa/config.user.toml', '.reversa/templates', '_reversa_sdd', '_reversa_forward', DELEGATIONS];
const WORKER_CARD = { pt: /## Papel deste repositório\n/, en: /## Role of this repository\n/ };
const ROUTING_CARD = { pt: /## Roteamento\n/, en: /## Routing\n/ };
const SATELLITE_POLICY = {
  pt: /Neste repositório satélite, o Reversa guarda os próprios arquivos só em `\.reversa\/`\./,
  en: /In this satellite repository, Reversa keeps its own files only in `\.reversa\/`\./,
};
const CAN_LINK = process.platform !== 'win32';
const text = file => readFileSync(file, 'utf8');
const state = () => JSON.parse(text(STATE));
const setState = data => writeFileSync(STATE, JSON.stringify(data));
const snapshot = files => files.map(text);
const manifest = () => indexManifest(loadManifest(process.cwd()));
const scenario = values.scenario;
// Content of one file inside a backup archive (latest archive of the folder by default).
const backups = dir => listBackups(process.cwd(), dir);
const backed = (dir, rel, archive = backups(dir).at(-1)) => {
  const entry = readBackup(process.cwd(), archive).find(item => item.path === rel);
  assert.ok(entry, `${rel} is missing from ${archive}`);
  return entry.data.toString('utf8');
};
// These scenarios cover the preservation path of `update --keep-edits`.
const KEEP_EDITS = new Set(['update', 'ownership', 'blocks', 'custom-agent-boundaries']);
const update = (args = []) => {
  process.exitCode = 0;
  return runUpdate(KEEP_EDITS.has(scenario) ? [...args, '--keep-edits'] : args);
};

async function fixture() {
  writeFileSync('GEMINI.md', '# Reversa\nUser instructions.\n');
  await install(['--copy']);
  assert.equal(state().package_name, 'wrxn-reversa');
  assert.equal(state().version, getPackageInfo().version);
  assert.ok(state().engines.includes('codex') && existsSync(SHARED_RESTORE));
  // A standalone installation records no role and is the hub of its delegations.
  assert.ok(!('role' in state()));
  assert.ok(manifest().has(DELEGATIONS));
}

// Text of every instruction file that carries the Reversa card.
function cards() {
  const owned = ['.claude/rules/reversa.md', '.agents/rules/reversa.md'].filter(existsSync).map(text);
  return [...owned, ...['AGENTS.md', 'CLAUDE.md'].map(file => findBlock(text(file)).inner)];
}

function assertSatellite(lang) {
  assert.equal(state().role, 'satellite');
  assert.equal(state().skills_language, lang);
  for (const rel of ['.reversa/reversa-config.json', '.reversa/hooks/check-legacy-policy.mjs', VERSION, MANIFEST,
    '.reversa/_config/manifest.yaml', SHARED_RESTORE, `${CLAUDE}/reversa-forward/SKILL.md`, '.claude/agents/impeccable-documenter.md']) {
    assert.ok(existsSync(rel), `A satellite needs ${rel}`);
  }
  for (const rel of HUB_ONLY) assert.ok(!existsSync(rel), `A satellite must not have ${rel}`);
  for (const card of cards()) {
    assert.match(card, WORKER_CARD[lang]);
    assert.doesNotMatch(card, ROUTING_CARD[lang]);
    assert.match(card, SATELLITE_POLICY[lang]);
    assert.doesNotMatch(card, /_reversa_sdd/);
  }
}

// R1 to R5: a satellite installation, then update, add-engine, status, and uninstall keep its role.
async function satelliteCases(lang) {
  skillsLanguage = lang;
  selectedForInstall = ['claude-code', 'codex'];
  await install(['--copy', '--role=satellite']);
  assertSatellite(lang);
  // R7: no flow starts in a satellite.
  const cwd = realpathSync(process.cwd());
  const attempt = spawnSync(process.execPath, [join(cwd, SHARED, 'reversa/scripts/session-state.mjs'), cwd], {
    input: JSON.stringify({ op: 'claim', identity: { harness: 'omp', session: 'worker' }, position: {
      flow: 'forward', orchestrator: 'reversa-forward', agent: 'reversa-forward',
      skill_path: join(cwd, SHARED, 'reversa-forward/SKILL.md'), step: 'Start', step_index: null, step_total: null, status: 'ready' } }),
    encoding: 'utf8', timeout: 3000,
  });
  assert.match(attempt.stdout, /"code":"satellite_checkout"/);
  await update();
  assertSatellite(lang);
  // An install over a satellite is an update and keeps the role, whatever the question says.
  await install(['--copy']);
  assertSatellite(lang);
  selectedForAdd = ['cursor'];
  await addEngine();
  assertSatellite(lang);
  assert.match(text('.cursor/rules/reversa.mdc'), WORKER_CARD[lang]);
  setState({ ...state(), coordinator: { path: '../shop-specs', 'repository-id': 'web' } });
  await showStatus();
  await uninstall();
  for (const rel of [STATE, VERSION, MANIFEST, 'AGENTS.md', 'CLAUDE.md', '.agents/rules/reversa.md', SHARED_RESTORE]) {
    assert.ok(!existsSync(rel), `${rel} should be removed`);
  }
}

// R6: `role set` changes the role of an existing installation.
async function roleCases() {
  await install(['--copy', '--role=satellite']);
  assertSatellite('pt');
  roleAnswer = 'keep';
  await setRole(['set', 'standalone']);
  assertSatellite('pt');
  setState({ ...state(), coordinator: { path: '../shop-specs', 'repository-id': 'web' } });
  roleAnswer = 'switch';
  await setRole(['set', 'standalone']);
  assert.ok(!('role' in state()) && !('coordinator' in state()));
  for (const card of cards()) assert.match(card, ROUTING_CARD.pt);
  for (const rel of ['.reversa/plan.md', '.reversa/hooks.yml', '.reversa/setup.json', '.reversa/config.toml',
    '.reversa/config.user.toml', '.reversa/templates/requirements-template.md', DELEGATIONS]) {
    assert.ok(existsSync(rel), `A standalone installation needs ${rel}`);
  }
  assert.ok(manifest().has(DELEGATIONS) && manifest().has('.reversa/plan.md'));
  // The hub keeps its dispatch records out of Git.
  const git = spawnSync('git', ['init', '-q'], { encoding: 'utf8' });
  if (!git.error) {
    const check = spawnSync('git', ['check-ignore', '-q', '.reversa/context/delegations/D-1.json'], { encoding: 'utf8' });
    assert.equal(check.status, 0, 'dispatch records must be ignored by Git');
  }
  unlinkSync(DELEGATIONS);
  await update();
  assert.ok(existsSync(DELEGATIONS));

  // Refused while the repository has flow state.
  mkdirSync('_reversa_forward/001-cart', { recursive: true });
  await setRole(['set', 'satellite']);
  assert.ok(!('role' in state()));
  assert.equal(process.exitCode, 1);
  process.exitCode = 0;
  rmSync('_reversa_forward', { recursive: true });
  setState({ ...state(), completed: ['reconhecimento'] });
  await setRole(['set', 'satellite']);
  assert.ok(!('role' in state()));
  assert.equal(process.exitCode, 1);
  process.exitCode = 0;
  setState({ ...state(), completed: [] });
  await setRole(['set', 'satellite']);
  assert.equal(state().role, 'satellite');
  for (const card of cards()) assert.match(card, WORKER_CARD.pt);
  await assert.rejects(setRole(['set', 'hub']), /Usage: role set satellite\|standalone/);
}

// Language of the skills, the routing card, and the installed templates.
async function languageCases() {
  const bundled = rel => text(fileURLToPath(new URL(`../${rel}`, import.meta.url)));
  const router = `${SHARED}/reversa-router/SKILL.md`;
  const template = '.reversa/templates/requirements-template.md';
  const english = () => {
    assert.equal(state().skills_language, 'en');
    assert.equal(text(router), bundled('locales/en/agents/reversa-router/SKILL.md'));
    assert.equal(text(`${CLAUDE}/reversa-router/SKILL.md`), text(router));
    // A file with no overlay comes from the source tree.
    assert.equal(text(STACK_REFERENCE), bundled('agents/reversa/references/stack-record.md'));
    assert.equal(text(template), bundled('locales/en/templates/forward/body/requirements-template.md'));
    for (const file of ['AGENTS.md', 'CLAUDE.md']) {
      const block = findBlock(text(file));
      assert.ok(block.status === 'ok' && !block.edited, file);
      assert.match(block.inner, /## Routing\n/);
      assert.match(block.inner, /Reversa keeps its own files in/);
      assert.doesNotMatch(block.inner, /## Roteamento/);
    }
  };
  skillsLanguage = 'en';
  await install(['--copy']);
  english();
  assert.notEqual(text(router), bundled('agents/reversa-router/SKILL.md'));
  await update();
  english();

  // A switch rewrites intact files; --keep-edits keeps an edited one.
  writeFileSync(CUSTOM, 'Local skill edit\n');
  await update(['--lang', 'pt', '--keep-edits']);
  assert.equal(state().skills_language, 'pt');
  assert.equal(text(router), bundled('agents/reversa-router/SKILL.md'));
  assert.equal(text(`${CLAUDE}/reversa-router/SKILL.md`), text(router));
  assert.equal(text(template), bundled('templates/forward/body/requirements-template.md'));
  assert.match(findBlock(text('AGENTS.md')).inner, /## Roteamento\n/);
  assert.equal(text(CUSTOM), 'Local skill edit\n');
  await update(['--lang', 'fr']);
  assert.equal(process.exitCode, 1);
  assert.equal(state().skills_language, 'pt');

  // Without --keep-edits a bundled file that differs is replaced and backed up,
  // an untracked one included; a file the bundle does not ship stays.
  const untracked = `${SHARED}/reversa-plan/SKILL.md`;
  const stale = loadManifest(process.cwd());
  delete stale[manifest().get(untracked).key];
  saveManifest(process.cwd(), stale);
  writeFileSync(untracked, 'Skill from an older bundle\n');
  writeFileSync(OWN_NOTE, 'Local addition\n');
  await update(['--lang=en']);
  english();
  assert.equal(text(CUSTOM), bundled('locales/en/agents/reversa-forward-autonomous/SKILL.md'));
  assert.equal(text(untracked), bundled('locales/en/agents/reversa-plan/SKILL.md'));
  assert.equal(manifest().get(untracked).hash, hashFile(untracked));
  assert.equal(text(OWN_NOTE), 'Local addition\n');
  assert.equal(backed('.reversa/_backup', CUSTOM), 'Local skill edit\n');
  assert.equal(backed('.reversa/_backup', untracked), 'Skill from an older bundle\n');
  assert.deepEqual(readdirSync('.reversa/_backup').filter(name => !name.endsWith('.tar.gz')), []);

  // A backup never goes through a symlink: the file stays as it is.
  if (CAN_LINK) {
    mkdirSync('outside-backups');
    renameSync('.reversa/_backup', 'kept-backups');
    symlinkSync(join(process.cwd(), 'outside-backups'), '.reversa/_backup', 'dir');
    writeFileSync(untracked, 'Edit with no safe backup\n');
    await update();
    assert.equal(text(untracked), 'Edit with no safe backup\n');
    assert.deepEqual(readdirSync('outside-backups'), []);
    unlinkSync('.reversa/_backup');
    renameSync('kept-backups', '.reversa/_backup');
  }

  // An install over an existing installation is an update: no mixed bundle, edited block and template replaced.
  writeFileSync(untracked, 'Stale again\n');
  unlinkSync(STACK_REFERENCE);
  const editedBlock = text('AGENTS.md').replace('## Routing\n', '## Routing edited\n');
  writeFileSync('AGENTS.md', editedBlock);
  writeFileSync(template, 'Edited template\n');
  // The project's own hook list is configuration: it survives the update.
  const hooks = 'schema-version: 1\nbefore-coding:\n  - command: npm test\n    optional: false\n';
  writeFileSync('.reversa/hooks.yml', hooks);
  await install(['--copy']);
  english();
  assert.equal(text('.reversa/hooks.yml'), hooks);
  assert.ok(text('AGENTS.md').includes('## Routing\n') && !text('AGENTS.md').includes('## Routing edited'));
  assert.equal(text(untracked), bundled('locales/en/agents/reversa-plan/SKILL.md'));
  assert.equal(backed('.reversa/_backup', 'AGENTS.md'), editedBlock);
  assert.equal(backed('.reversa/_backup', template), 'Edited template\n');

  // Declining the backup still replaces the file.
  uninstallBackup = false;
  writeFileSync(untracked, 'No backup wanted\n');
  const before = readdirSync('.reversa/_backup').length;
  await update();
  assert.equal(text(untracked), bundled('locales/en/agents/reversa-plan/SKILL.md'));
  assert.equal(readdirSync('.reversa/_backup').length, before);
  uninstallBackup = true;
  await update();
  english();
  assert.equal(text(CUSTOM), bundled('locales/en/agents/reversa-forward-autonomous/SKILL.md'));

}

async function updateCases() {
  await fixture();
  const retiredHelpers = ['.reversa/scripts/sh/prepare-roadmap.sh', '.reversa/scripts/ps/prepare-roadmap.ps1'];
  const editedHelper = '.reversa/scripts/sh/bind-to-extraction.sh';
  const linkedHelper = '.reversa/scripts/ps/bind-to-extraction.ps1';
  const unownedHelper = '.reversa/scripts/ps/verify-prerequisites.ps1';
  const hardlinkedHelper = '.reversa/scripts/sh/verify-prerequisites.sh';
  for (const rel of [...retiredHelpers, editedHelper, linkedHelper, unownedHelper, hardlinkedHelper]) {
    assert.ok(!existsSync(rel), `Fresh install still delivers ${rel}`);
    mkdirSync(dirname(rel), { recursive: true });
    writeFileSync(rel, `Old helper: ${rel}\n`);
  }
  linkSync(hardlinkedHelper, 'local-hardlink');
  const original = state();
  delete original.package_name;
  original.version = '1.3.6';
  original.output_folder = 'custom-specs';
  delete original.entry_blocks['CLAUDE.md'];
  setState(original);
  writeFileSync(VERSION, '1.3.6');
  const copies = snapshot([RESTORE, SAME_SKILL, SHARED_RESTORE, STACK_REFERENCE]);
  for (const path of [RESTORE, SAME_SKILL, SHARED_RESTORE, STACK_REFERENCE, '.claude/rules/reversa.md']) unlinkSync(path);
  unlinkSync('CLAUDE.md');
  const stackRecord = `${original.output_folder}/stack.md`;
  mkdirSync(dirname(stackRecord));
  writeFileSync(stackRecord, '# Project stack\n\nSQLite with raw SQL, approved by the owner.\n');
  writeFileSync(CUSTOM, 'Local skill edit\n');
  writeFileSync(LOST_HASH, 'Old installation lost this baseline\n');
  writeFileSync(OWN_NOTE, 'Local addition\n');
  writeFileSync(FORWARD_ASSET, 'Untracked forward template\n');
  mkdirSync(dirname(OLD));
  writeFileSync(OLD, 'Old intact bundle file\n');
  writeFileSync(OLD_EDITED, 'Old bundle file\n');
  mkdirSync(dirname(RETIRED));
  writeFileSync(RETIRED, 'Retired bundle skill\n');
  const originalManifest = loadManifest(process.cwd());
  delete originalManifest[manifest().get(LOST_HASH).key];
  delete originalManifest[manifest().get(FORWARD_ASSET).key];
  originalManifest[OLD.replaceAll('/', '\\')] = hashFile(OLD);
  originalManifest[OLD_EDITED] = hashFile(OLD_EDITED);
  originalManifest[RETIRED] = hashFile(RETIRED);
  for (const rel of [...retiredHelpers, editedHelper, linkedHelper, hardlinkedHelper]) originalManifest[rel] = hashFile(rel);
  if (CAN_LINK) {
    renameSync(linkedHelper, 'local-powershell');
    symlinkSync(join(process.cwd(), 'local-powershell'), linkedHelper, 'file');
  } else writeFileSync(linkedHelper, 'Local PowerShell edit\n');
  writeFileSync(editedHelper, 'Local shell edit\n');
  saveManifest(process.cwd(), originalManifest);
  writeFileSync(OLD_EDITED, 'Edited obsolete file\n');
  const kept = [CUSTOM, LOST_HASH, OWN_NOTE, 'GEMINI.md', FORWARD_ASSET, OLD_EDITED, stackRecord,
    editedHelper, linkedHelper, unownedHelper, hardlinkedHelper, 'local-hardlink'];
  const before = snapshot(kept);
  if (CAN_LINK) {
    mkdirSync('outside');
    writeFileSync('outside/SKILL.md', 'Not owned by Reversa\n');
    rmSync(SKILL_LINK, { recursive: true });
    symlinkSync(join(process.cwd(), 'outside'), SKILL_LINK, 'dir');
  }
  const oldHash = manifest().get(CUSTOM).hash;
  for (let run = 0; run < 2; run++) {
    await update();
    assert.deepEqual(snapshot(kept), before);
    assert.deepEqual(snapshot([RESTORE, SAME_SKILL, SHARED_RESTORE, STACK_REFERENCE]), copies);
    assert.equal(state().output_folder, original.output_folder);
    assert.ok(!manifest().has(stackRecord));
    assert.equal(manifest().get(CUSTOM).hash, oldHash);
    assert.ok(!manifest().has(LOST_HASH) && !manifest().has(OWN_NOTE) && !manifest().has(FORWARD_ASSET));
    for (const rel of retiredHelpers) assert.ok(!existsSync(rel) && !manifest().has(rel), `Retained obsolete helper ${rel}`);
    for (const rel of [editedHelper, linkedHelper, hardlinkedHelper]) assert.equal(manifest().get(rel).hash, originalManifest[rel]);
    assert.ok(!manifest().has(unownedHelper));
    assert.ok(!existsSync(OLD) && !existsSync(dirname(OLD)) && !manifest().has(OLD));
    assert.ok(!existsSync(dirname(RETIRED)) && !manifest().has(RETIRED));
    assert.equal(findBlock(text('CLAUDE.md')).inner, text('.claude/rules/reversa.md'));
    assert.ok(findBlock(text('CLAUDE.md')).inner.includes('`custom-specs/`'));
    assert.equal(state().package_name, 'wrxn-reversa');
    assert.equal(state().version, getPackageInfo().version);
    assert.equal(text(VERSION), getPackageInfo().version);
    if (CAN_LINK) {
      assert.ok(lstatSync(SKILL_LINK).isSymbolicLink());
      assert.equal(text('outside/SKILL.md'), 'Not owned by Reversa\n');
    }
  }
  assert.deepEqual(registryCalls, Array(2).fill('https://registry.npmjs.org/wrxn-reversa/latest'));
  const beforeCancel = snapshot([STATE, VERSION, MANIFEST, CUSTOM]);
  unlinkSync(RESTORE);
  confirmUpdate = false;
  await update();
  assert.equal(process.exitCode, 1);
  assert.deepEqual(snapshot([STATE, VERSION, MANIFEST, CUSTOM]), beforeCancel);
  assert.ok(!existsSync(RESTORE));
  const saved = state();
  saved.version = '2.0.0';
  setState(saved);
  await update();
  assert.equal(registryCalls.length, 3);
  assert.equal(state().version, '2.0.0');
  // A refused update is a failed request.
  assert.equal(process.exitCode, 1);
  process.exitCode = 0;
  assert.ok(!existsSync(RESTORE));
}

async function uninstallCases() {
  await fixture();
  writeFileSync(CUSTOM, 'Local skill edit\n');
  writeFileSync(OWN_NOTE, 'Local addition\n');
  const config = '.reversa/config.user.toml';
  const context = '.reversa/context/notes.md';
  writeFileSync(config, '# My config\n');
  writeFileSync(context, 'Analysis context\n');
  if (CAN_LINK) symlinkSync(join(process.cwd(), context), LINK);
  mkdirSync(dirname(SAFE_OUTPUT));
  writeFileSync(SAFE_OUTPUT, 'Preserve generated specs\n');
  // Project files stay. Everything inside a Reversa skill folder goes, edited or not, after a backup.
  const kept = [config, context, 'GEMINI.md', SAFE_OUTPUT];
  const before = snapshot(kept);
  const removedEdits = [CUSTOM, OWN_NOTE];
  const edits = snapshot(removedEdits);
  const cancelFiles = [STATE, VERSION, MANIFEST, RESTORE, ...removedEdits, ...kept];
  const beforeCancel = snapshot(cancelFiles);
  uninstallAnswer = 'cancel';
  await uninstall();
  assert.deepEqual(snapshot(cancelFiles), beforeCancel);
  uninstallAnswer = 'remove';

  if (scenario === 'uninstall-outside') {
    setState({ ...state(), output_folder: '../outside' });
    mkdirSync('../outside');
    writeFileSync('../outside/report.md', 'Outside the project\n');
  } else if (scenario === 'uninstall-link') {
    symlinkSync(join(process.cwd(), dirname(SAFE_OUTPUT)), 'specs-link', 'dir');
    setState({ ...state(), output_folder: 'specs-link' });
  }
  await uninstall();
  assert.deepEqual(snapshot(kept), before);
  assert.deepEqual(removedEdits.map(file => backed('_reversa_backup', file)), edits);
  assert.ok(backed('_reversa_backup', SHARED_RESTORE).length > 0);
  assert.equal(backups('_reversa_backup').length, 1);

  for (const file of [STATE, VERSION, MANIFEST, '.reversa/_config/manifest.yaml', RESTORE, ...removedEdits,
    '.claude/rules/reversa.md', '.agents/rules/reversa.md', 'AGENTS.md', 'CLAUDE.md']) {
    assert.ok(!existsSync(file), `${file} should be removed`);
  }
  assert.ok(!existsSync(dirname(RESTORE)), 'empty managed directory should be removed');
  if (CAN_LINK) assert.ok(lstatSync(LINK).isSymbolicLink());
  if (scenario === 'uninstall-outside') assert.equal(text('../outside/report.md'), 'Outside the project\n');
  assert.equal(specsPrompts, scenario === 'uninstall' ? 1 : 0);
  if (scenario !== 'uninstall') return;

  // A new install offers the backup. 'missing' brings back only the user's own files and overwrites nothing.
  restoreAnswer = 'missing';
  await install(['--copy']);
  assert.equal(text(OWN_NOTE), 'Local addition\n');
  assert.notEqual(text(CUSTOM), 'Local skill edit\n');
  restoreAnswer = 'none';
  // 'all' also brings back the edited Reversa file; installation records are never restored.
  const versionNow = text(VERSION);
  const { restored } = restoreBackup(process.cwd(), backups('_reversa_backup').at(-1), 'all');
  assert.equal(text(CUSTOM), 'Local skill edit\n');
  assert.ok(restored.includes(CUSTOM) && !restored.includes(STATE));
  assert.equal(text(VERSION), versionNow);
  // Standard tools open the archive.
  const listing = spawnSync('tar', ['-tzf', backups('_reversa_backup').at(-1)], { encoding: 'utf8' });
  if (!listing.error) assert.ok(listing.status === 0 && listing.stdout.includes(OWN_NOTE), listing.stderr);
}

const OWNER = '# Owner\nKeep me.\n';
const LEGACY_END = 'alterações nesse arquivo são ato exclusivo do usuário.';
const cardOptions = () => ({ outputFolder: state().output_folder, forwardFolder: state().forward_folder });

async function blockCases() {
  writeFileSync('AGENTS.md', OWNER);
  await fixture();
  assert.ok(existsSync('.claude/rules/reversa.md'));
  assert.ok(text('.agents/rules/reversa.md').startsWith('---\nalwaysApply: true\n---\n'));
  let agents = text('AGENTS.md');
  let found = findBlock(agents);
  assert.equal(found.status, 'ok');
  assert.equal(findBlock(text('CLAUDE.md')).inner, text('.claude/rules/reversa.md'));
  assert.equal(found.inner, text('.agents/rules/reversa.md').slice('---\nalwaysApply: true\n---\n\n'.length));
  assert.equal(removeRange(agents, found), OWNER);
  assert.equal(state().entry_blocks['AGENTS.md'].mode, 'merged');
  assert.equal(state().entry_blocks['GEMINI.md'].mode, 'skipped');

  asked.length = 0;
  await install();
  assert.deepEqual(asked, []);
  assert.equal(text('AGENTS.md'), agents);

  const old = '# Reversa\nold card\n';
  writeFileSync('AGENTS.md', `${OWNER}\n<!-- reversa:begin v=0 sha256=${hashContent(old)} -->\n${old}<!-- reversa:end -->\nMore owner text\n`);
  await update();
  agents = text('AGENTS.md');
  found = findBlock(agents);
  assert.equal(found.status, 'ok');
  assert.equal(found.inner, renderCard({ file: 'AGENTS.md', kind: 'block' }, cardOptions()));
  assert.equal(found.start, 0);
  assert.equal(agents.slice(found.end), `${OWNER}\nMore owner text\n`);

  const edited = agents.replace('## Roteamento', '## Roteamento editado');
  writeFileSync('AGENTS.md', edited);
  const gemini = text('GEMINI.md');
  for (let run = 0; run < 2; run++) {
    await update();
    assert.equal(text('AGENTS.md'), edited);
    assert.equal(text('GEMINI.md'), gemini);
  }
  assert.ok(existsSync('.reversa/_config/entry-blocks/AGENTS.md.new'));
  assert.equal(state().entry_blocks['GEMINI.md'].mode, 'skipped');

  const damaged = `${OWNER}<!-- reversa:begin v=1 -->\nbroken\n`;
  writeFileSync('AGENTS.md', damaged);
  await update();
  assert.equal(text('AGENTS.md'), damaged);
  await uninstall();
  assert.equal(text('AGENTS.md'), damaged);
}

async function uninstallBlockCases() {
  writeFileSync('AGENTS.md', OWNER);
  await fixture();
  await uninstall();
  assert.equal(text('AGENTS.md'), OWNER);
  assert.ok(!existsSync('.claude/rules/reversa.md') && !existsSync('.agents/rules/reversa.md'));
}

async function sizeCase() {
  const big = `# Owner\n${'x'.repeat(37 * 1024)}\n`;
  writeFileSync('AGENTS.md', big);
  await fixture();
  const verify = () => {
    const agents = text('AGENTS.md');
    const block = findBlock(agents);
    assert.equal(block.start, 0);
    assert.match(block.inner, /## Roteamento/);
    assert.equal(agents.slice(block.end), big);
    assert.equal(state().entry_blocks['AGENTS.md'].mode, 'merged');
  };
  verify();
  writeFileSync('AGENTS.md', big);
  const previous = state();
  previous.entry_blocks['AGENTS.md'] = { mode: 'skipped' };
  setState(previous);
  await update();
  verify();
}

async function legacyCases() {
  writeFileSync('AGENTS.md', OWNER);
  await fixture();
  // State and files as left by 1.3.7.
  const old = loadManifest(process.cwd());
  for (const file of ['.claude/rules/reversa.md', '.agents/rules/reversa.md']) {
    delete old[manifest().get(file).key];
    unlinkSync(file);
  }
  const legacy = `# Reversa\n\nTexto antigo.\n\n${LEGACY_END}\n`;
  writeFileSync('CLAUDE.md', legacy);
  old['CLAUDE.md'] = hashFile('CLAUDE.md');
  saveManifest(process.cwd(), old);
  writeFileSync('AGENTS.md', `${OWNER}\n\n---\n\n${legacy}`);
  const previous = state();
  delete previous.entry_blocks;
  setState(previous);

  await update();
  assert.equal(findBlock(text('CLAUDE.md')).inner, text('.claude/rules/reversa.md'));
  assert.ok(existsSync('.claude/rules/reversa.md') && existsSync('.agents/rules/reversa.md'));
  const agents = text('AGENTS.md');
  const found = findBlock(agents);
  assert.equal(found.status, 'ok');
  assert.equal(found.start, 0);
  assert.equal(agents.slice(found.end), OWNER);

  writeFileSync('CLAUDE.md', `${legacy}\nMinha regra\n`);
  await update();
  const claude = text('CLAUDE.md');
  const claudeBlock = findBlock(claude);
  assert.equal(claudeBlock.inner, text('.claude/rules/reversa.md'));
  assert.equal(claude.slice(claudeBlock.end), '\nMinha regra\n');
}

async function ownershipCases() {
  await fixture();
  const claim = () => {
    const cwd = realpathSync(process.cwd());
    const runtime = join(cwd, SHARED, 'reversa/scripts/session-state.mjs');
    const position = { flow: 'discovery', orchestrator: 'reversa', agent: 'reversa',
      skill_path: join(cwd, SHARED, 'reversa/SKILL.md'), step: 'Scout', step_index: null, step_total: null, status: 'ready' };
    const attempt = spawnSync(process.execPath, [runtime, cwd], {
      input: JSON.stringify({ op: 'claim', identity: { harness: 'omp', session: 'active-session' }, position }),
      encoding: 'utf8', timeout: 3000,
    });
    assert.equal(attempt.status, 0, attempt.stderr + attempt.stdout);
  };
  ownOnUpdateConfirm = claim;
  await update();
  assert.equal(state().active?.owner.session, 'active-session');
  assert.equal(text(VERSION), getPackageInfo().version);
  const fingerprint = () => readdirSync('.', { recursive: true }).sort()
    .filter(path => lstatSync(path).isFile())
    .map(path => [path, hashFile(path)]);
  const before = fingerprint();
  for (const operation of [install, update, addEngine, uninstall]) {
    await operation();
    assert.deepEqual(fingerprint(), before);
  }
  assert.equal(process.exitCode, 1);
}

async function customAgentBoundaries() {
  const claude = '.claude/agents/impeccable-documenter.md';
  const codex = '.codex/agents/impeccable_documenter.toml';
  const omp = '.omp/agents/impeccable-documenter.md';
  const rule = '.omp/rules/impeccable.md';
  const userFiles = [
    '.claude/agents/impeccable-finish-reviewer.md',
    '.claude/agents/project-review.md',
    '.codex/agents/impeccable_finish_reviewer.toml',
    '.omp/agents/impeccable-finish-reviewer.md',
    '.claude/settings.json',
    '.codex/config.toml',
    '.omp/config.yml',
  ];
  for (const rel of userFiles) {
    mkdirSync(dirname(rel), { recursive: true });
    writeFileSync(rel, `Local configuration for ${rel}\n`);
  }
  const before = snapshot(userFiles);
  const preserve = () => {
    assert.deepEqual(snapshot(userFiles), before);
    for (const rel of userFiles) assert.ok(!manifest().has(rel));
  };

  selectedForInstall = ['claude-code'];
  await install(['--copy']);
  assert.match(findBlock(text('AGENTS.md')).inner, /## Roteamento/);
  const doc = text(claude);
  assert.match(doc, /^---\nname: impeccable-documenter\n/);
  assert.ok(!existsSync(codex) && !existsSync(omp));
  preserve();

  selectedForAdd = ['codex', 'omp'];
  await addEngine();
  assert.deepEqual(state().engines, ['claude-code', 'codex', 'omp']);
  assert.equal(text(codex), text(`${SHARED}/impeccable/agents/impeccable_documenter.toml`));
  assert.match(text(omp), /^---\nname: impeccable-documenter\n[^\n]+\ntools: \["read","write","edit","bash","glob","grep"\]/);
  assert.equal(text(omp).split('\n---\n')[1], doc.split('\n---\n')[1]);
  // `disallowedTools` removes tools from the native set; `tools` lists them.
  assert.match(text('.omp/agents/impeccable-motion-reviewer.md'), /\ntools: \["read","bash","glob","grep"\]\n/);
  assert.match(text(rule), /`tasks\[\]\.agent`/);
  for (const rel of [claude, codex, omp, rule]) {
    assert.ok(state().created_files.includes(rel));
    assert.equal(manifest().get(rel).hash, hashFile(rel));
  }
  preserve();

  const local = 'Edited OMP role\n';
  writeFileSync(omp, local);
  unlinkSync(claude);
  await update();
  assert.equal(text(claude), doc);
  assert.equal(text(omp), local);
  if (CAN_LINK) {
    renameSync('.codex/agents', 'user-codex-agents');
    symlinkSync(join(realpathSync('.'), 'user-codex-agents'), '.codex/agents', 'dir');
  }
  await update();
  preserve();
  await uninstall();
  assert.deepEqual(snapshot(userFiles), before);
  assert.ok(!existsSync(claude) && !existsSync(rule));
  // An edited file that Reversa installed is removed too; the backup keeps the edit.
  assert.ok(!existsSync(omp));
  assert.equal(backed('_reversa_backup', omp), local);
  if (CAN_LINK) {
    assert.ok(lstatSync('.codex/agents').isSymbolicLink() && existsSync(codex));
  } else assert.ok(!existsSync(codex));
}

async function sharedDirectoryAlias() {
  mkdirSync('skills/existing', { recursive: true });
  writeFileSync('skills/existing/SKILL.md', 'Local skill\n');
  mkdirSync('.agents');
  mkdirSync('.claude');
  symlinkSync('../skills', SHARED, 'dir');
  symlinkSync('../skills', CLAUDE, 'dir');
  await install(['--symlink']);
  const physical = 'skills/reversa-forward/SKILL.md';
  const original = text(physical);
  assert.equal(text(RESTORE), original);
  assert.equal(text(SHARED_RESTORE), original);
  assert.equal(manifest().get(physical).hash, hashFile(physical));
  assert.ok(!manifest().has(SHARED_RESTORE) && !manifest().has(RESTORE));
  assert.deepEqual(state().skill_links, {});
  selectedForAdd = ['kiro'];
  await addEngine();
  const kiro = '.kiro/skills/reversa-forward';
  assert.equal(text(`${kiro}/SKILL.md`), original);
  assert.equal(state().skill_links[kiro], readlinkSync(kiro));
  unlinkSync(physical);
  await update(['--copy']);
  assert.equal(text(physical), original);
  assert.ok(lstatSync(kiro).isDirectory());
  assert.deepEqual(state().skill_links, {});
  await install(['--copy']);
  const before = snapshot([STATE, MANIFEST]);
  mkdirSync('alternate');
  ownOnUpdateConfirm = () => {
    for (const path of [SHARED, CLAUDE]) {
      unlinkSync(path);
      symlinkSync('../alternate', path, 'dir');
    }
  };
  await update();
  assert.equal(process.exitCode, 1);
  assert.deepEqual(snapshot([STATE, MANIFEST]), before);
  assert.deepEqual(readdirSync('alternate'), []);
  await uninstall();
  assert.ok(!existsSync(physical) && !existsSync(`${kiro}/SKILL.md`));
  assert.equal(text('skills/existing/SKILL.md'), 'Local skill\n');
  assert.equal(readlinkSync(SHARED), '../alternate');
  assert.equal(readlinkSync(CLAUDE), '../alternate');
}

async function unsafeSkillDirectory() {
  mkdirSync('../outside-skills');
  mkdirSync('.agents');
  for (const target of ['../../outside-skills', '../missing', '../.agents']) {
    symlinkSync(target, SHARED, 'dir');
    await assert.rejects(install(), /Cannot use \.agents\/skills/);
    assert.ok(!existsSync(STATE) && !existsSync(MANIFEST) && !existsSync('AGENTS.md'));
    assert.equal(readlinkSync(SHARED), target);
    unlinkSync(SHARED);
  }
  assert.deepEqual(readdirSync('../outside-skills'), []);
  mkdirSync(`${SHARED}/impeccable`, { recursive: true });
  await assert.rejects(install(), /existing path is not a usable skill/);
  assert.deepEqual(readdirSync(SHARED), ['impeccable']);
  assert.ok(!existsSync(STATE) && !existsSync(MANIFEST));
}

async function kitFindings() {
  assert.equal(spawnSync('git', ['init', '-q']).status, 0);
  const localIgnore = 'private-output/\n.agents/skills/*\n.claude/skills/*';
  writeFileSync('.gitignore', localIgnore);
  const importOnly = '\uFEFF@./AGENTS.md\r\n\r\n# Project instructions\r\n';
  writeFileSync('CLAUDE.md', importOnly);
  selectedForInstall = ['claude-code', 'codex', 'omp'];
  await fixture();
  assert.equal(text('CLAUDE.md'), importOnly);
  assert.ok(text('.gitignore').startsWith(localIgnore));
  const oldRule = '# Reversa\nOld routing card\n';
  writeFileSync('GEMINI.md', `${OWNER}<!-- reversa:begin v=1.10.0 sha256=${hashContent(oldRule)} -->\n${oldRule}<!-- reversa:end -->\n`);
  const metadata = JSON.parse(text(SETUP));
  const originalDate = '2026-12-01T20:34:33.033Z';
  Object.assign(metadata, { 'reversa-version': '1.3.6', 'installed-at': originalDate, projectSetting: 'Keep me' });
  writeFileSync(SETUP, JSON.stringify(metadata));
  writeFileSync(SUMMARY, `installation:\n  version: 1.3.6\n  installDate: ${originalDate}\n  lastUpdated: ${originalDate}\n\nengines:\n  - claude-code\n  - codex\n`);
  setState({ ...state(), version: '1.10.0', active: null });
  writeFileSync(VERSION, '1.10.0');
  const records = [STATE, VERSION, MANIFEST, SETUP, SUMMARY, 'AGENTS.md', 'CLAUDE.md', 'GEMINI.md'];
  const before = snapshot(records);
  for (const flag of ['--impeccable=invalid', '--impeccable=0.0.0', '--impeccable=skip=typo', '--invalid-review-option']) {
    const invalid = spawnSync(process.execPath, [CLI, 'update', flag], { encoding: 'utf8', timeout: 10000 });
    assert.equal(invalid.status, 1, invalid.stdout + invalid.stderr);
    assert.match(invalid.stdout.trimEnd().split('\n').at(-1), /Update wrote nothing: (Use one --impeccable=skip|Impeccable pin 0\.0\.0 does not match|Unknown update option)/);
    assert.doesNotMatch(invalid.stdout, /interactive terminal|file\(s\) to write/);
  }
  const noTty = spawnSync(process.execPath, [CLI, 'update'], { encoding: 'utf8', timeout: 10000 });
  assert.equal(noTty.status, 1, noTty.stdout + noTty.stderr);
  assert.equal(noTty.stderr, '');
  assert.match(noTty.stdout, /Refresh \.reversa\/version/);
  assert.match(noTty.stdout, /Migrate|Refresh GEMINI\.md/);
  assert.match(noTty.stdout, /file\(s\) to write/);
  assert.doesNotMatch(noTty.stdout, /Apply .* to this installation\?/);
  assert.match(noTty.stdout.trimEnd().split('\n').at(-1), /Update wrote nothing: confirmation requires an interactive terminal/);
  assert.deepEqual(snapshot(records), before);

  const historicalVersion = '4.7.0';
  const component = `${SHARED}/impeccable/reversa-bundle.json`;
  const mirror = `${CLAUDE}/impeccable/reversa-bundle.json`;
  const native = '.claude/agents/impeccable-documenter.md';
  const omit = '.claude/agents/impeccable-motion-reviewer.md';
  for (const rel of [component, mirror]) writeFileSync(rel, JSON.stringify({ version: historicalVersion }));
  writeFileSync(native, 'Version 4.7.0 native definition\n');
  unlinkSync(omit);
  const impeccable = snapshot([component, mirror, native]);
  await update(['--impeccable=skip']);
  assert.equal(process.exitCode, 0);
  assert.equal(text(VERSION), getPackageInfo().version);
  assert.equal(state().version, text(VERSION));
  assert.deepEqual(JSON.parse(text(SETUP)), { ...metadata, 'reversa-version': text(VERSION) });
  assert.match(text(SUMMARY), new RegExp(`version: ${text(VERSION).replaceAll('.', '\\.')}`));
  assert.ok(text(SUMMARY).includes(`installDate: ${originalDate}`));
  assert.match(text(SUMMARY), /engines:\n  - claude-code\n  - codex\n  - omp\n/);
  assert.notEqual(/lastUpdated: (\S+)/.exec(text(SUMMARY))[1], originalDate);
  for (const rel of [SETUP, SUMMARY, VERSION]) assert.equal(manifest().get(rel).hash, hashFile(rel));
  assert.ok(!findBlock(text('GEMINI.md')).edited && !text('GEMINI.md').includes('Old routing card'));
  assert.equal(findBlock(text('GEMINI.md')).inner, renderCard({ file: 'GEMINI.md', kind: 'block' }, cardOptions()));
  assert.equal(text('CLAUDE.md'), importOnly);
  assert.equal(state().entry_blocks['CLAUDE.md'].mode, 'skipped');
  assert.deepEqual(snapshot([component, mirror, native]), impeccable);
  assert.ok(!existsSync(omit));
  const policyPreview = spawnSync(process.execPath, [CLI, 'update', '--impeccable=4.7.0'], { encoding: 'utf8', timeout: 10000 });
  assert.equal(policyPreview.status, 1);
  assert.match(policyPreview.stdout, /Change Impeccable policy from skip to 4\.7\.0 in \.reversa\/state\.json/);
  assert.match(policyPreview.stdout, /1 file\(s\) to write; 0 to remove/);
  assert.equal(state().impeccable_policy, 'skip');

  await update([`--impeccable=${historicalVersion}`]);
  assert.equal(process.exitCode, 0);
  assert.equal(state().impeccable_policy, historicalVersion);
  await update(['--impeccable=0.0.0']);
  assert.equal(process.exitCode, 1);
  assert.equal(state().impeccable_policy, historicalVersion);
  const beforeNoop = records.map(rel => lstatSync(rel).mtimeMs);
  await update();
  assert.equal(process.exitCode, 1);
  assert.deepEqual(records.map(rel => lstatSync(rel).mtimeMs), beforeNoop);
  assert.deepEqual(snapshot([component, mirror, native]), impeccable);
  assert.ok(!existsSync(omit));
  await update(['--impeccable=bundled']);
  assert.equal(process.exitCode, 0);
  assert.ok(existsSync(omit));
  assert.notEqual(JSON.parse(text(component)).version, historicalVersion);

  const duplicateOwnerText = `${importOnly}\r\nKeep the project's extra instructions.\r\n`;
  const duplicate = `${duplicateOwnerText}<!-- reversa:begin v=1.10.0 sha256=${hashContent(oldRule)} -->\n${oldRule} locally edited\n<!-- reversa:end -->\n`;
  writeFileSync('CLAUDE.md', duplicate);
  const originalAgents = text('AGENTS.md');
  writeFileSync('AGENTS.md', originalAgents.replace('## Roteamento', '## Edited routing'));
  const concurrentAgents = `${originalAgents}\nConcurrent owner instructions.\n`;
  ownOnUpdateConfirm = () => writeFileSync('AGENTS.md', concurrentAgents);
  await update();
  ownOnUpdateConfirm = undefined;
  assert.equal(process.exitCode, 1);
  assert.equal(text('AGENTS.md'), concurrentAgents);
  assert.equal(removeRange(text('CLAUDE.md'), findBlock(text('CLAUDE.md'))), duplicateOwnerText);
  assert.equal(findBlock(text('CLAUDE.md')).inner, text('.claude/rules/reversa.md'));
  const archive = backups('.reversa/_backup').at(-1);
  assert.equal(backed('.reversa/_backup', 'CLAUDE.md', archive), duplicate);
  console.log(`Verified backup archive: ${archive}`);

  const ignored = ['.reversa/config.user.toml', '.reversa/session.lock/holder.json',
    '.reversa/_backup/old.tar.gz', '_reversa_backup/old.tar.gz', '.reversa/context/delegations/id.json', 'private-output/keep'];
  const tracked = [STATE, VERSION, SETUP, SUMMARY, MANIFEST, '.reversa/hooks/check-legacy-policy.mjs',
    '.agents/rules/reversa.md', '.claude/rules/reversa.md', native, '_reversa_forward/example/actions.md'];
  for (const rel of [...ignored, ...tracked]) {
    const check = spawnSync('git', ['check-ignore', '-q', '--', rel], { encoding: 'utf8' });
    assert.equal(check.status, ignored.includes(rel) ? 0 : 1, `${rel}: ${check.stderr}`);
  }
}

async function recoveryHooks() {
  selectedForInstall = ['claude-code', 'codex', 'omp'];
  selectedRecoveryHooks = ['codex'];
  mkdirSync('checkout with spaces');
  process.chdir('checkout with spaces');
  const claude = '.claude/settings.local.json';
  const codex = '.codex/hooks.json';
  const omp = '.omp/extensions/reversa-recovery.js';
  const personal = { hooks: { UserPromptSubmit: [{ hooks: [{ type: 'command', command: 'personal-check' }] }] } };
  mkdirSync('.codex');
  writeFileSync(codex, JSON.stringify(personal));
  await fixture();
  assert.ok(!existsSync(claude) && !existsSync(omp));
  const hooks = (...args) => {
    const result = spawnSync(process.execPath, [CLI, 'hooks', ...args], { encoding: 'utf8', timeout: 3000 });
    assert.ifError(result.error);
    return result;
  };
  const run = (...args) => {
    const result = hooks(...args);
    assert.equal(result.status, 0, result.stdout + result.stderr);
    return result.stdout;
  };
  const afterInstall = text(codex);
  assert.match(run('status'), /codex: configured/);
  assert.match(afterInstall, /checkout with spaces.*reanchor\.mjs/);
  const idle = state();
  const session = 'recovery-hook-owner';
  setState({ ...idle, active: {
    flow: 'forward', agent: 'reversa-coding', orchestrator: 'reversa-forward',
    step: 'T042', step_index: null, step_total: null, status: 'working', mode: 'inline',
    skill_path: join(process.cwd(), SHARED, 'reversa-coding/SKILL.md'),
    owner: { harness: 'codex', session, generation: 'test' }, delegations: [],
  } });
  for (const command of ['enable', 'disable']) {
    const refused = hooks(command, '--engine=codex');
    assert.equal(refused.status, 1, refused.stdout + refused.stderr);
    assert.match(refused.stdout, /recovery-hook-owner/);
    assert.equal(text(codex), afterInstall);
  }
  setState(idle);
  assert.deepEqual(JSON.parse(afterInstall).hooks.UserPromptSubmit[0], personal.hooks.UserPromptSubmit[0]);
  run('enable', '--engine=codex');
  assert.equal(text(codex), afterInstall);
  run('enable', '--engine=claude-code');
  run('enable', '--engine=omp');
  assert.match(text(claude), /reanchor\.mjs/);
  assert.match(text(omp), /reanchor-omp\.mjs/);
  assert.match(run('status'), /omp: configured/);
  await update();
  assert.equal(text(codex), afterInstall);
  run('disable', '--engine=codex');
  assert.deepEqual(JSON.parse(text(codex)), personal);
  assert.match(run('status'), /codex: off/);
  run('enable', '--engine=codex');
  const custom = { ...personal, extra: true, hooks: JSON.parse(text(codex)).hooks };
  writeFileSync(codex, JSON.stringify(custom));
  await uninstall();
  assert.deepEqual(JSON.parse(text(codex)), { ...personal, extra: true });
  assert.ok(!existsSync(claude) && !existsSync(omp));
  assert.ok(!existsSync(STATE));
}

async function recoveryUpdateMenu() {
  selectedForInstall = ['claude-code', 'codex', 'omp', 'gemini-cli'];
  await fixture();
  const codex = '.codex/hooks.json';
  const claude = '.claude/settings.local.json';
  const omp = '.omp/extensions/reversa-recovery.js';
  const manual = '.claude/settings.json';
  const personal = { hooks: { Stop: [{ hooks: [{ type: 'command', command: 'personal-check' }] }] } };
  writeFileSync(codex, JSON.stringify(personal));
  const initial = snapshot([STATE, codex]);
  const legacy = JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ command: 'node .reversa/hooks/reanchor.mjs claude-code' }] }] } });
  writeFileSync(manual, legacy);
  selectedUpdateHooks = [['claude-code'], ['codex']];
  confirmUpdate = false;
  await update();
  assert.deepEqual(lastRecoveryDefaults, []);
  assert.deepEqual(snapshot([STATE, codex]), initial);
  assert.equal(text(manual), legacy);
  assert.ok(!existsSync(claude) && !existsSync(omp));
  unlinkSync(manual);

  confirmUpdate = true;
  selectedUpdateHooks = [['codex']];
  await install(['--copy']);
  assert.deepEqual(lastRecoveryDefaults, []);
  assert.match(text(codex), /reanchor\.mjs/);
  assert.ok(!existsSync(claude) && !existsSync(omp));
  process.exitCode = 0;
  const configured = snapshot([STATE, codex]);
  await update();
  assert.deepEqual(lastRecoveryDefaults, ['codex']);
  assert.deepEqual(snapshot([STATE, codex]), configured);

  selectedUpdateHooks = [['claude-code', 'omp']];
  ownOnUpdateConfirm = () => writeFileSync(manual, legacy);
  await update();
  assert.ok(!existsSync(claude) && !existsSync(omp));
  assert.deepEqual(snapshot([STATE, codex]), configured);
  assert.equal(text(manual), legacy);
  ownOnUpdateConfirm = undefined;
  unlinkSync(manual);

  selectedUpdateHooks = [['claude-code', 'omp']];
  await update();
  assert.match(text(claude), /reanchor\.mjs/);
  assert.match(text(omp), /reanchor-omp\.mjs/);
  assert.deepEqual(JSON.parse(text(codex)), personal);
  assert.deepEqual(Object.keys(state().recovery_hooks).sort(), ['claude-code', 'omp']);
}

async function recoveryUpdateSafety() {
  selectedForInstall = ['claude-code', 'codex', 'omp'];
  selectedRecoveryHooks = ['claude-code', 'omp'];
  await fixture();
  const claude = '.claude/settings.local.json';
  const omp = '.omp/extensions/reversa-recovery.js';
  const handler = '.reversa/hooks/reanchor.mjs';
  const claudeConfig = text(claude);
  const ompConfig = text(omp);
  const original = state();
  setState({ ...original, recovery_hooks: {} });
  let before = snapshot([claude, omp]);
  selectedUpdateHooks = [['claude-code'], ['omp'], []];
  await update();
  assert.deepEqual(snapshot([claude, omp]), before);
  assert.deepEqual(state().recovery_hooks, {});
  recoveryCli(['disable']);
  assert.deepEqual(snapshot([claude, omp]), before);
  setState(original);

  unlinkSync(claude);
  unlinkSync(handler);
  mkdirSync(handler);
  before = snapshot([STATE, MANIFEST]);
  selectedUpdateHooks = [['claude-code', 'omp', 'repair:claude-code'], ['claude-code', 'omp']];
  confirmUpdate = false;
  await update();
  assert.ok(lstatSync(handler).isDirectory() && !existsSync(claude));
  assert.deepEqual(snapshot([STATE, MANIFEST]), before);
  rmSync(handler, { recursive: true });

  confirmUpdate = true;
  selectedUpdateHooks = [['claude-code', 'omp', 'repair:claude-code']];
  ownOnUpdateConfirm = () => mkdirSync(handler);
  await update();
  assert.ok(!existsSync(claude));
  assert.deepEqual(snapshot([STATE, MANIFEST]), before);
  rmSync(handler, { recursive: true });
  ownOnUpdateConfirm = undefined;

  selectedUpdateHooks = [['claude-code', 'omp', 'repair:claude-code']];
  await update();
  assert.equal(process.exitCode, 0);
  assert.equal(text(claude), claudeConfig);
  assert.equal(text(omp), ompConfig);
  assert.match(recoveryCli(['status']), /claude-code: configured/);
}

function selectRecovery(mode, revision = 1) {
  const root = join(process.env.XDG_CONFIG_HOME, 'agents');
  mkdirSync(root, { recursive: true, mode: 0o700 });
  writeFileSync(join(root, 'work-state.json'), JSON.stringify({
    schema_version: 1, revision, family: 'work-state-recovery', stop_mode: 'observe',
    owners: { claude: mode, codex: mode, omp: mode },
  }), { mode: 0o600 });
}

async function recoverySelectorEnable() {
  selectedForInstall = ['claude-code', 'codex', 'omp'];
  await fixture();
  const installed = text(STATE);
  for (const mode of ['global', 'invalid']) {
    selectRecovery(mode);
    assert.match(recoveryCli(['enable'], { status: 1 }), new RegExp(mode, 'i'));
    assert.equal(text(STATE), installed);
    assert.ok(!existsSync('.claude/settings.local.json') && !existsSync('.codex/hooks.json'));
    assert.ok(!existsSync('.omp/extensions/reversa-recovery.js'));
  }
  selectRecovery('off');
  recoveryCli(['enable', '--engine=codex']);
  assert.ok(existsSync('.codex/hooks.json'), 'off permits explicit restoration of an inert route');
  assert.equal(state().recovery_hooks.codex.selector_version, 1, 'verified inert registration gets a compatibility receipt');
  const codex = recoveryCli(['status', '--engine=codex']);
  assert.match(codex, /\boff\b/i);
  assert.match(codex, /review trust|not verified/i);
}

async function recoverySelectorUpdate() {
  selectedForInstall = ['claude-code', 'codex', 'omp'];
  selectedRecoveryHooks = ['claude-code', 'codex', 'omp'];
  await fixture();
  const paths = ['.claude/settings.local.json', '.codex/hooks.json', '.omp/extensions/reversa-recovery.js'];
  const handler = '.reversa/hooks/reanchor-omp.mjs';
  const previous = state();
  previous.version = '1.14.0';
  for (const record of Object.values(previous.recovery_hooks)) delete record.selector_version;
  setState(previous);
  const mixed = JSON.parse(text(paths[0]));
  mixed.permissions = { allow: ['Read'] };
  writeFileSync(paths[0], JSON.stringify(mixed));
  const registrations = snapshot(paths);
  const currentHandler = text(handler);
  writeFileSync(handler, `${currentHandler}\n// old local handler bytes\n`);
  selectRecovery('global');
  await update(['--keep-edits']);
  assert.equal(process.exitCode, 1, 'cannot retain an unverified active OMP handler in global mode');
  assert.deepEqual(snapshot(paths), registrations);
  assert.deepEqual(state(), previous);
  await update();
  assert.equal(process.exitCode, 0);
  assert.equal(text(handler), currentHandler);
  assert.deepEqual(snapshot(paths), registrations, 'migration preserves mixed settings and the OMP entry');
  for (const engine of selectedForInstall) {
    assert.equal(state().recovery_hooks[engine].selector_version, 1, `${engine} migration must publish verified compatibility`);
  }
  assert.match(recoveryCli(['status', '--engine=omp']), /global selected.*no global OMP runner proven/i);
  unlinkSync(paths[1]);
  await update();
  assert.ok(!existsSync(paths[1]), 'global update must not implicitly repair the missing Codex route');
  assert.match(recoveryCli(['status', '--engine=codex']), /missing|drift/i);
}

async function recoverySelectorRace() {
  selectedForInstall = ['claude-code', 'codex'];
  await fixture();
  const handler = '.reversa/hooks/reanchor.mjs';
  writeFileSync(handler, `${text(handler)}\n// state of handler at preview\n`);
  const before = snapshot([STATE, MANIFEST, handler]);
  selectRecovery('standalone');
  selectedUpdateHooks = [['claude-code']];
  ownOnUpdateConfirm = () => selectRecovery('global', 2);
  await update();
  assert.equal(process.exitCode, 1, 'selector changed between preview and locked apply');
  assert.deepEqual(snapshot([STATE, MANIFEST, handler]), before);
  assert.ok(!existsSync('.claude/settings.local.json'));
}

async function recoverySelectorInstall() {
  selectedForInstall = ['claude-code', 'codex', 'omp'];
  selectedRecoveryHooks = ['claude-code', 'codex', 'omp'];
  selectRecovery('global');
  await fixture();
  assert.equal(state().recovery_hooks, undefined, 'fresh global install must not activate project recovery');
  assert.ok(!existsSync('.claude/settings.local.json') && !existsSync('.codex/hooks.json'));
  assert.ok(!existsSync('.omp/extensions/reversa-recovery.js'));
}

async function recoverySelectorTrackedRefresh() {
  selectedForInstall = ['claude-code', 'codex', 'omp'];
  selectedRecoveryHooks = ['claude-code', 'codex', 'omp'];
  await fixture();
  const handler = '.reversa/hooks/reanchor.mjs';
  const bundled = text(handler);
  const old = bundled.replace(/const bundledVersion = '[^']+'/u, "const bundledVersion = '1.14.0'");
  assert.notEqual(old, bundled);
  const installed = state();
  for (const mode of ['standalone', 'global', 'off']) {
    const legacy = structuredClone(installed);
    legacy.version = '1.14.0';
    for (const record of Object.values(legacy.recovery_hooks)) delete record.selector_version;
    setState(legacy);
    writeFileSync(handler, old);
    const index = loadManifest(process.cwd());
    index[manifest().get(handler).key] = hashFile(handler);
    saveManifest(process.cwd(), index);
    selectRecovery(mode);
    await update();
    assert.equal(process.exitCode, 0, `${mode}: an unmodified tracked handler must refresh`);
    assert.equal(text(handler), bundled);
    for (const engine of selectedForInstall) assert.equal(state().recovery_hooks[engine].selector_version, 1);
  }
}

async function recoverySelectorKeepEdits() {
  selectedForInstall = ['claude-code', 'codex'];
  selectedRecoveryHooks = ['claude-code'];
  await fixture();
  const handler = '.reversa/hooks/reanchor.mjs';
  const edited = `${text(handler)}\n// user change\n`;
  writeFileSync(handler, edited);
  const legacy = state();
  legacy.version = '1.14.0';
  delete legacy.recovery_hooks['claude-code'].selector_version;
  setState(legacy);
  await update(['--keep-edits']);
  assert.equal(process.exitCode, 0, 'standalone keeps edits without disabling the route');
  assert.equal(text(handler), edited);
  assert.equal(state().recovery_hooks['claude-code'].selector_version, undefined);
  assert.match(recoveryCli(['status', '--engine=claude-code']), /migration pending/i);
  const local = '.claude/settings.local.json';
  const manual = '.claude/settings.json';
  renameSync(local, manual);
  const withoutReceipt = state();
  delete withoutReceipt.recovery_hooks;
  setState(withoutReceipt);
  const before = snapshot([STATE, MANIFEST, manual, handler]);
  for (const mode of ['global', 'off']) {
    selectRecovery(mode);
    await update(['--keep-edits']);
    assert.equal(process.exitCode, 1, `${mode}: receipt-free manual route cannot keep an unverified handler`);
    assert.deepEqual(snapshot([STATE, MANIFEST, manual, handler]), before);
  }
}

const selectorScenarios = {
  'recovery-selector-enable': recoverySelectorEnable,
  'recovery-selector-update': recoverySelectorUpdate,
  'recovery-selector-race': recoverySelectorRace,
  'recovery-selector-install': recoverySelectorInstall,
  'recovery-selector-tracked-refresh': recoverySelectorTrackedRefresh,
  'recovery-selector-keep-edits': recoverySelectorKeepEdits,
};

function recoveryCli(args, { prefix = [], status = 0 } = {}) {
  const run = spawnSync(process.execPath, [...prefix, CLI, 'hooks', ...args], { encoding: 'utf8', timeout: 3000 });
  assert.ifError(run.error);
  assert.equal(run.status, status, run.stdout + run.stderr);
  return run.stdout + run.stderr;
}

async function recoveryInvalidRegistration() {
  const claude = '.claude/settings.local.json';
  const codex = '.codex/hooks.json';
  selectedForInstall = ['claude-code', 'codex'];
  selectedRecoveryHooks = selectedForInstall;
  await fixture();
  const config = JSON.parse(text(claude));
  config.hooks.Stop[0].hooks[0].timeout = 9;
  writeFileSync(claude, JSON.stringify(config));
  writeFileSync(codex, '{ invalid');
  assert.match(recoveryCli(['disable']), /Keep .*settings\.local\.json.*Stop/);
  const remaining = JSON.parse(text(claude));
  assert.deepEqual(remaining.hooks, { Stop: config.hooks.Stop });
  assert.equal(text(codex), '{ invalid');
  if (CAN_LINK) {
    unlinkSync(codex);
    writeFileSync('external-settings.json', '{"personal":true}');
    symlinkSync('../external-settings.json', codex);
  }
  await uninstall();
  assert.ok(!existsSync(STATE));
  assert.deepEqual(JSON.parse(text(claude)), remaining);
  if (CAN_LINK) {
    assert.ok(lstatSync(codex).isSymbolicLink());
    assert.equal(text('external-settings.json'), '{"personal":true}');
  } else assert.equal(text(codex), '{ invalid');
}

async function recoveryInterruptedEnable() {
  selectedForInstall = ['claude-code', 'codex'];
  await fixture();
  const claude = '.claude/settings.local.json';
  const codex = '.codex/hooks.json';
  const fail = `import fs from 'node:fs'; import { syncBuiltinESMExports } from 'node:module';
const rename = fs.renameSync;
fs.renameSync = (from, to) => {
  if (to === process.cwd() + ${JSON.stringify(`/${codex}`)} || to.replaceAll('\\\\', '/') === process.cwd().replaceAll('\\\\', '/') + ${JSON.stringify(`/${codex}`)}) {
    throw Object.assign(new Error('Intent-to-registration interruption'), { code: 'EACCES' });
  }
  return rename(from, to);
}; syncBuiltinESMExports();`;
  assert.match(recoveryCli(['enable'], { prefix: ['--import', `data:text/javascript,${encodeURIComponent(fail)}`], status: 1 }), /Intent-to-registration interruption/);
  assert.ok(existsSync(claude) && !existsSync(codex));
  assert.match(recoveryCli(['status']), /claude-code: configured/);
  assert.match(recoveryCli(['status']), /codex: registration missing/);
  const configured = text(claude);
  recoveryCli(['enable']);
  assert.equal(text(claude), configured);
  assert.match(recoveryCli(['status']), /codex: configured/);
  recoveryCli(['disable']);
  assert.ok(!existsSync(claude) && !existsSync(codex));
  await uninstall();
  assert.ok(!existsSync(STATE));
}

async function recoveryManualRegistration() {
  const manual = '.claude/settings.json';
  selectedForInstall = ['claude-code', 'codex'];
  await fixture();
  const setup = JSON.stringify({ hooks: { SessionStart: [{ hooks: [{ type: 'command', command: 'node ".reversa/hooks/reanchor.mjs" claude-code' }] }] } });
  writeFileSync(manual, setup);
  assert.match(recoveryCli(['enable', '--engine=claude-code'], { status: 1 }), /duplicate Reversa recovery registration/);
  assert.ok(!existsSync('.claude/settings.local.json'));
  await uninstall();
  assert.equal(text(manual), setup);
  assert.ok(!existsSync(STATE));
}

const SCENARIOS = {
  update: () => updateCases(),
  blocks: blockCases,
  'uninstall-blocks': uninstallBlockCases,
  size: sizeCase,
  legacy: legacyCases,
  language: languageCases,
  ownership: ownershipCases,
  'recovery-hooks': recoveryHooks,
  'recovery-update-menu': recoveryUpdateMenu,
  'recovery-update-safety': recoveryUpdateSafety,
  'recovery-invalid': recoveryInvalidRegistration,
  'recovery-interrupted': recoveryInterruptedEnable,
  'recovery-manual': recoveryManualRegistration,
  ...selectorScenarios,
  'custom-agent-boundaries': customAgentBoundaries,
  'shared-directory-alias': sharedDirectoryAlias,
  'unsafe-skill-directory': unsafeSkillDirectory,
  satellite: () => satelliteCases('pt'),
  'satellite-en': () => satelliteCases('en'),
  role: roleCases,
  'kit-findings': kitFindings,
  'linked-layout': () => testLinkedLayout({
    install: engines => { selectedForInstall = engines; },
    add: engines => { selectedForAdd = engines; },
  }),
  'mirror-migration': () => testMirrorMigration({
    beforeUpdate: callback => { ownOnUpdateConfirm = callback; },
  }),
  'mirror-uninstall': testMirrorUninstall,
  'mirror-rollback': testMirrorRollback,
};
const asked = [];

let confirmUpdate = true;
let uninstallAnswer = 'remove';
let uninstallBackup = true;
let restoreAnswer = 'none';
let roleAnswer = 'keep';
let ownOnUpdateConfirm;
let selectedForInstall = ['claude-code', 'codex', 'gemini-cli'];
let selectedRecoveryHooks;
let selectedUpdateHooks;
let lastRecoveryDefaults;
let selectedForAdd = [];
let skillsLanguage;
let specsPrompts = 0;
const registryCalls = [];
if (scenario) {
  process.env.XDG_CONFIG_HOME = join(realpathSync(process.cwd()), '.fixture-xdg');
  const prompt = inquirer.prompt;
  const fetch = globalThis.fetch;
  Object.defineProperty(process.stdin, 'isTTY', { value: true, configurable: true });
  try {
    inquirer.prompt = async ([question]) => {
      switch (question.name) {
        case 'engines': return {
          engines: selectedForInstall,
          project_name: 'Installer test', user_name: 'Test user', chat_language: 'pt-br',
          doc_language: 'English', skills_language: skillsLanguage, output_folder: '_reversa_sdd', git_strategy: 'commit', answer_mode: 'chat',
          role: 'standalone', recovery_hooks: selectedRecoveryHooks,
        };
        case 'strategy': {
          const file = /"(.+)"/.exec(question.message)[1];
          asked.push(file);
          return { strategy: file === 'AGENTS.md' ? 'merge' : 'skip' };
        }
        case 'proceed': return { proceed: true };
        case 'recovery_hooks': {
          const choices = question.choices;
          lastRecoveryDefaults = choices.filter(choice => choice.checked).map(choice => choice.value);
          if (scenario === 'recovery-update-menu') {
            assert.deepEqual(choices.map(choice => choice.value), ['claude-code', 'codex', 'omp']);
          }
          if (selectedUpdateHooks?.some(answer => answer.includes('repair:claude-code'))) {
            assert.ok(choices.some(choice => choice.value === 'repair:claude-code' && !choice.checked));
          }
          const answers = selectedUpdateHooks ?? [lastRecoveryDefaults];
          selectedUpdateHooks = undefined;
          for (const answer of answers) {
            const result = question.validate(answer);
            if (result === true) return { recovery_hooks: answer };
            assert.ok(scenario.startsWith('recovery-update-'));
            assert.match(result, /duplicate Reversa recovery registration|already has another Reversa recovery hook|already registered outside Reversa management|Required recovery handler is unavailable/);
          }
          throw new Error('No valid recovery hook choice in fixture');
        }
        case 'confirm': ownOnUpdateConfirm?.(); return { confirm: confirmUpdate };
        case 'selected': return { selected: selectedForAdd };
        case 'confirmed': return { confirmed: uninstallAnswer };
        case 'removeOutput': specsPrompts++; return { removeOutput: false };
        case 'backup': return { backup: uninstallBackup };
        case 'removeUnrecorded': return { removeUnrecorded: true };
        case 'restore': return { restore: restoreAnswer };
        case 'keepRole': return { keepRole: roleAnswer };
        default: throw new Error(`Unexpected prompt: ${question.name}`);
      }
    };
    globalThis.fetch = async url => {
      registryCalls.push(url);
      if (registryCalls.length === 2) throw new Error('Registry unavailable');
      return { ok: true, json: async () => ({ version: '8.0.0' }) };
    };
    await (SCENARIOS[scenario] ?? uninstallCases)();
    process.exitCode = 0;
  } finally {
    inquirer.prompt = prompt;
    globalThis.fetch = fetch;
  }
} else {
  const tmp = mkdtempSync(join(tmpdir(), 'reversa-lifecycle-'));
  try {
    const cases = ['update', 'uninstall', 'uninstall-outside', 'blocks', 'uninstall-blocks', 'size', 'legacy', 'language', 'ownership', 'custom-agent-boundaries',
      'satellite', 'satellite-en', 'role', 'kit-findings'];
    cases.push('recovery-hooks', 'recovery-update-menu', 'recovery-update-safety', 'recovery-invalid', 'recovery-interrupted', 'recovery-manual');
    if (CAN_LINK) cases.push('uninstall-link', 'linked-layout', 'mirror-migration', 'mirror-uninstall', 'mirror-rollback', 'shared-directory-alias', 'unsafe-skill-directory');
    if (CAN_LINK) cases.push(...Object.keys(selectorScenarios));
    for (const name of cases) {
      const cwd = join(tmp, name);
      mkdirSync(cwd);
      const { status, stdout, stderr, error } = spawnSync(process.execPath, [script, '--scenario', name], {
        cwd, encoding: 'utf8', timeout: 15000,
      });
      if (error) throw error;
      assert.equal(status, 0, stdout + stderr);
      assert.doesNotMatch(stdout, /\bnpx reversa\b/);
      if (name === 'kit-findings') {
        assert.match(stdout, /Updated Reversa from 1\.10\.0 to /);
        assert.match(stdout, /Skipped CLAUDE\.md \(imports AGENTS\.md\)/);
        assert.match(stdout, /Unchanged AGENTS\.md \(already current\)/);
        assert.match(stdout, /Updated GEMINI\.md/);
        assert.match(stdout, /Impeccable: skipped \(v4\.7\.0 retained\)/);
        assert.match(stdout, /Impeccable: pinned \(v4\.7\.0 retained\)/);
        assert.match(stdout, /Impeccable: v[\d.]+ installed/);
        assert.match(stdout, /Update wrote nothing: no changes were needed/);
        assert.match(stdout, /Updated Impeccable policy from skip to 4\.7\.0 \(Reversa stays at [\d.]+\)\./);
        assert.doesNotMatch(stdout, /Updated Reversa from ([\d.]+) to \1\./);
        assert.equal(stdout.split('CLAUDE.md duplicates the Reversa block in AGENTS.md.').length - 1, 1);
        assert.match(stdout, /replace only the marked block with @AGENTS\.md/);
        const reportedBackup = /Update incomplete: [^\n]+ Backup: (\.reversa\/_backup\/[^\n]+\.tar\.gz)\./.exec(stdout);
        assert.ok(reportedBackup, stdout);
        assert.ok(stdout.includes(`Verified backup archive: ${reportedBackup[1]}`));
      }
      if (name === 'update') {
        // The shared tree is selected by all three engines. Its missing file
        // must appear once in the first plan and once in the cancelled plan.
        const restoreLines = stdout.split('\n').filter(line => line.trim() === `Restore ${SHARED_RESTORE}`);
        assert.equal(restoreLines.length, 1);
        assert.match(stdout, /Keep .*reversa-forward-autonomous \(conflict: .*reversa-forward-autonomous\/SKILL.md\)/);
        assert.match(stdout, /Remove obsolete .*old\/obsolete.txt/);
        assert.match(stdout, /Cannot update v2\.0\.0/);
        assert.match(stdout, /Update wrote nothing: confirmation declined/);
      } else if (name === 'blocks') {
        assert.match(stdout, /Keep AGENTS\.md \(edited block; proposal in \.reversa\/_config\/entry-blocks\/\)/);
        assert.match(stdout, /Keep AGENTS\.md \(damaged markers\)/);
      } else if (name === 'uninstall-blocks') {
        assert.match(stdout, /Remove Reversa block from AGENTS\.md \(your text stays\)/);
      } else if (name === 'size') {
        assert.match(stdout, /Refresh AGENTS\.md/);
      } else if (name === 'legacy') {
        assert.match(stdout, /Migrate AGENTS\.md/);
        assert.match(stdout, /Migrate CLAUDE\.md/);
      } else if (name === 'language') {
        assert.match(stdout, /Skills language: English → Português/);
        assert.match(stdout, /Replace .*reversa-plan\/SKILL\.md \(differs from the bundle; a backup is offered\)/);
        assert.match(stdout, /is already installed in this project\. Updating it to v/);
        assert.match(stdout, /file\(s\) replaced without a backup/);
      } else if (name === 'ownership') {
        assert.equal(stdout.split('is open in the session omp/active-session').length - 1, 5);
        assert.equal(stdout.split('ask the agent to save progress and release the Reversa flow').length - 1, 5);
      } else if (name === 'mirror-migration') {
        assert.match(stdout, /Kept .*reversa-quality \(changed since preview\)/);
      } else if (name === 'mirror-uninstall') {
        assert.match(stdout, /Unlink .*reversa-scout/);
      } else if (name === 'mirror-rollback') {
        assert.match(stdout, /Copied .* \(link unavailable: EPERM\)/);
        assert.match(stderr, /Final rename denied/);
      } else if (name === 'custom-agent-boundaries') {
        assert.match(stdout, /Restore \.claude\/agents\/impeccable-documenter\.md/);
        assert.match(stdout, /Keep \.omp\/agents\/impeccable-documenter\.md \(modified\)/);
      } else if (name.startsWith('satellite')) {
        assert.match(stdout, /Role: +satellite/);
        assert.match(stdout, /Coordinator: +\.\.\/shop-specs \(repository ID web\)/);
        // R5: an update of a satellite plans none of the hub files.
        assert.doesNotMatch(stdout, /(Add|Restore|Refresh|Replace) \.reversa\/(templates|hooks\.yml|plan\.md|config|setup\.json|context)/);
        assert.match(stdout, /run `repo remove web` in the hub/);
      } else if (name === 'role') {
        assert.match(stdout, /Cannot make this repository a satellite: it has flow state \(_reversa_forward\/\)/);
        assert.match(stdout, /Cannot make this repository a satellite: it has flow state \(completed phases\)/);
        assert.match(stdout, /run `repo remove web` in the hub/);
      } else if (name === 'recovery-update-menu') {
        assert.match(stdout, /Enable Reversa recovery hooks in \.codex\/hooks\.json[\s\S]*Update wrote nothing: confirmation declined/);
        assert.match(stdout, /Update wrote nothing: Cannot manage \.claude\/settings\.json: changed since preview/);
        assert.match(stdout, /Enable Reversa recovery hooks in \.omp\/extensions\/reversa-recovery\.js/);
        assert.match(stdout, /Disable Reversa recovery hooks in \.codex\/hooks\.json/);
        assert.match(stdout, /Review and trust the exact hook definitions in Codex \/hooks/);
      } else if (name === 'recovery-update-safety') {
        assert.match(stdout, /Update wrote nothing: Required recovery handler is unavailable: \.reversa\/hooks\/reanchor\.mjs/);
      } else if (name === 'recovery-invalid') {
        assert.match(stdout, /Keep .*settings\.local\.json.*Stop/);
        assert.match(stdout, /Keep .*hooks\.json/);
      } else if (name === 'recovery-manual') {
        assert.match(stdout, /Keep .*\.claude\/settings\.json/);
      } else if (!Object.hasOwn(selectorScenarios, name)
        && !['recovery-interrupted', 'linked-layout', 'shared-directory-alias', 'unsafe-skill-directory', 'kit-findings', 'recovery-hooks'].includes(name)) {
        assert.match(stdout, name === 'update' ? /Keep .*reversa-add\/notes.md/ : /Remove .*reversa-add\/notes.md/);
        if (name !== 'update') assert.match(stdout, /Backup of the removed files: _reversa_backup\/.+\.tar\.gz/);
        assert.match(stdout, /Remove .*reversa-forward\/SKILL.md/);
        if (name !== 'uninstall') assert.match(stdout, /unsafe or overlapping specs path/);
      }
      console.log(`  ✓ ${name}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
