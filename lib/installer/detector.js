import { existsSync } from 'fs';
import { join } from 'path';
import { execFileSync } from 'child_process';

import { CANONICAL_SKILLS_DIR } from './skill-layout.js';
const AGENTS_BLOCK = { file: 'AGENTS.md', kind: 'block', addOnUpdate: true };
const CLAUDE_BLOCK = { file: 'CLAUDE.md', kind: 'block', compact: true, addOnUpdate: true };
const engine = (id, name, star, entry, skillsDir = CANONICAL_SKILLS_DIR) => ({ id, name, star, entry, skillsDir });

// entry: onde fica o cartão de roteamento do Reversa.
// kind 'owned' = arquivo só do Reversa; 'block' = bloco com marcas num arquivo do usuário.
export const ENGINES = [
  engine('claude-code', 'Claude Code', true,
    { file: '.claude/rules/reversa.md', kind: 'owned', compact: true }, '.claude/skills'),
  engine('codex', 'Codex', true, AGENTS_BLOCK),
  engine('omp', 'OMP', true, AGENTS_BLOCK),
  engine('cursor', 'Cursor', true,
    { file: '.cursor/rules/reversa.mdc', kind: 'owned', frontmatter: 'alwaysApply', legacyFile: '.cursorrules' }),
  engine('gemini-cli', 'Gemini CLI', false, { file: 'GEMINI.md', kind: 'block' }),
  engine('windsurf', 'Windsurf', false, { file: '.windsurfrules', kind: 'block' }),
  engine('antigravity', 'Antigravity', false, AGENTS_BLOCK),
  engine('kiro', 'Kiro', false, { file: '.kiro/steering/reversa.md', kind: 'owned' }, '.kiro/skills'),
  engine('opencode', 'Opencode', false, AGENTS_BLOCK),
  engine('hermes', 'Hermes', false, AGENTS_BLOCK),
  engine('cline', 'Cline', false, { file: '.clinerules', kind: 'block' }),
  engine('roo-code', 'Roo Code', false, { file: '.roorules', kind: 'block' }),
  engine('github-copilot', 'GitHub Copilot', false, { file: '.github/copilot-instructions.md', kind: 'block' }),
  engine('aider', 'Aider', false, { file: 'CONVENTIONS.md', kind: 'block' }),
  engine('amazon-q', 'Amazon Q Developer', false, { file: '.amazonq/rules/reversa.md', kind: 'owned' }),
];

// Gravado em toda instalação: OMP e outros harnesses que leem .agents/rules/.
export const SHARED_RULE = { file: '.agents/rules/reversa.md', kind: 'owned', frontmatter: 'alwaysApply' };

// Destinos únicos do cartão para um conjunto de engines.
export function entryTargets(engines) {
  const targets = new Map([[SHARED_RULE.file, SHARED_RULE], [AGENTS_BLOCK.file, AGENTS_BLOCK]]);
  for (const { id, entry } of engines) {
    if (id === 'claude-code') targets.set(CLAUDE_BLOCK.file, CLAUDE_BLOCK);
    const seen = targets.get(entry.file);
    if (!seen) targets.set(entry.file, entry);
    else if (entry.compact && !seen.compact) targets.set(entry.file, { ...seen, compact: true });
  }
  return [...targets.values()];
}

function commandExists(cmd) {
  if (!/^[a-zA-Z0-9_-]+$/.test(cmd)) return false;
  try {
    const finder = process.platform === 'win32' ? 'where' : 'which';
    execFileSync(finder, [cmd], { stdio: 'pipe' });
    return true;
  } catch {
    return false;
  }
}

export function detectEngines(projectRoot) {
  const detectors = {
    'claude-code': (r) => existsSync(join(r, '.claude')) || commandExists('claude'),
    'codex':       (r) => existsSync(join(r, 'AGENTS.md')) || commandExists('codex'),
    'omp':         (r) => existsSync(join(r, '.omp')) || commandExists('omp'),
    'cursor':      (r) => existsSync(join(r, '.cursor')) || existsSync(join(r, '.cursorrules')),
    'gemini-cli':  (r) => existsSync(join(r, 'GEMINI.md')) || commandExists('gemini'),
    'windsurf':    (r) => existsSync(join(r, '.windsurf')) || existsSync(join(r, '.windsurfrules')),
    'antigravity':    (r) => existsSync(join(r, '.antigravity')) || commandExists('agy'),
    'kiro':           (r) => existsSync(join(r, '.kiro')) || commandExists('kiro'),
    'opencode':       (r) => existsSync(join(r, '.opencode')) || commandExists('opencode'),
    'hermes':         (r) => existsSync(join(r, '.hermes')) || commandExists('hermes'),
    'cline':          (r) => existsSync(join(r, '.clinerules')) || existsSync(join(r, '.cline')),
    'roo-code':       (r) => existsSync(join(r, '.roorules')) || existsSync(join(r, '.roo')),
    'github-copilot': (r) => existsSync(join(r, '.github', 'copilot-instructions.md')),
    'aider':          (r) => existsSync(join(r, '.aider.conf.yml')) || commandExists('aider'),
    'amazon-q':       (r) => existsSync(join(r, '.amazonq')) || commandExists('q'),
  };

  return ENGINES.map(engine => ({
    ...engine,
    detected: detectors[engine.id]?.(projectRoot) ?? false,
  }));
}
