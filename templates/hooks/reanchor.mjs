import { closeSync, constants, existsSync, fstatSync, lstatSync, openSync, readSync, realpathSync } from 'node:fs';
import { basename, dirname, isAbsolute, join, parse, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const LIMIT = 256 * 1024;
const bundledVersion = '{{REVERSA_VERSION}}';
const decoder = new TextDecoder('utf-8', { fatal: true });
const decode = bytes => decoder.decode(bytes).replace(/^\uFEFF+/, '');

function parseDocument(bytes, integers = []) {
  const text = decode(bytes);
  const value = JSON.parse(text);
  const keys = [];
  const numericTokens = {};
  let rootKey;
  // JSON.parse validates syntax; retain key identity and top-level number spelling.
  for (const [token, key, colon] of text.matchAll(/("(?:\\[\s\S]|[^"\\])*")(\s*:)?|[{}\[\]]|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null/g)) {
    if (colon) {
      const name = JSON.parse(key);
      const scope = keys.at(-1);
      if (scope.has(name)) throw new SyntaxError('Duplicate JSON key');
      scope.add(name);
      rootKey = keys.length === 1 && integers.includes(name) ? name : undefined;
      continue;
    }
    if (rootKey && typeof value[rootKey] === 'number') numericTokens[rootKey] = token;
    rootKey = undefined;
    if (token === '{') keys.push(new Set());
    else if (token === '}') keys.pop();
  }
  return { value, numericTokens };
}
const unknown = reason => ({ kind: 'unknown', reason });
const HARNESS = new Set(['claude-code', 'codex', 'omp']);
const COMMAND_EVENTS = new Set(['SessionStart', 'UserPromptSubmit', 'Stop']);
const clean = value => typeof value === 'string' ? value.replace(/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/gu, ' ').trim() : '';

function stat(path) {
  try { return lstatSync(path); }
  catch (err) { if (err.code === 'ENOENT') return null; throw err; }
}

function parentChain(path) {
  let current = parse(path).root;
  if (!current) throw new Error('Path is not absolute');
  const parts = dirname(path).slice(current.length).split(sep).filter(Boolean);
  return parts.map(part => {
    if (part === '.' || part === '..') throw new Error('Unsafe path');
    current = join(current, part);
    if (process.platform === 'win32') {
      const entry = lstatSync(current);
      if (!entry.isDirectory()) throw new Error('Unsafe directory');
      return entry;
    }
    const descriptor = openSync(current, constants.O_RDONLY | constants.O_DIRECTORY | constants.O_NOFOLLOW | constants.O_NONBLOCK);
    try {
      const entry = fstatSync(descriptor);
      if (!entry.isDirectory() || !sameFile(entry, lstatSync(current))) throw new Error('Unsafe directory');
      return entry;
    } finally { closeSync(descriptor); }
  });
}

const sameFile = (a, b) => a.dev === b.dev && a.ino === b.ino;
const unchanged = (a, b) => sameFile(a, b) && a.mtimeMs === b.mtimeMs && a.ctimeMs === b.ctimeMs && a.size === b.size;

function readBounded(path, limit = LIMIT, ownerConfig = false) {
  const chain = parentChain(path);
  const file = lstatSync(path);
  if (!file.isFile() || file.size > limit) throw new Error('Unsafe file');
  let fd;
  try { fd = openSync(path, constants.O_RDONLY | (constants.O_NOFOLLOW ?? 0) | (constants.O_NONBLOCK ?? 0)); }
  catch (err) { throw new Error('File changed before open', { cause: err }); }
  try {
    const opened = fstatSync(fd);
    if (!opened.isFile() || !unchanged(file, opened)) throw new Error('File changed');
    const before = parentChain(path);
    if (chain.length !== before.length || chain.some((entry, i) => !sameFile(entry, before[i]))) throw new Error('Directory changed');
    if (ownerConfig) {
      const parent = chain.at(-1);
      const uid = process.geteuid?.();
      if (uid === undefined || opened.uid !== uid || opened.mode & 0o077 || parent?.uid !== uid || parent.mode & 0o022) {
        throw new Error('Unsafe selector permissions');
      }
    }
    const buffer = Buffer.allocUnsafe(opened.size + 1);
    let offset = 0;
    while (offset < buffer.length) {
      const count = readSync(fd, buffer, offset, buffer.length - offset, null);
      if (!count) break;
      offset += count;
    }
    const after = parentChain(path);
    if (offset !== opened.size || !unchanged(opened, fstatSync(fd)) || !unchanged(file, lstatSync(path))
      || chain.length !== after.length || chain.some((entry, i) => !sameFile(entry, after[i]))) throw new Error('File changed');
    return buffer.subarray(0, offset);
  } catch (err) {
    throw new Error('Could not establish stable file bytes', { cause: err });
  } finally { closeSync(fd); }
}

export function readRecoverySelector(harness, env = process.env) {
  const key = harness === 'claude-code' ? 'claude' : harness;
  const config = env.XDG_CONFIG_HOME || (env.HOME && `${env.HOME}/.config`);
  if (!config || !isAbsolute(config) || config.split(sep).includes('..')) {
    return { mode: 'invalid', reason: 'selector-home' };
  }
  const path = join(config, 'agents', 'work-state.json');
  try {
    const bytes = readBounded(path, 4096, true);
    const { value: doc, numericTokens: numbers } = parseDocument(bytes, ['schema_version', 'revision']);
    if (numbers.schema_version !== '1' || doc.family !== 'work-state-recovery'
      || !/^[1-9]\d{0,19}$/.test(numbers.revision)
      || BigInt(numbers.revision) > 18446744073709551615n || !['observe', 'corrective'].includes(doc.stop_mode)
      || !['claude', 'codex', 'omp'].every(id => ['standalone', 'global', 'off'].includes(doc.owners?.[id]))) {
      return { mode: 'invalid', reason: 'selector-invalid', path, bytes };
    }
    return { mode: doc.owners[key], path, bytes };
  } catch (err) {
    if (err.code === 'ENOENT') return { mode: 'standalone', path };
    return { mode: 'invalid', reason: 'selector-unreadable', path };
  }
}

export function probeRecovery(cwd, { harness, session } = {}) {
  if (typeof cwd !== 'string' || !isAbsolute(cwd) || !HARNESS.has(harness) || typeof session !== 'string' || !session) return unknown('identity-unavailable');
  try {
    let root = realpathSync(cwd);
    for (;;) {
      const directory = join(root, '.reversa');
      const dir = stat(directory);
      if (dir && !dir.isDirectory()) return unknown('checkpoint-unavailable');
      const path = join(directory, 'state.json');
      if (dir && stat(path)) {
        const bytes = readBounded(path);
        const { value: state, numericTokens } = parseDocument(bytes, ['schema_version', 'delegation-format']);
        const active = state?.active;
        if (active == null) return { kind: 'absent' };
        if (typeof state.version !== 'string' || (state.version !== bundledVersion && !/^1\.13\.\d+$/.test(state.version)
          && !['1.14.0', '1.15.0'].includes(state.version))) return unknown('unsupported-reversa-version');
        if ((Object.hasOwn(state, 'schema_version') && numericTokens.schema_version !== '1')
          || (Object.hasOwn(state, 'delegation-format') && numericTokens['delegation-format'] !== '2')
          || !Array.isArray(active.delegations) || typeof active.owner?.generation !== 'string') return unknown('unsupported-reversa-schema');
        if (active.owner.harness !== harness || active.owner.session !== session) return { kind: 'foreign' };
        return { kind: 'owned', snapshot: { root, directory, path, bytes, active } };
      }
      const parent = dirname(root);
      if (parent === root) return { kind: 'absent' };
      root = parent;
    }
  } catch {
    return unknown('checkpoint-unavailable');
  }
}

export function verifyRecovery({ root, directory, path, bytes, active }, expired = () => false) {
  try {
    if (expired() || !readBounded(path).equals(bytes)) return unknown('checkpoint-unavailable');
    if (active.delegations.length || active.flow !== 'forward' || active.agent !== 'reversa-coding'
      || active.status !== 'working') return { kind: 'pass' };
    const match = /^(T\d{3,12})(?![a-zA-Z0-9_])(?: \[([^\]]+)\])?/.exec(clean(active.step));
    if (!match) return unknown('action-unavailable');
    const [, action, feature] = match;
    const requirements = join(directory, 'active-requirements.json');
    const source = readBounded(requirements);
    const folder = parseDocument(source).value?.['feature-dir'];
    if (typeof folder !== 'string' || /[\\:\p{Cc}]/u.test(folder) || (feature && feature !== folder)
      || folder.split('/').some(part => !part || part === '.' || part === '..')) return unknown('feature-unavailable');
    const actions = join(root, folder, 'actions.md');
    const table = readBounded(actions);
    const row = new RegExp(`^\\s*\\|\\s*${action}\\s*\\|`);
    let status;
    for (const line of decode(table).split('\n')) {
      if (!row.test(line)) continue;
      if (status !== undefined) return unknown('action-ambiguous');
      status = /\|\s*(?:`\[([Xx ])\]`|\[([Xx ])\])\s*\|\s*$/.exec(line)?.slice(1).find(value => value !== undefined) ?? null;
    }
    if (!status) return unknown('action-ambiguous');
    if (expired() || !readBounded(requirements).equals(source) || !readBounded(actions).equals(table)
      || !readBounded(path).equals(bytes) || expired()) return unknown('checkpoint-raced');
    return status === ' ' ? { kind: 'pass' }
      : { kind: 'contradiction', reason: 'stale-reversa-action', evidence: `${folder}/actions.md#${action}`, action };
  } catch {
    return unknown('checkpoint-unavailable');
  }
}

