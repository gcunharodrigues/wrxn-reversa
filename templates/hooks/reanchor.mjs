import { closeSync, constants, existsSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT = 256 * 1024;
const HARNESS = new Set(['claude-code', 'codex', 'omp']);
const COMMAND_EVENTS = new Set(['SessionStart', 'UserPromptSubmit', 'Stop']);
const clean = value => typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').trim() : '';

function stat(path) {
  try { return lstatSync(path); }
  catch (err) { if (err.code === 'ENOENT') return null; throw err; }
}

function readBounded(path) {
  const file = stat(path);
  if (!file?.isFile() || file.size > LIMIT) return null;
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
    return offset === opened.size ? buffer.toString('utf8', 0, offset).replace(/^\uFEFF/, '') : null;
  } finally { closeSync(fd); }
}

function ownedSnapshot(cwd, { harness, session } = {}) {
  if (typeof cwd !== 'string' || !isAbsolute(cwd) || !HARNESS.has(harness) || typeof session !== 'string' || !session) return null;
  let root = realpathSync(cwd);
  for (;;) {
    const directory = join(root, '.reversa');
    const dir = stat(directory);
    if (dir && !dir.isDirectory()) return null;
    const path = join(directory, 'state.json');
    if (dir && stat(path)) {
      const bytes = readBounded(path);
      const active = bytes === null ? null : JSON.parse(bytes)?.active;
      return active?.owner?.harness === harness && active.owner.session === session ? { root, directory, path, bytes, active } : null;
    }
    const parent = dirname(root);
    if (parent === root) return null;
    root = parent;
  }
}

function contradiction({ root, directory, path, bytes, active }) {
  try {
    if (active.flow !== 'forward' || active.agent !== 'reversa-coding' || active.status !== 'working') return null;
    const match = /^(T\d{3,12})\b(?: \[([^\]]+)\])?/.exec(clean(active.step));
    if (!match) return null;
    const [, action, feature] = match;
    const requirements = join(directory, 'active-requirements.json');
    const source = readBounded(requirements);
    if (source === null) return null;
    const folder = JSON.parse(source)?.['feature-dir'];
    if (typeof folder !== 'string' || /[\\:\p{Cc}]/u.test(folder) || (feature && feature !== folder)) return null;
    let parent = root;
    for (const part of folder.split('/')) {
      if (!part || part === '.' || part === '..') return null;
      parent = join(parent, part);
      if (!stat(parent)?.isDirectory()) return null;
    }
    const actions = join(parent, 'actions.md');
    const table = readBounded(actions);
    if (table === null) return null;
    const row = new RegExp(`^\\s*\\|\\s*${action}\\s*\\|`);
    let status;
    for (const line of table.split('\n')) {
      if (!row.test(line)) continue;
      if (status !== undefined) return null;
      status = /\|\s*(?:`\[([Xx ])\]`|\[([Xx ])\])\s*\|\s*$/.exec(line)?.slice(1).find(value => value !== undefined) ?? null;
    }
    if (!status || status.toUpperCase() !== 'X') return null;
    if (readBounded(requirements) !== source || readBounded(actions) !== table || readBounded(path) !== bytes) return null;
    return `Checkpoint atrasado: ${action} consta como concluída em actions.md. Confira os artefatos e salve a posição pelo helper.`;
  } catch (err) {
    if (err instanceof SyntaxError || err instanceof TypeError || err.code) return null;
    throw err;
  }
}

export function recoveryWarning(cwd, identity) {
  try {
    const snapshot = ownedSnapshot(cwd, identity);
    return snapshot ? contradiction(snapshot) : null;
  } catch (err) {
    if (err instanceof SyntaxError || err instanceof TypeError || err.code) return null;
    throw err;
  }
}

export function anchorFor(cwd, identity) {
  try {
    const snapshot = ownedSnapshot(cwd, identity);
    if (!snapshot) return null;
    const { active } = snapshot;
    const flow = clean(active.flow);
    const agent = clean(active.agent);
    const step = clean(active.step);
    if (!/^[a-z][a-z-]{0,30}$/.test(flow) || !/^reversa(?:-[a-z0-9]+)*$/.test(agent) || !step) return null;
    const { step_index: index, step_total: total } = active;
    const count = Number.isSafeInteger(index) && Number.isSafeInteger(total) && index > 0 && index <= total ? ` (${index}/${total})` : '';
    const status = active.status === 'waiting_user' ? ' · aguardando sua resposta' : '';
    const warning = contradiction(snapshot);
    const hint = ' — Releia o estado, o gate e o SKILL.md instalado antes de agir.' + (warning ? ` ${warning}` : '');
    const prefix = Array.from(`🧭 Reversa › ${flow} › ${agent} › ${step}`);
    return prefix.slice(0, 600 - Array.from(count + status + hint).length).join('') + count + status + hint;
  } catch (err) {
    if (err instanceof SyntaxError || err instanceof TypeError || err.code) return null;
    throw err;
  }
}

function handle(harness, event) {
  if (!COMMAND_EVENTS.has(event?.hook_event_name) || event.agent_id || event.agent_type) return null;
  const identity = { harness, session: event.session_id };
  if (event.hook_event_name === 'Stop') {
    if (event.stop_hook_active === true) return null;
    const warning = recoveryWarning(event.cwd, identity);
    return warning ? { systemMessage: warning.slice(0, 240) } : null;
  }
  const anchor = anchorFor(event.cwd, identity);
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
