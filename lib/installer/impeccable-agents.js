import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { IMPECCABLE_AGENT_ID } from './bundled.js';
import { hashContent, hashFile, normalizeRel } from './manifest.js';
import { classifyTarget } from './reconcile.js';

export const IMPECCABLE_SUBAGENTS = ['asset-producer', 'documenter', 'finish-reviewer', 'manual-edit-applier', 'motion-reviewer']
  .map(role => `impeccable-${role}`);
const CLAUDE_SOURCE = fileURLToPath(new URL('../../templates/impeccable-agents/claude-code/', import.meta.url));
const CODEX_SOURCE = fileURLToPath(new URL('../../agents/impeccable/agents/', import.meta.url));
const OMP_RULE = `---
alwaysApply: true
---
# Impeccable subagents in OMP

When the Impeccable skill calls for a named subagent, dispatch it with OMP's \`task\` tool.
Use the hyphenated name as \`tasks[].agent\` and pass the full handoff requested by the skill in \`context\` and \`tasks[].task\`.
The available names are ${IMPECCABLE_SUBAGENTS.map(name => `\`${name}\``).join(', ')}.
Do not perform an independent review inline if the skill requires a separate reviewer.
`;

const NATIVE_TOOLS = ['read', 'write', 'edit', 'bash', 'glob', 'grep'];

// Translate only the pinned Claude frontmatter; keep the role prompt intact.
// The tool line is optional: `tools` lists what the agent may use, `disallowedTools` what it may not, and none means every tool.
function ompDefinition(src, name) {
  const [, description, mode, list, effort, body] = readFileSync(src, 'utf8').match(
    /^---\r?\nname: \S+\r?\ndescription: ([^\r\n]+)\r?\n(?:(tools|disallowedTools): ([^\r\n]+)\r?\n)?model: inherit\r?\neffort: (medium|high)\r?\nmaxTurns: \d+\r?\n---\r?\n([\s\S]*)$/,
  ) ?? [];
  if (!body) throw new Error(`Cannot translate the bundled Impeccable agent ${name} to OMP.`);
  const named = (list ?? '').split(', ').filter(Boolean).map(tool => tool.toLowerCase());
  let nativeTools = NATIVE_TOOLS;
  if (mode === 'tools') {
    if (named.some(tool => !NATIVE_TOOLS.includes(tool))) throw new Error(`Unsupported tool in the bundled Impeccable agent ${name}.`);
    nativeTools = named;
  } else if (mode === 'disallowedTools') {
    // A disallowed tool that OMP does not have needs no entry.
    nativeTools = NATIVE_TOOLS.filter(tool => !named.includes(tool));
  }
  return `---\nname: ${name}\ndescription: ${JSON.stringify(description)}\ntools: ${JSON.stringify(nativeTools)}\nthinkingLevel: ${effort}\n---\n${body}`;
}

// keepEdits: keep a native agent file that differs from the bundle instead of replacing it.
export function planImpeccableAgents(root, engines, skills, state, index, { report = true, keepEdits = false } = {}) {
  const plan = { writes: [], kept: [], removals: [] };
  if (!skills.includes(IMPECCABLE_AGENT_ID)) return plan;
  const selected = new Set(engines.map(engine => engine.id));
  const owned = new Set((state.created_files ?? []).map(normalizeRel));
  const unowned = new Map();
  const add = (rel, file) => {
    const hash = file.src ? hashFile(file.src) : hashContent(file.content);
    const decision = classifyTarget(root, rel, owned.has(rel) ? index : unowned, hash);
    if (decision.action === 'write') plan.writes.push({ rel, reason: decision.reason, ...file });
    else if (decision.action !== 'keep') return;
    // Only a file this installation owns is replaced: a user's own agent with the same name stays.
    else if (keepEdits || !owned.has(rel) || decision.reason !== 'modified') plan.kept.push({ rel, reason: decision.reason });
    else {
      const current = hashFile(join(root, rel));
      if (current !== hash) plan.writes.push({ rel, reason: 'replace', ...file, baseline: current, backup: true });
    }
  };
  for (const name of IMPECCABLE_SUBAGENTS) {
    const src = join(CLAUDE_SOURCE, `${name}.md`);
    if (selected.has('claude-code')) add(`.claude/agents/${name}.md`, { src });
    if (selected.has('codex')) {
      const file = `${name.replaceAll('-', '_')}.toml`;
      add(`.codex/agents/${file}`, { src: join(CODEX_SOURCE, file) });
    }
    if (selected.has('omp')) add(`.omp/agents/${name}.md`, { content: ompDefinition(src, name) });
  }
  if (selected.has('omp')) add('.omp/rules/impeccable.md', { content: OMP_RULE });
  if (report) {
    for (const { rel } of plan.writes) console.log(`  Install ${rel}`);
    for (const { rel, reason } of plan.kept) console.log(`  Keep ${rel} (${reason})`);
  }
  return plan;
}
