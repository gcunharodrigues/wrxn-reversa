#!/usr/bin/env node
// Builds throwaway projects for the end-to-end dry run of the Reversa flows.
//
// Usage: node scripts/dry-run/build-sandboxes.mjs <empty-target-dir>
//
// Each sandbox is a tiny legacy Node.js order service with Reversa installed from
// THIS checkout (not from npm), in Portuguese or English. Sandboxes whose flow needs
// an extraction also get a minimal `_reversa_sdd/`. A multi-repository sandbox is a
// folder with a hub and its satellites side by side. See scripts/dry-run/README.md.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import inquirer from 'inquirer';

const here = dirname(fileURLToPath(import.meta.url));
const target = resolve(process.argv[2] ?? '');
if (!process.argv[2]) throw new Error('Give an empty target directory.');
if (existsSync(target) && readdirSync(target).length > 0) throw new Error(`${target} is not empty.`);

// name: [language, has extraction, has source code]
export const SANDBOXES = {
  'forward-pt': ['pt', true, true],
  'express-en': ['en', true, true],
  'new-pt': ['pt', false, false],
  'migrate-en': ['en', true, true],
  'discovery-en': ['en', false, true],
  'bugs-pt': ['pt', true, true],
};

const fixture = join(here, 'fixture');
const write = (file, text) => { mkdirSync(dirname(file), { recursive: true }); writeFileSync(file, text); };
const editableStandalone = new Set(['forward-pt', 'express-en', 'bugs-pt']);
const seedEditPolicy = dir => write(join(dir, '.reversa', 'reversa-config.json'),
  `${JSON.stringify({ version: 1, allowLegacyEdits: true, allowedPaths: ['src/**', 'test/**'] }, null, 2)}\n`);

async function installInto(dir, lang, role) {
  const answers = {
    engines: ['claude-code', 'codex'], project_name: 'orders-legacy', user_name: 'Owner',
    chat_language: lang === 'pt' ? 'pt-br' : 'en', doc_language: lang === 'pt' ? 'Português' : 'English',
    skills_language: lang, output_folder: '_reversa_sdd', git_strategy: 'commit', answer_mode: 'chat',
  };
  const prompt = inquirer.prompt;
  const cwd = process.cwd();
  inquirer.prompt = async ([question]) => {
    if (question.name === 'engines') return answers;
    if (question.name === 'strategy') return { strategy: 'merge' };
    throw new Error(`Unexpected prompt: ${question.name}`);
  };
  try {
    process.chdir(dir);
    const { default: install } = await import('../../lib/commands/install.js');
    await install(role ? ['--copy', `--role=${role}`] : ['--copy']);
  } finally {
    process.chdir(cwd);
    inquirer.prompt = prompt;
  }
}

for (const [name, [lang, extracted, withCode]] of Object.entries(SANDBOXES)) {
  const dir = join(target, name);
  mkdirSync(dir, { recursive: true });
  if (withCode) cpSync(join(fixture, 'app'), dir, { recursive: true });
  else write(join(dir, '.gitkeep'), '');
  spawnSync('git', ['init', '-q'], { cwd: dir });
  await installInto(dir, lang);
  if (editableStandalone.has(name)) seedEditPolicy(dir);
  if (extracted) {
    cpSync(join(fixture, 'extraction'), join(dir, '_reversa_sdd'), { recursive: true });
    const statePath = join(dir, '.reversa', 'state.json');
    const state = JSON.parse(readFileSync(statePath, 'utf8'));
    Object.assign(state, {
      phase: 'revisao', pending: [], doc_level_confirmed: true,
      completed: ['reconhecimento', 'escavacao', 'interpretacao', 'geracao', 'revisao'],
    });
    writeFileSync(statePath, JSON.stringify(state, null, 2));
  }
  if (!withCode) rmSync(join(dir, '.gitkeep'));
  console.log(`  sandbox ${name}: ${dir}`);
}

// Multi-repository sandboxes: name -> [hub language or null, { satellite ID: language }].
// The hub holds the specs and no code; each satellite holds the code and one commit.
export const COORDINATED = {
  'hub-two-satellites-pt': ['pt', { web: 'pt', api: 'en' }],
  'hub-parallel-en': ['en', { web: 'en' }],
  'hub-manual-pt': ['pt', { web: 'pt' }],
  'satellite-alone-en': [null, { web: 'en' }],
};

const git = (dir, ...args) => {
  const run = spawnSync('git', ['-c', 'user.name=Dry Run', '-c', 'user.email=dry-run@example.invalid', ...args], { cwd: dir, encoding: 'utf8' });
  if (run.status !== 0) throw new Error(`git ${args.join(' ')} failed in ${dir}: ${run.stderr}`);
};
const commitAll = (dir, message) => { git(dir, 'add', '-A'); git(dir, 'commit', '-q', '-m', message); };

for (const [name, [hubLang, satellites]] of Object.entries(COORDINATED)) {
  const base = join(target, name);
  for (const [id, lang] of Object.entries(satellites)) {
    const dir = join(base, id);
    mkdirSync(dir, { recursive: true });
    cpSync(join(fixture, 'app'), dir, { recursive: true });
    git(dir, 'init', '-q');
    await installInto(dir, lang, 'satellite');
    if (hubLang && id === 'web') seedEditPolicy(dir);
    commitAll(dir, 'Legacy order service with a Reversa satellite installation');
  }
  if (name === 'hub-two-satellites-pt') {
    cpSync(join(fixture, 'inject-readme-violation.mjs'), join(base, 'inject-readme-violation.mjs'));
  }
  if (hubLang) {
    const hub = join(base, 'hub');
    mkdirSync(hub, { recursive: true });
    git(hub, 'init', '-q');
    await installInto(hub, hubLang);
    cpSync(join(fixture, 'extraction'), join(hub, '_reversa_sdd'), { recursive: true });
    const statePath = join(hub, '.reversa', 'state.json');
    const state = JSON.parse(readFileSync(statePath, 'utf8'));
    Object.assign(state, {
      phase: 'revisao', pending: [], doc_level_confirmed: true,
      completed: ['reconhecimento', 'escavacao', 'interpretacao', 'geracao', 'revisao'],
    });
    writeFileSync(statePath, JSON.stringify(state, null, 2));
    const { addRepository } = await import('../../lib/installer/registry.js');
    for (const id of Object.keys(satellites)) await addRepository(hub, id, `../${id}`);
    commitAll(hub, 'Specs of the order service and a Reversa hub installation');
    // `repo add` wrote the coordinator block into each satellite.
    for (const id of Object.keys(satellites)) commitAll(join(base, id), 'Record the coordinating hub');
  }
  console.log(`  sandbox ${name}: ${base}`);
}
