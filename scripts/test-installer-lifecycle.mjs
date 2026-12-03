import assert from 'node:assert/strict';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { parseArgs } from 'node:util';
import inquirer from 'inquirer';
import install from '../lib/commands/install.js';
import update from '../lib/commands/update.js';
import uninstall from '../lib/commands/uninstall.js';
import { hashFile, indexManifest, loadManifest, saveManifest } from '../lib/installer/manifest.js';

// Run the command paths in a subprocess to verify their real console output.
// Only the interactive answers and the registry response are substituted.
const script = fileURLToPath(import.meta.url);
const { values } = parseArgs({ options: { scenario: { type: 'string' } } });
const STATE = '.reversa/state.json';
const VERSION = '.reversa/version';
const MANIFEST = '.reversa/_config/files-manifest.json';
const CLAUDE = '.claude/skills';
const SHARED = '.agents/skills';
const CUSTOM = `${CLAUDE}/reversa-forward-autonomous/SKILL.md`;
const RESTORE = `${CLAUDE}/reversa-forward/SKILL.md`;
const SAME_SKILL = `${CLAUDE}/reversa-forward-autonomous/agents/openai.yaml`;
const SHARED_RESTORE = `${SHARED}/reversa-forward/SKILL.md`;
const LOST_HASH = `${CLAUDE}/reversa-add/SKILL.md`;
const OWN_NOTE = `${CLAUDE}/reversa-add/notes.md`;
const OLD = `${CLAUDE}/reversa-add/old/obsolete.txt`;
const OLD_EDITED = `${CLAUDE}/reversa-add/edited-obsolete.txt`;
const RETIRED = `${CLAUDE}/reversa-retired-test/SKILL.md`;
const FORWARD_ASSET = '.reversa/templates/roadmap-template.md';
const LINK = `${CLAUDE}/reversa-add/linked`;
const SKILL_LINK = `${CLAUDE}/reversa-scout`;
const SAFE_OUTPUT = '_reversa_sdd/screen.md';
const CAN_LINK = process.platform !== 'win32';
const text = file => readFileSync(file, 'utf8');
const state = () => JSON.parse(text(STATE));
const setState = data => writeFileSync(STATE, JSON.stringify(data));
const snapshot = files => files.map(text);
const manifest = () => indexManifest(loadManifest(process.cwd()));
const scenario = values.scenario;

async function fixture() {
  writeFileSync('GEMINI.md', '# Reversa\nUser instructions.\n');
  await install();
  assert.equal(state().package_name, 'wrxn-reversa');
  assert.equal(state().version, '1.3.7');
  assert.ok(state().engines.includes('codex') && existsSync(SHARED_RESTORE));
}

async function updateCases() {
  await fixture();
  const original = state();
  delete original.package_name;
  original.version = '1.3.6';
  setState(original);
  writeFileSync(VERSION, '1.3.6');
  const copies = snapshot([RESTORE, SAME_SKILL, SHARED_RESTORE]);
  for (const path of [RESTORE, SAME_SKILL, SHARED_RESTORE, 'CLAUDE.md']) unlinkSync(path);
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
  saveManifest(process.cwd(), originalManifest);
  writeFileSync(OLD_EDITED, 'Edited obsolete file\n');
  const kept = [CUSTOM, LOST_HASH, OWN_NOTE, 'GEMINI.md', FORWARD_ASSET, OLD_EDITED];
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
    assert.deepEqual(snapshot([RESTORE, SAME_SKILL, SHARED_RESTORE]), copies);
    assert.equal(manifest().get(CUSTOM).hash, oldHash);
    assert.ok(!manifest().has(LOST_HASH) && !manifest().has(OWN_NOTE) && !manifest().has(FORWARD_ASSET));
    assert.ok(!existsSync(OLD) && !existsSync(dirname(OLD)) && !manifest().has(OLD));
    assert.ok(!existsSync(dirname(RETIRED)) && !manifest().has(RETIRED));
    assert.ok(existsSync('CLAUDE.md'));
    assert.equal(state().package_name, 'wrxn-reversa');
    assert.equal(state().version, '1.3.7');
    assert.equal(text(VERSION), '1.3.7');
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
  assert.deepEqual(snapshot([STATE, VERSION, MANIFEST, CUSTOM]), beforeCancel);
  assert.ok(!existsSync(RESTORE));
  const saved = state();
  saved.version = '2.0.0';
  setState(saved);
  await update();
  assert.equal(registryCalls.length, 3);
  assert.equal(state().version, '2.0.0');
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
  const kept = [CUSTOM, OWN_NOTE, config, context, 'GEMINI.md', SAFE_OUTPUT];
  const before = snapshot(kept);
  const cancelFiles = [STATE, VERSION, MANIFEST, RESTORE, ...kept];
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
  for (const file of [STATE, VERSION, MANIFEST, '.reversa/_config/manifest.yaml', RESTORE, 'CLAUDE.md']) {
    assert.ok(!existsSync(file), `${file} should be removed`);
  }
  assert.ok(!existsSync(dirname(RESTORE)), 'empty managed directory should be removed');
  if (CAN_LINK) assert.ok(lstatSync(LINK).isSymbolicLink());
  if (scenario === 'uninstall-outside') assert.equal(text('../outside/report.md'), 'Outside the project\n');
  assert.equal(specsPrompts, scenario === 'uninstall' ? 1 : 0);
}

