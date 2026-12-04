import { createHash, randomUUID } from 'node:crypto';
import { closeSync, existsSync, lstatSync, mkdirSync, openSync, readFileSync, realpathSync, renameSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const STATE = '.reversa/state.json';
const LOCK = '.reversa/session.lock';
const FIXED = new Set([STATE, '.reversa/plan.md', '.reversa/config.toml', '.reversa/active-requirements.json',
  '.reversa/forward-autonomous.json', '.reversa/active-ideation.json', '_reversa_docs/.state.json', '_reversa_docs/.config.json']);
const FLOWS = new Set(['discovery', 'forward', 'new', 'migration', 'docs', 'pricing', 'brainstorm', 'refactor', 'debugger', 'reconstruction', 'n8n']);
const POSITION_STATUS = new Set(['ready', 'working', 'waiting_user', 'waiting_delegate']);
const ATTEMPT_STATUS = new Set(['dispatched', 'partial', 'blocked', 'completed', 'cancelled']);
const digest = value => createHash('sha256').update(value).digest('hex');
const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
const hex = x => typeof x === 'string' && /^[a-f0-9]{64}$/.test(x);
const hashOrMissing = x => x === null || hex(x);
const singleLine = (x, limit) => typeof x === 'string' && x.length > 0 && x.length <= limit && !/[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(x) && x.trim() === x;
const skillId = x => typeof x === 'string' && /^reversa(?:-[a-z0-9]+)*$/.test(x);
const sameIdentity = (a, b) => a?.harness === b.harness && a?.session === b.session;
const isIdentity = x => object(x) && singleLine(x.harness, 40) && singleLine(x.session, 128);
const inFlight = active => active.delegations.find(attempt => attempt.status === 'dispatched');
const iso = () => new Date().toISOString();

export class SessionError extends Error {
  constructor(code, details = {}) {
    super(code);
    this.code = code;
    this.details = details;
  }
}

function refuse(code, details) {
  throw new SessionError(code, details);
}

function stat(path) {
  try { return lstatSync(path); }
  catch (err) { if (err.code === 'ENOENT') return null; throw err; }
}

function checkout(root) {
  if (typeof root !== 'string' || !isAbsolute(root)) refuse('invalid_request');
  const physical = realpathSync(root);
  if (!lstatSync(physical).isDirectory()) refuse('unsafe_path');
  return physical;
}

function parts(rel) {
  if (typeof rel !== 'string' || /[\\:\p{Cc}]/u.test(rel)) return null;
  const list = rel.split('/');
  return list.some(p => !p || p === '.' || p === '..') ? null : list;
}

function safePath(root, rel, { createParents = false } = {}) {
  const list = parts(rel);
  if (!list) refuse('unsafe_path');
  let path = root;
  for (let i = 0; i < list.length; i++) {
    path = join(path, list[i]);
    const last = i === list.length - 1;
    const entry = stat(path);
    if (entry && !(last ? entry.isFile() : entry.isDirectory())) refuse('unsafe_path', { path: rel });
    if (!entry && !last && createParents) mkdirSync(path);
  }
  return path;
}

function bytes(path) {
  try { return readFileSync(path); }
  catch (err) { if (err.code === 'ENOENT') return null; throw err; }
}

const hash = data => data === null ? null : digest(data);

function parseObject(data, code, path) {
  let value;
  try { value = JSON.parse(data.toString('utf8').replace(/^\uFEFF/, '')); }
  catch (err) { if (!(err instanceof SyntaxError)) throw err; }
  if (!object(value)) refuse(code, { path });
  return value;
}

function isPosition(p) {
  return object(p) && FLOWS.has(p.flow) && skillId(p.orchestrator) && skillId(p.agent)
    && typeof p.skill_path === 'string' && p.skill_path.length <= 4096 && isAbsolute(p.skill_path)
    && singleLine(p.step, 240) && POSITION_STATUS.has(p.status)
    && ((p.step_index === null && p.step_total === null) || (Number.isSafeInteger(p.step_index)
      && Number.isSafeInteger(p.step_total) && p.step_index > 0 && p.step_index <= p.step_total));
}

function validAttempt(d) {
  return object(d) && singleLine(d.id, 80) && singleLine(d.generation, 80) && ATTEMPT_STATUS.has(d.status)
    && singleLine(d.target, 160) && typeof d.checkout === 'string' && isAbsolute(d.checkout)
    && skillId(d.agent) && singleLine(d.step, 240) && d.inputs instanceof Array && d.outputs instanceof Array
    && [...d.inputs, ...d.outputs].every(entry => object(entry) && parts(entry.path)
      && typeof entry.required === 'boolean' && hashOrMissing(entry.sourceHash) && hashOrMissing(entry.targetHash));
}

function readState(root, allowMissing) {
  const path = safePath(root, STATE);
  const data = bytes(path);
  if (!data && !allowMissing) refuse('invalid_state', { path: STATE });
  const state = data ? parseObject(data, 'invalid_state', STATE) : {};
  const active = state.active;
  if (active != null && (!isPosition(active) || !isIdentity(active.owner) || !singleLine(active.owner.generation, 80)
    || !['inline', 'delegated'].includes(active.mode) || !Array.isArray(active.delegations)
    || !active.delegations.every(validAttempt) || active.delegations.filter(d => d.status === 'dispatched').length > 1)) {
    refuse('invalid_state', { path: STATE });
  }
  return { state, stateHash: hash(data) };
}

function mutex(root, operation, allowCreate = false) {
  const dir = join(root, '.reversa');
  let directory = stat(dir);
  let created = false;
  if (!directory && allowCreate) {
    try { mkdirSync(dir); created = true; }
    catch (err) { if (err.code !== 'EEXIST') throw err; }
    directory = stat(dir);
  }
  if (!directory) refuse('invalid_state', { path: '.reversa' });
  if (!directory.isDirectory()) refuse('unsafe_path', { path: '.reversa' });
  const lock = join(root, LOCK);
  try { mkdirSync(lock); }
  catch (err) { if (err.code === 'EEXIST') refuse('busy', { path: LOCK }); throw err; }
  const holder = join(lock, 'holder.json');
  const unlock = () => {
    if (stat(holder)) unlinkSync(holder);
    rmdirSync(lock);
    if (created) pruneEmpty(dir);
  };
  try { writeFileSync(holder, JSON.stringify({ operation, pid: process.pid, started_at: iso() }), { flag: 'wx' }); }
  catch (err) { unlock(); throw err; }
  return unlock;
}

function pruneEmpty(path) {
  try { rmdirSync(path); }
  catch (err) { if (!['ENOENT', 'ENOTEMPTY', 'EEXIST'].includes(err.code)) throw err; }
}

function replace(path, content) {
  const temp = `${path}.${randomUUID()}.tmp`;
  const fd = openSync(temp, 'wx', stat(path)?.mode ?? 0o600);
  let renamed = false;
  try {
    try { writeFileSync(fd, content); }
    finally { closeSync(fd); }
    renameSync(temp, path);
    renamed = true;
  } finally {
    if (!renamed) unlinkSync(temp);
  }
}

const json = value => `${JSON.stringify(value, null, 2)}\n`;

function statePathFrom(root, configured, fallback) {
  const target = typeof configured === 'string' && configured ? configured : fallback;
  const rel = relative(root, resolve(root, target)).split(sep).join('/');
  return parts(rel) ? rel : null;
}

function managed(root, state, rel) {
  if (FIXED.has(rel)) return true;
  const output = statePathFrom(root, state.output_folder, '_reversa_sdd');
  if (output && (rel === `${output}/migration/.state.json` || rel === `${output}/reconstruction-plan.md`)) return true;
  const forward = statePathFrom(root, state.forward_folder, '_reversa_forward');
  if (forward && rel.startsWith(`${forward}/`) && rel.endsWith('/actions.md') && rel !== `${forward}/actions.md`) return true;
  if (rel.endsWith('/actions.md')) {
    const active = bytes(safePath(root, '.reversa/active-requirements.json'));
    if (active) {
      const feature = parseObject(active, 'invalid_state', '.reversa/active-requirements.json')['feature-dir'];
      const folder = typeof feature === 'string' && feature ? statePathFrom(root, feature, null) : null;
      if (folder && rel === `${folder}/actions.md`) return true;
    }
  }
  return /^_reversa_bugs\/[^/]+\/bugs\/[^/]+\/bug\.md$/.test(rel)
    || /^_reversa_refactor\/[^/]+\/(?:opportunities\/[^/]+\.md|transformations\/[^/]+\/transformation\.md)$/.test(rel);
}

function controlPath(root, state, rel, flow) {
  const path = safePath(root, rel);
  if (!managed(root, state, rel) || (flow && (
    (rel.startsWith('_reversa_bugs/') && flow !== 'debugger') || (rel.startsWith('_reversa_refactor/') && flow !== 'refactor')))) {
    refuse('unsafe_path', { path: rel });
  }
  return path;
}

function publicActive(active) {
  if (!active) return null;
  const { owner, delegations, ...position } = active;
  const { generation, ...publicOwner } = owner;
  return { ...position, owner: publicOwner, ownerRevision: digest(generation),
    delegations: delegations.map(({ generation: _, ...record }) => record) };
}

function result(active, identity, fields) {
  return { ok: true, active: publicActive(active),
    ...(active && identity && sameIdentity(active.owner, identity) ? { generation: active.owner.generation } : {}), ...fields };
}

function requireIdentity(identity) {
  if (!isIdentity(identity)) refuse('invalid_request');
  return { harness: identity.harness, session: identity.session };
}

function requireOwner(active, identity, generation) {
  if (!active || !sameIdentity(active.owner, identity)) refuse('foreign_owner', { active: publicActive(active) });
  if (active.owner.generation !== generation) refuse('stale_generation', { active: publicActive(active) });
}

function position(p) {
  if (!isPosition(p) || p.status === 'waiting_delegate') refuse('invalid_request');
  const { flow, orchestrator, agent, skill_path, step, step_index, step_total, status } = p;
  if (!stat(skill_path)?.isFile() || realpathSync(skill_path) !== skill_path || !skill_path.endsWith(`${sep}${agent}${sep}SKILL.md`)) {
    refuse('unsafe_path', { path: skill_path });
  }
  return { flow, orchestrator, agent, skill_path, step, step_index, step_total, status };
}

function newOwner(identity) {
  return { ...identity, generation: randomUUID(), heartbeat_at: iso() };
}

function claim(state, req, identity) {
  // A satellite checkout is coordinated from its hub and never owns a flow.
  if (state.role === 'satellite') refuse('satellite_checkout');
  const active = state.active;
  const next = position(req.position);
  if (active && (!sameIdentity(active.owner, identity) || active.flow !== next.flow)) {
    refuse('foreign_owner', { active: publicActive(active) });
  }
  if (active) return active;
  return state.active = { ...next, mode: 'inline', owner: newOwner(identity), delegations: [] };
}

function transfer(state, req, identity) {
  const active = state.active;
  if (req.confirmed !== true || req.priorSessionQuiescent !== true || !hex(req.expectedOwnerRevision)) refuse('invalid_request');
  if (!active || digest(active.owner.generation) !== req.expectedOwnerRevision) {
    refuse('stale_generation', { active: publicActive(active) });
  }
  const pending = inFlight(active);
  if (pending && pending.id !== req.stoppedDelegationId) refuse('pending_delegation', { id: pending.id });
  if (req.stoppedDelegationId !== undefined && !pending) refuse('invalid_request');
  if (pending) {
    pending.status = 'cancelled';
    pending.returned_at = iso();
    active.mode = 'inline';
    active.status = 'ready';
  }
  active.owner = newOwner(identity);
  return active;
}

function writeControl(root, state, req) {
  if (!hashOrMissing(req.expectedHash)) refuse('invalid_request');
  const path = controlPath(root, state, req.path, state.active.flow);
  const before = bytes(path);
  if (hash(before) !== req.expectedHash) refuse('stale_content', { path: req.path });
  let after = req.content;
  if (req.path.endsWith('.json')) {
    if (!object(after)) refuse('invalid_request', { path: req.path });
    if (before) parseObject(before, 'invalid_state', req.path);
    if (req.path === STATE) {
      if (Object.hasOwn(after, 'active')) refuse('invalid_request', { path: STATE });
      // `checkpoints` merges key by key, so one agent's entry does not need the others resent.
      const checkpoints = object(state.checkpoints) && object(after.checkpoints)
        ? { checkpoints: { ...state.checkpoints, ...after.checkpoints } } : {};
      after = { ...state, ...after, ...checkpoints };
    }
    after = json(after);
  } else if (typeof after !== 'string') refuse('invalid_request', { path: req.path });
  replace(safePath(root, req.path, { createParents: true }), after);
  // stateHash lets the caller chain the next state write without an `inspect`.
  return { path: req.path, sha256: digest(after), stateHash: req.path === STATE ? digest(after) : hash(bytes(safePath(root, STATE))) };
}

function snapshotEntries(root, target, state, entries, output, seen) {
  if (!Array.isArray(entries)) refuse('invalid_request');
  return entries.map(entry => {
    if (!object(entry) || !parts(entry.path) || typeof entry.required !== 'boolean') refuse('invalid_request');
    const { path, required } = entry;
    const key = path.toLowerCase();
    if (seen.has(key)) refuse('invalid_request');
    const sourcePath = safePath(root, path);
    const targetPath = safePath(target, path);
    if (key === LOCK || key.startsWith(`${LOCK}/`) || key === '.git' || key.startsWith('.git/')
      || (output && (managed(root, state, path) || managed(root, state, key)
        || (key.startsWith('.reversa/') && !key.startsWith('.reversa/context/'))))) refuse('unsafe_path', { path });
    seen.add(key);
    const sourceHash = hash(bytes(sourcePath));
    const targetHash = sourcePath === targetPath ? sourceHash : hash(bytes(targetPath));
    if (!output && required && (!sourceHash || !targetHash)) refuse('missing_input', { path });
    if (!output && sourceHash !== targetHash) refuse('stale_content', { path });
    return { path, required, sourceHash, targetHash };
  });
}

function startDelegate(root, state, active, req) {
  if (inFlight(active)) refuse('pending_delegation');
  if (active.status === 'waiting_user') refuse('invalid_request');
  if (!singleLine(req.target, 160)) refuse('invalid_request');
  const target = checkout(req.checkout);
  const seen = new Set();
  const inputs = snapshotEntries(root, target, state, req.inputs, false, seen);
  const skillRel = relative(root, active.skill_path).split(sep).join('/');
  const skillPath = parts(skillRel) ? safePath(target, skillRel) : active.skill_path;
  const skillContent = bytes(skillPath);
  if (!skillContent) refuse('missing_input', { path: skillPath });
  if (skillPath !== active.skill_path && hash(skillContent) !== hash(bytes(active.skill_path))) refuse('stale_content', { path: skillPath });
  if (parts(skillRel) && !seen.has(skillRel.toLowerCase())) {
    const sha256 = hash(skillContent);
    inputs.push({ path: skillRel, required: true, sourceHash: sha256, targetHash: sha256 });
    seen.add(skillRel.toLowerCase());
  }
  const outputs = snapshotEntries(root, target, state, req.outputs, true, seen);
  const attempt = { id: `D-${randomUUID()}`, generation: active.owner.generation, target: req.target, checkout: target,
    agent: active.agent, step: active.step, inputs, outputs, started_at: iso(), returned_at: null, status: 'dispatched' };
  active.delegations.push(attempt);
  active.mode = 'delegated';
  active.status = 'waiting_delegate';
  return { delegation: { id: attempt.id, flow: active.flow, agent: active.agent, skill_path: skillPath,
    checkout: target, inputs, outputs } };
}

function finishDelegate(root, active, req) {
  const attempt = inFlight(active);
  if (!attempt || attempt.id !== req.id || attempt.generation !== req.generation || active.agent !== attempt.agent || active.step !== attempt.step) {
    refuse('invalid_request');
  }
  if (req.stopped !== true) refuse('pending_delegation', { id: attempt.id });
  let status = 'cancelled';
  let waiting = false;
  let artifacts = [];
  if (req.result !== null) {
    const data = req.result;
    if (!object(data) || data.id !== attempt.id || !['concluido', 'parcial', 'bloqueado'].includes(data.status)
      || !Array.isArray(data.arquivos_escritos) || !object(data.checkpoint_proposto) || !Array.isArray(data.lacunas)
      || !Array.isArray(data.avisos) || !Array.isArray(data.perguntas_pendentes)
      || !data.perguntas_pendentes.every(q => object(q) && typeof q.pergunta === 'string' && q.pergunta.trim()
        && Array.isArray(q.opcoes) && typeof q.onde_parou === 'string')
      || (data.status === 'concluido' && data.perguntas_pendentes.length)) refuse('invalid_request');
    const target = checkout(attempt.checkout);
    if (target !== attempt.checkout) refuse('unsafe_path');
    const reported = new Map();
    for (const entry of data.arquivos_escritos) {
      if (!object(entry) || !hex(entry.sha256) || reported.has(entry.path)
        || !attempt.outputs.some(o => o.path === entry.path)) refuse('invalid_request');
      reported.set(entry.path, entry.sha256);
    }
    for (const entry of attempt.inputs) {
      if (hash(bytes(safePath(root, entry.path))) !== entry.sourceHash
        || (root !== target && hash(bytes(safePath(target, entry.path))) !== entry.targetHash)) {
        refuse('stale_content', { path: entry.path });
      }
    }
    for (const entry of attempt.outputs) {
      const actual = hash(bytes(safePath(target, entry.path)));
      const claimed = reported.get(entry.path);
      if (claimed ? claimed !== actual : actual !== entry.targetHash) refuse('stale_content', { path: entry.path });
      if (data.status === 'concluido' && entry.required && !claimed) refuse('missing_output', { path: entry.path });
      if (root !== target && hash(bytes(safePath(root, entry.path))) !== entry.sourceHash) refuse('stale_content', { path: entry.path });
    }
    status = { concluido: 'completed', parcial: 'partial', bloqueado: 'blocked' }[data.status];
    waiting = data.perguntas_pendentes.length > 0;
    artifacts = [...reported].map(([path, sha256]) => ({ path, sha256 }));
  }
  attempt.status = status;
  attempt.returned_at = iso();
  attempt.artifacts = artifacts;
  active.mode = 'inline';
  active.status = waiting ? 'waiting_user' : 'ready';
  return { id: attempt.id, status, artifacts };
}

function importArtifact(root, active, req) {
  const attempt = active.delegations.find(d => d.id === req.id && d.generation === req.generation && d.artifacts?.length);
  const entry = attempt?.outputs.find(output => output.path === req.path);
  const artifact = attempt?.artifacts.find(output => output.path === req.path);
  if (!artifact || !entry || attempt.checkout === root || inFlight(active) || active.agent !== attempt.agent || active.step !== attempt.step) {
    refuse('invalid_request');
  }
  const target = checkout(attempt.checkout);
  if (target !== attempt.checkout) refuse('unsafe_path');
  const source = bytes(safePath(target, req.path));
  const destination = safePath(root, req.path);
  if (hash(source) !== artifact.sha256 || hash(bytes(destination)) !== entry.sourceHash) refuse('stale_content', { path: req.path });
  replace(safePath(root, req.path, { createParents: true }), source);
  return { path: req.path, sha256: artifact.sha256 };
}

function inspect(root, req) {
  const { state, stateHash } = readState(root, true);
  if (req.paths !== undefined && !Array.isArray(req.paths)) refuse('invalid_request');
  const hashes = Object.fromEntries((req.paths ?? []).map(rel => [rel, rel === STATE ? stateHash : hash(bytes(controlPath(root, state, rel)))]));
  return result(state.active, req.identity === undefined ? undefined : requireIdentity(req.identity), { hashes });
}

function mutate(root, req) {
  const identity = requireIdentity(req.identity);
  const unlock = mutex(root, req.op, req.op === 'claim');
  try {
    const { state } = readState(root, req.op === 'claim');
    let active = state.active;
    let fields;
    if (req.op === 'claim') active = claim(state, req, identity);
    else if (req.op === 'transfer') active = transfer(state, req, identity);
    else {
      requireOwner(active, identity, req.generation);
      switch (req.op) {
        case 'write':
          if (inFlight(active)) refuse('pending_delegation');
          return result(active, identity, writeControl(root, state, req));
        case 'checkpoint': {
          if (inFlight(active)) refuse('pending_delegation');
          const next = position(req.position);
          if (next.flow !== active.flow) refuse('invalid_request');
          Object.assign(active, next);
          break;
        }
        case 'release':
          if (inFlight(active)) refuse('pending_delegation');
          active = state.active = null;
          break;
        case 'delegate-start': fields = startDelegate(root, state, active, req); break;
        case 'delegate-finish': fields = finishDelegate(root, active, req); break;
        case 'delegate-import': return result(active, identity, importArtifact(root, active, req));
        default: refuse('invalid_request');
      }
    }
    if (active) active.owner.heartbeat_at = iso();
    const saved = json(state);
    replace(safePath(root, STATE), saved);
    return result(active, identity, { ...fields, stateHash: digest(saved) });
  } finally { unlock(); }
}

export function runSessionRequest(root, req) {
  if (!object(req) || !['inspect', 'claim', 'transfer', 'checkpoint', 'write', 'release', 'delegate-start', 'delegate-finish', 'delegate-import'].includes(req.op)) {
    refuse('invalid_request');
  }
  const physical = checkout(root);
  return req.op === 'inspect' ? inspect(physical, req) : mutate(physical, req);
}

export function readCheckoutState(root) {
  return readState(checkout(root), true);
}

export async function withIdleCheckout(root, expectedHash, callback, { create = false, prune = false } = {}) {
  const physical = checkout(root);
  const unlock = mutex(physical, 'installer', create);
  try {
    const { state, stateHash } = readState(physical, true);
    if (state.active) refuse('foreign_owner', { active: publicActive(state.active) });
    if (expectedHash !== stateHash) refuse('stale_content', { path: STATE });
    return await callback(physical, state);
  } finally {
    unlock();
    if (prune) pruneEmpty(join(physical, '.reversa'));
  }
}

function main() {
  let result;
  try {
    if (process.argv.length !== 3) refuse('invalid_request');
    const request = parseObject(readFileSync(0), 'invalid_request');
    result = runSessionRequest(process.argv[2], request);
  } catch (err) {
    result = err instanceof SessionError ? { ok: false, code: err.code, ...err.details }
      : { ok: false, code: 'io_error', reason: err.code ?? err.name };
    process.exitCode = 1;
  }
  process.stdout.write(`${JSON.stringify(result)}\n`);
}

const entry = process.argv[1];
if (entry && basename(entry) === 'session-state.mjs' && existsSync(entry) && realpathSync(entry) === fileURLToPath(import.meta.url)) main();
