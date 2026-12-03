import { closeSync, constants, existsSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT = 256 * 1024;
const HARNESS = new Set(['claude-code', 'codex', 'omp']);
const COMMAND_EVENTS = new Set(['SessionStart', 'UserPromptSubmit']);
const clean = value => typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').trim() : '';

function stat(path) {
  try { return lstatSync(path); }
  catch (err) { if (err.code === 'ENOENT') return null; throw err; }
}

function readActive(cwd) {
  let root = realpathSync(cwd);
  for (;;) {
    const directory = join(root, '.reversa');
    const dir = stat(directory);
    if (dir && !dir.isDirectory()) return null;
    const path = join(directory, 'state.json');
    const file = dir ? stat(path) : null;
    if (file) {
      if (!file.isFile() || file.size > LIMIT) return null;
      const fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0));
      try {
        const opened = fstatSync(fd);
        if (!opened.isFile() || opened.size > LIMIT) return null;
        const buffer = Buffer.allocUnsafe(opened.size + 1);
        let offset = 0;
        while (offset < buffer.length) {
          const count = readSync(fd, buffer, offset, buffer.length - offset, null);
          if (!count) break;
          offset += count;
        }
        if (offset !== opened.size) return null;
        return JSON.parse(buffer.toString('utf8', 0, offset).replace(/^\uFEFF/, '')).active;
      } finally { closeSync(fd); }
    }
    const parent = dirname(root);
    if (parent === root) return null;
    root = parent;
  }
}

export function anchorFor(cwd, { harness, session } = {}) {
  if (typeof cwd !== 'string' || !isAbsolute(cwd) || !HARNESS.has(harness) || typeof session !== 'string' || !session) return null;
  try {
    const active = readActive(cwd);
    if (active?.owner?.harness !== harness || active.owner.session !== session) return null;
    const flow = clean(active.flow);
    const agent = clean(active.agent);
    const step = clean(active.step);
    if (!/^[a-z][a-z-]{0,30}$/.test(flow) || !/^reversa(?:-[a-z0-9]+)*$/.test(agent) || !step) return null;
    const { step_index: index, step_total: total } = active;
    const count = Number.isSafeInteger(index) && Number.isSafeInteger(total) && index > 0 && index <= total ? ` (${index}/${total})` : '';
    const status = active.status === 'waiting_user' ? ' · aguardando sua resposta' : '';
    const hint = ' — Releia o estado, o gate e o SKILL.md instalado antes de agir.';
    const prefix = Array.from(`🧭 Reversa › ${flow} › ${agent} › ${step}`);
    return prefix.slice(0, 600 - Array.from(count + status + hint).length).join('') + count + status + hint;
  } catch (err) {
    if (err instanceof SyntaxError || err instanceof TypeError || err.code) return null;
    throw err;
  }
}

function handle(harness, event) {
  if (!COMMAND_EVENTS.has(event?.hook_event_name) || event.agent_id || event.agent_type) return null;
  const anchor = anchorFor(event.cwd, { harness, session: event.session_id });
  return anchor && { hookSpecificOutput: { hookEventName: event.hook_event_name, additionalContext: anchor } };
}

function main() {
  const harness = process.argv[2];
  if (process.argv.length !== 3 || !['claude-code', 'codex'].includes(harness)) return;
  let request;
  const payload = Buffer.allocUnsafe(LIMIT + 1);
  let length = 0;
  while (length < payload.length) {
    const count = readSync(0, payload, length, payload.length - length, null);
    if (!count) break;
    length += count;
  }
  if (length > LIMIT) return;
  try { request = JSON.parse(payload.toString('utf8', 0, length)); }
  catch (err) { if (err instanceof SyntaxError) return; throw err; }
  const output = handle(harness, request);
  if (output) process.stdout.write(`${JSON.stringify(output)}\n`);
}

const entry = process.argv[1];
if (entry && basename(entry) === 'reanchor.mjs' && existsSync(entry) && realpathSync(entry) === fileURLToPath(import.meta.url)) main();
