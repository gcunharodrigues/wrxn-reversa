#!/usr/bin/env node
// Verifies a skill locale overlay (locales/<lang>/) against the Portuguese source.
//
// Usage:
//   node scripts/verify-locales.mjs [--lang en] [<skill-id>|templates ...]
//
// With IDs, only those skills (or the templates tree) are checked.
// A full run also builds the merged bundle (source + overlay) in a temporary
// directory and runs the invocation and reference verifiers against it.
// Exits 1 on any error. Rules: locales/README.md.
import { spawnSync } from 'child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync } from 'fs';
import { tmpdir } from 'os';
import { dirname, extname, join, resolve } from 'path';
import { fileURLToPath } from 'url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEXT = new Set(['.md', '.yaml', '.yml', '.feature', '.tpl', '.json', '.toml', '.html', '.txt']);
const SKIP_SKILLS = new Set(['impeccable']);
// Installed templates that carry prose. Other template trees are package assets.
const TEMPLATE_SCOPE = [/^forward\//, /^hooks\/README\.md$/, /^plan\.md$/, /^engines\/(worker-)?card\.md$/, /^config(\.user)?\.toml$/,
  // Must stay an exact copy of the paradigm-advisor catalog (verify-references.py).
  /^migration\/catalogs\/paradigm_catalog\.md$/];

// Portuguese words that are not English words.
const PT = new Set(('não você para uma são está estão com dos das pelo pela pelos pelas também quando cada deve devem ' +
  'arquivo arquivos ou que os se é à ao aos às em um na nos nas mais como sem sobre entre já só este esta esse essa isso ' +
  'seu sua ser foi tem antes depois então onde todo todos todas usuário código regra regras nunca sempre apenas pasta ' +
  'etapa fluxo isto aqui ainda mesmo mesma outro outra outros outras qual quais muito pode podem deste desta nesse nessa ' +
  'nesta neste até porque senão caso seja sejam foram será serão têm há').split(' '));
const NEEDS_OVERLAY = 0.03;   // source density at or above this: translation required
const MAYBE_MIXED = 0.012;    // source density at or above this with no overlay: warning
const MAX_RESIDUAL = 0.012;   // overlay density at or above this: error

const TYPED = [['CONTINUAR', 'CONTINUE'], ['INICIAR', 'START']];
const MARKERS = [['[DÚVIDA]', '[NEEDS CLARIFICATION]']];
const PLACEHOLDER = /(^|[\/$:._-])(caminho|arquivo|nome|tela|recurso|linha|pasta|modulo|exemplo)([\/:._-]|\d|$)/;
const EXT = /\.(md|json|jsonl|yaml|yml|toml|mjs|js|py|sh|ps1|html|tpl|feature|svg|png|css|txt|log)$/;

const args = process.argv.slice(2);
const flag = name => {
  const at = args.indexOf(name);
  return at < 0 ? undefined : args.splice(at, 2)[1];
};
const lang = flag('--lang') ?? 'en';
const only = new Set(args);
const OVERLAY = join(ROOT, 'locales', lang);

const errors = [];
const warnings = [];
const read = file => readFileSync(file, 'utf8').replace(/\r\n/g, '\n');
// URLs, host names, and snake_case identifiers are dropped first: `github.com` is not the Portuguese word "com".
const words = text => text.toLowerCase().replace(/https?:\/\/\S+|\b[\w-]+(\.[\w-]+)*\.(com|org|net|io|dev|br)\b|[\p{L}\d]+(_[\p{L}\d]+)+/gu, ' ').match(/\p{L}+/gu) ?? [];
function density(text) {
  const all = words(text);
  const hits = all.filter(word => PT.has(word)).length;
  // Short files (openai.yaml) need two hits before the ratio counts.
  return all.length === 0 || (all.length < 30 && hits < 2) ? 0 : hits / all.length;
}
function* walk(dir, base = '') {
  if (!existsSync(dir)) return;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const rel = base ? `${base}/${entry.name}` : entry.name;
    if (entry.isDirectory()) yield* walk(join(dir, entry.name), rel);
    else if (entry.isFile()) yield rel;
  }
}
const inScope = (tree, rel) => {
  if (!TEXT.has(extname(rel))) return false;
  if (tree === 'agents') return !SKIP_SKILLS.has(rel.split('/')[0]) && !/\/scripts\//.test(`/${rel}`);
  return TEMPLATE_SCOPE.some(pattern => pattern.test(rel));
};
const selected = (tree, rel) => only.size === 0 || only.has(tree === 'agents' ? rel.split('/')[0] : 'templates');

