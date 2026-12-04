#!/usr/bin/env node
// Builds throwaway projects for the end-to-end dry run of the Reversa flows.
//
// Usage: node scripts/dry-run/build-sandboxes.mjs <empty-target-dir>
//
// Each sandbox is a tiny legacy Node.js order service with Reversa installed from
// THIS checkout (not from npm), in Portuguese or English. Sandboxes whose flow needs
// an extraction also get a minimal `_reversa_sdd/`. See scripts/dry-run/README.md.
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

async function installInto(dir, lang) {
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
    await install(['--copy']);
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
