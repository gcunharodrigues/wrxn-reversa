#!/usr/bin/env node
// Size limits for Markdown files that agents read.
//
// Usage: node scripts/verify-markdown.mjs [<file.md> ...]
// With no arguments every Markdown file in scope is checked.
//
// Limits (evolucao/markdown-quality/PLAN-markdown-lint-and-line-limit.md has the sources):
//   - a line has fewer than 2,000 characters: Gemini CLI cuts longer lines on read;
//   - a file has at most 25,000 bytes: the lowest observed whole-file read limit is 30,000 characters;
//   - a SKILL.md has at most 500 lines: Agent Skills specification.
// Exits 1 on any violation.
import { existsSync, readFileSync, readdirSync } from 'fs';
import { dirname, join, relative, resolve } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
export const MAX_LINE_CHARS = 1999;
export const MAX_FILE_BYTES = 25000;
export const MAX_SKILL_LINES = 500;

const TREES = ['agents', 'locales', 'templates', 'docs'];
const ROOT_FILES = ['AGENTS.md', 'README.md'];
const SKIP_DIRS = new Set(['node_modules', '.git']);
// Vendored Impeccable bundle: changed only by scripts/sync-impeccable.mjs. Local reports are not release content.
const EXEMPT = [/^agents\/impeccable\//, /^templates\/impeccable-agents\//, /^docs\/relatorios\//];
// Public documentation pages are read by people, not loaded by agents: only the line limit applies.
const LINE_ONLY = [/^docs\//, /^README\.md$/];

function* walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (SKIP_DIRS.has(entry.name)) continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) yield* walk(path);
    else if (entry.isFile() && entry.name.endsWith('.md')) yield path;
  }
}

export function checkFile(rel, text) {
  const problems = [];
  const lines = text.replace(/\r\n/g, '\n').split('\n');
  lines.forEach((line, index) => {
    if (line.length > MAX_LINE_CHARS) problems.push(`${rel}:${index + 1}: line has ${line.length} characters (limit ${MAX_LINE_CHARS})`);
  });
  if (LINE_ONLY.some(pattern => pattern.test(rel))) return problems;
  const bytes = Buffer.byteLength(text, 'utf8');
  if (bytes > MAX_FILE_BYTES) problems.push(`${rel}: file has ${bytes} bytes (limit ${MAX_FILE_BYTES}); move detail to a reference file`);
  const count = text.endsWith('\n') ? lines.length - 1 : lines.length;
  if (rel.endsWith('/SKILL.md') && count > MAX_SKILL_LINES) problems.push(`${rel}: SKILL.md has ${count} lines (limit ${MAX_SKILL_LINES})`);
  return problems;
}

const isMain = process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url);
if (isMain) {
  const requested = process.argv.slice(2).filter(arg => arg.endsWith('.md')).map(arg => resolve(arg));
  const files = requested.length ? requested.filter(existsSync)
    : [...TREES.flatMap(tree => existsSync(join(ROOT, tree)) ? [...walk(join(ROOT, tree))] : []),
      ...ROOT_FILES.map(file => join(ROOT, file)).filter(existsSync)];
  const problems = [];
  let checked = 0;
  let exempt = 0;
  for (const file of files) {
    const rel = relative(ROOT, file).split('\\').join('/');
    if (rel.startsWith('..')) continue;
    if (EXEMPT.some(pattern => pattern.test(rel))) { exempt++; continue; }
    if (!TREES.some(tree => rel.startsWith(`${tree}/`)) && !ROOT_FILES.includes(rel)) continue;
    problems.push(...checkFile(rel, readFileSync(file, 'utf8')));
    checked++;
  }
  for (const problem of problems) console.log(`  ✗ ${problem}`);
  console.log(`\nmarkdown limits: ${checked} file(s) checked, ${exempt} exempt, ${problems.length} problem(s)`);
  process.exit(problems.length ? 1 : 0);
}