// Structure that must be the same on line N of both files.
function shape(line) {
  const indent = /^\s*/.exec(line)[0].replace(/\t/g, '    ').length;
  const body = line.trim();
  if (body === '') return 'blank';
  const fence = /^(```|~~~)/.exec(body);
  if (fence) return `fence:${body}`;
  const heading = /^(#{1,6})\s/.exec(body);
  if (heading) return `h${heading[1].length}`;
  const kind = /^[-*+]\s/.test(body) ? 'ul' : /^\d+[.)]\s/.test(body) ? 'ol' : /^>/.test(body) ? 'quote'
    : body.startsWith('|') ? `row:${(body.replace(/\\\|/g, '').match(/\|/g) ?? []).length}` : 'text';
  return `${kind}@${indent}`;
}

// Inline code spans that are machine tokens: paths, file names, slash commands, skill IDs.
function machineTokens(line) {
  const out = [];
  for (const [, span] of line.matchAll(/(?<!`)`([^`\n]+)`(?!`)/g)) {
    if (/[\s<>{}*|[\]]/.test(span) || /[^\x00-\x7F]/.test(span)) continue;
    // A one-segment slash word that is not a skill command is a descriptive placeholder (`/nome`).
    if (/^\/[a-z:]+$/.test(span) && !/^\/(reversa|impeccable|goal)\b/.test(span)) continue;
    // Illustrative paths built from Portuguese placeholder words (`caminho/arquivo.ext`) are translated.
    if (PLACEHOLDER.test(span)) continue;
    if (span.includes('/') || EXT.test(span) || /^reversa(-[a-z0-9]+)*$/.test(span) || /^[a-z]+_[a-z_]+$/.test(span)) out.push(span);
  }
  return out;
}

const INVARIANT_FRONTMATTER = /^\s*(name|license|disable-model-invocation|metadata|author|version|framework|role|phase)\s*:/;
const YAML_TRANSLATABLE = /^\s*(display_name|short_description|default_prompt)\s*:/;

function checkPair(label, sourceFile, overlayFile) {
  const source = read(sourceFile);
  const target = read(overlayFile);
  const fail = message => errors.push(`${label}: ${message}`);
  if (source === target) return fail('overlay is identical to the source; delete it');

  const a = source.split('\n');
  const b = target.split('\n');
  if (a.length !== b.length) {
    fail(`line count differs (source ${a.length}, overlay ${b.length})`);
  } else {
    let reported = 0;
    let frontmatter = label.endsWith('SKILL.md') && a[0] === '---';
    let fenced = false;
    for (let i = 0; i < a.length; i++) {
      const n = i + 1;
      if (frontmatter && i > 0 && a[i] === '---') frontmatter = false;
      else if (frontmatter && INVARIANT_FRONTMATTER.test(a[i]) && a[i] !== b[i]) fail(`line ${n}: frontmatter key must not change`);
      if (label.endsWith('openai.yaml') && !YAML_TRANSLATABLE.test(a[i]) && a[i].includes(':') && !a[i].trim().startsWith('#')
        && a[i].split(':')[0] !== b[i].split(':')[0]) fail(`line ${n}: YAML key must not change`);
      const sa = shape(a[i]);
      const sb = shape(b[i]);
      if (sa.startsWith('fence:')) fenced = !fenced;
      // Inside a fence only blank lines and indentation-free structure are compared loosely.
      const same = fenced && !sa.startsWith('fence:') ? (sa === 'blank') === (sb === 'blank') : sa === sb;
      if (!same && reported++ < 5) fail(`line ${n}: structure differs (source ${sa}, overlay ${sb})`);
      if (!same) continue;
      for (const token of machineTokens(a[i])) {
        if (!b[i].includes(token) && reported++ < 8) fail(`line ${n}: machine token \`${token}\` is missing`);
      }
      if (b[i].length > 2000 && a[i].length <= 2000) fail(`line ${n}: longer than 2000 characters`);
    }
    if (reported > 8) fail(`${reported - 8} more line issue(s) not shown`);
  }

  const rest = density(target);
  if (rest >= MAX_RESIDUAL) {
    const worst = b.map((line, i) => [words(line).filter(word => PT.has(word)).length, i + 1])
      .filter(([hits]) => hits >= 3).sort((x, y) => y[0] - x[0]).slice(0, 5).map(([, n]) => n);
    fail(`Portuguese text remains (${(rest * 100).toFixed(1)}% of words; check lines ${worst.join(', ')})`);
  }
  for (const [pt, en] of TYPED) {
    const typed = new RegExp(`\\b${pt}\\b`);
    if (!typed.test(source)) continue;
    if (!new RegExp(`\\b${en}\\b`).test(target)) fail(`source uses ${pt}; overlay must use ${en}`);
    else if (!typed.test(target)) fail(`overlay must say once that ${pt} also works`);
  }
  for (const [pt, en] of MARKERS) {
    if (source.includes(pt) && !target.includes(en)) fail(`source uses ${pt}; overlay must use ${en}`);
  }
}