function renderWarning(verdict) {
  return verdict.kind === 'contradiction'
    ? `Checkpoint atrasado: ${verdict.action} consta como concluída em actions.md. Confira os artefatos e salve a posição pelo helper.`
    : null;
}

export function recoveryWarning(cwd, identity) {
  if (readRecoverySelector(identity?.harness).mode !== 'standalone') return null;
  const probe = probeRecovery(cwd, identity);
  return probe.kind === 'owned' ? renderWarning(verifyRecovery(probe.snapshot)) : null;
}

export function anchorFor(cwd, identity) {
  try {
    if (readRecoverySelector(identity?.harness).mode !== 'standalone') return null;
    const { snapshot } = probeRecovery(cwd, identity);
    if (!snapshot) return null;
    const { active } = snapshot;
    const flow = clean(active.flow);
    const agent = clean(active.agent);
    const step = clean(active.step);
    if (!/^[a-z][a-z-]{0,30}$/.test(flow) || !/^reversa(?:-[a-z0-9]+)*$/.test(agent) || !step) return null;
    const { step_index: index, step_total: total } = active;
    const count = Number.isSafeInteger(index) && Number.isSafeInteger(total) && index > 0 && index <= total ? ` (${index}/${total})` : '';
    const status = active.status === 'waiting_user' ? ' · aguardando sua resposta' : '';
    const verdict = verifyRecovery(snapshot);
    if (verdict.reason === 'checkpoint-raced' || !readBounded(snapshot.path).equals(snapshot.bytes)) return null;
    const warning = renderWarning(verdict);
    const hint = ' — Releia o estado, o gate e o SKILL.md instalado antes de agir.' + (warning ? ` ${warning}` : '');
    const prefix = Array.from(`🧭 Reversa › ${flow} › ${agent} › ${step}`);
    return prefix.slice(0, 600 - Array.from(count + status + hint).length).join('') + count + status + hint;
  } catch {
    return null;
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