let confirmUpdate = true;
let uninstallAnswer = 'remove';
let specsPrompts = 0;
const registryCalls = [];
if (scenario) {
  const prompt = inquirer.prompt;
  const fetch = globalThis.fetch;
  try {
    inquirer.prompt = async ([question]) => {
      switch (question.name) {
        case 'engines': return {
          engines: ['claude-code', 'codex', 'gemini-cli'],
          project_name: 'Installer test', user_name: 'Test user', chat_language: 'pt-br',
          doc_language: 'English', output_folder: '_reversa_sdd', git_strategy: 'commit', answer_mode: 'chat',
        };
        case 'strategy': return { strategy: 'skip' };
        case 'confirm': return { confirm: confirmUpdate };
        case 'confirmed': return { confirmed: uninstallAnswer };
        case 'removeOutput': specsPrompts++; return { removeOutput: false };
        default: throw new Error(`Unexpected prompt: ${question.name}`);
      }
    };
    globalThis.fetch = async url => {
      registryCalls.push(url);
      if (registryCalls.length === 2) throw new Error('Registry unavailable');
      return { ok: true, json: async () => ({ version: '8.0.0' }) };
    };
    if (scenario === 'update') await updateCases();
    else await uninstallCases();
  } finally {
    inquirer.prompt = prompt;
    globalThis.fetch = fetch;
  }
} else {
  const tmp = mkdtempSync(join(tmpdir(), 'reversa-lifecycle-'));
  try {
    const cases = ['update', 'uninstall', 'uninstall-outside'];
    if (CAN_LINK) cases.push('uninstall-link');
    for (const name of cases) {
      const cwd = join(tmp, name);
      mkdirSync(cwd);
      const { status, stdout, stderr, error } = spawnSync(process.execPath, [script, '--scenario', name], {
        cwd, encoding: 'utf8', timeout: 15000,
      });
      if (error) throw error;
      assert.equal(status, 0, stdout + stderr);
      assert.doesNotMatch(stdout, /\bnpx reversa\b/);
      if (name === 'update') {
        // The shared tree is selected by all three engines. Its missing file
        // must appear once in the first plan and once in the cancelled plan.
        const restoreLines = stdout.split('\n').filter(line => line.trim() === `Restore ${SHARED_RESTORE}`);
        assert.equal(restoreLines.length, 1);
        assert.match(stdout, /Keep .*reversa-forward-autonomous\/SKILL.md \(modified\)/);
        assert.match(stdout, /Remove obsolete .*old\/obsolete.txt/);
        assert.match(stdout, /Cannot update v2\.0\.0/);
      } else {
        assert.match(stdout, /Keep .*reversa-add\/notes.md/);
        assert.match(stdout, /Remove .*reversa-forward\/SKILL.md/);
        if (name !== 'uninstall') assert.match(stdout, /unsafe or overlapping specs path/);
      }
      console.log(`  ✓ ${name}`);
    }
  } finally {
    rmSync(tmp, { recursive: true, force: true });
  }
}