let checked = 0;
let shared = 0;
for (const tree of ['agents', 'templates']) {
  const overlayFiles = new Set(walk(join(OVERLAY, tree)));
  for (const rel of overlayFiles) {
    if (!selected(tree, rel)) continue;
    if (!existsSync(join(ROOT, tree, rel))) errors.push(`${tree}/${rel}: overlay file has no source file`);
    else if (!inScope(tree, rel)) errors.push(`${tree}/${rel}: file type or tree is not translatable`);
  }
  for (const rel of walk(join(ROOT, tree))) {
    if (!inScope(tree, rel) || !selected(tree, rel)) continue;
    const label = `${tree}/${rel}`;
    if (overlayFiles.has(rel)) {
      checkPair(label, join(ROOT, tree, rel), join(OVERLAY, tree, rel));
      checked++;
      continue;
    }
    const d = density(read(join(ROOT, tree, rel)));
    if (d >= NEEDS_OVERLAY) errors.push(`${label}: missing translation (${(d * 100).toFixed(1)}% Portuguese words)`);
    else if (d >= MAYBE_MIXED) warnings.push(`${label}: no overlay, but ${(d * 100).toFixed(1)}% Portuguese words`);
    shared++;
  }
}

// The merged bundle must pass the same structural verifiers as the source tree.
if (only.size === 0 && errors.length === 0) {
  const out = mkdtempSync(join(tmpdir(), `reversa-locale-${lang}-`));
  try {
    for (const tree of ['agents', 'templates']) {
      mkdirSync(join(out, tree), { recursive: true });
      cpSync(join(ROOT, tree), join(out, tree), { recursive: true });
      if (existsSync(join(OVERLAY, tree))) cpSync(join(OVERLAY, tree), join(out, tree), { recursive: true, force: true });
    }
    for (const [script, target] of [['verify-invocation.py', join(out, 'agents')], ['verify-references.py', out]]) {
      const run = spawnSync('python3', [join(ROOT, 'scripts', script), target], { encoding: 'utf8' });
      if (run.status !== 0) errors.push(`${script} fails on the merged ${lang} bundle:\n${(run.stdout + run.stderr).trim()}`);
    }
  } finally {
    rmSync(out, { recursive: true, force: true });
  }
}

for (const warning of warnings) console.log(`  ! ${warning}`);
for (const error of errors) console.log(`  ✗ ${error}`);
console.log(`\nlocale ${lang}: ${checked} translated file(s), ${shared} shared file(s), ${warnings.length} warning(s), ${errors.length} error(s)`);
process.exit(errors.length ? 1 : 0);
