import { randomUUID } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, realpathSync, rmdirSync, unlinkSync, writeFileSync } from 'node:fs';
import { basename, isAbsolute, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { commitFinish, commitStart, isScoped, live, MAX_IN_FLIGHT, prepareFinish, prepareStart, scopedLive, unresolved,
  validScopedAttempt } from './lib/delegation.mjs';
import { parseReturn } from './lib/messages.mjs';
import { bytes, checkout, digest, hash, hashOrMissing, hex, iso, json, object, parseObject, parts, refuse, replace, safePath,
  SessionError, singleLine, skillId, stat } from './lib/safe-fs.mjs';

export { SessionError };

const STATE = '.reversa/state.json';
const LOCK = '.reversa/session.lock';
const FIXED = new Set([STATE, '.reversa/plan.md', '.reversa/config.toml', '.reversa/active-requirements.json',
  '.reversa/forward-autonomous.json', '.reversa/active-ideation.json', '_reversa_docs/.state.json', '_reversa_docs/.config.json']);
const FLOWS = new Set(['discovery', 'forward', 'new', 'migration', 'docs', 'pricing', 'brainstorm', 'refactor', 'debugger', 'reconstruction', 'n8n']);
const POSITION_STATUS = new Set(['ready', 'working', 'waiting_user', 'waiting_delegate']);
const ATTEMPT_STATUS = new Set(['dispatched', 'partial', 'blocked', 'completed', 'cancelled']);
const sameIdentity = (a, b) => a?.harness === b.harness && a?.session === b.session;
const isIdentity = x => object(x) && singleLine(x.harness, 40) && singleLine(x.session, 128);
// Any delegation in flight or with an unresolved violation, and the file-list delegation in flight.
// Several scoped delegations can be in flight at once.
const inFlight = active => live(active)[0] ?? unresolved(active)[0];
const fileListInFlight = active => active.delegations.find(attempt => !isScoped(attempt) && attempt.status === 'dispatched');

function invalidPositionField(p) {
  if (!object(p)) return 'position';
  if (!FLOWS.has(p.flow)) return 'position.flow';
  if (!skillId(p.orchestrator)) return 'position.orchestrator';
  if (!skillId(p.agent)) return 'position.agent';
  if (typeof p.skill_path !== 'string' || p.skill_path.length > 4096 || !isAbsolute(p.skill_path)) return 'position.skill_path';
  if (!singleLine(p.step, 240)) return 'position.step';
  if (!POSITION_STATUS.has(p.status)) return 'position.status';
  if (p.step_index === null && p.step_total === null) return undefined;
  if (!Number.isSafeInteger(p.step_index) || p.step_index < 1) return 'position.step_index';
  if (!Number.isSafeInteger(p.step_total) || p.step_total < p.step_index) return 'position.step_total';
}

function validAttempt(d) {
  return object(d) && singleLine(d.id, 80) && singleLine(d.generation, 80) && ATTEMPT_STATUS.has(d.status)
    && singleLine(d.target, 160) && typeof d.checkout === 'string' && isAbsolute(d.checkout)
    && skillId(d.agent) && singleLine(d.step, 240) && d.inputs instanceof Array && d.outputs instanceof Array
    && [...d.inputs, ...d.outputs].every(entry => object(entry) && parts(entry.path)
      && typeof entry.required === 'boolean' && hashOrMissing(entry.sourceHash) && hashOrMissing(entry.targetHash));
}

// One file-list delegation, or up to eight unresolved scoped ones marked by `delegation-format: 2` (spec section 7).
function validFlight(active, format) {
  const fileList = live(active).filter(d => !isScoped(d)).length;
  const scoped = unresolved(active).length;
  return scoped ? !fileList && scoped <= MAX_IN_FLIGHT && format === 2 : fileList <= 1;
}

function readState(root, allowMissing) {
  const path = safePath(root, STATE);
  const data = bytes(path);
  if (!data && !allowMissing) refuse('invalid_state', { path: STATE });
  const state = data ? parseObject(data, 'invalid_state', STATE) : {};
  const active = state.active;
  const format = state['delegation-format'];
  if ((format !== undefined && format !== 2) || (state.resume_position !== undefined && invalidPositionField(state.resume_position))
    || (active != null && (invalidPositionField(active) || !isIdentity(active.owner)
    || !singleLine(active.owner.generation, 80) || !['inline', 'delegated'].includes(active.mode) || !Array.isArray(active.delegations)
    || !active.delegations.every(d => (isScoped(d) ? validScopedAttempt(d) : validAttempt(d))) || !validFlight(active, format)))) {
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
  // `waiting_delegate` is derived for scoped delegations: the coordinator is ready and only delegations remain (R35).
  if (position.status === 'ready' && scopedLive(active).length) position.status = 'waiting_delegate';
  return { ...position, owner: publicOwner, ownerRevision: digest(generation),
    delegations: delegations.map(({ generation: _, ...record }) => record) };
}

function result(active, identity, fields) {
  return { ok: true, active: publicActive(active),
    ...(active && identity && sameIdentity(active.owner, identity) ? { generation: active.owner.generation } : {}), ...fields };
}

function requireIdentity(identity) {
  if (!isIdentity(identity)) {
    const field = !object(identity) ? 'identity' : !singleLine(identity.harness, 40) ? 'identity.harness' : 'identity.session';
    refuse('invalid_request', { field });
  }
  return { harness: identity.harness, session: identity.session };
}

function requireOwner(active, identity, generation) {
  if (!active || !sameIdentity(active.owner, identity)) refuse('foreign_owner', { active: publicActive(active) });
  if (active.owner.generation !== generation) refuse('stale_generation', { active: publicActive(active) });
}

function position(p) {
  const field = invalidPositionField(p) ?? (p.status === 'waiting_delegate' ? 'position.status' : undefined);
  if (field) refuse('invalid_request', { field });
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
  delete state.resume_position;
  return state.active = { ...next, mode: 'inline', owner: newOwner(identity), delegations: [] };
}

function transfer(state, req, identity) {
  const active = state.active;
  if (req.confirmed !== true) refuse('invalid_request', { field: 'confirmed' });
  if (req.priorSessionQuiescent !== true) refuse('invalid_request', { field: 'priorSessionQuiescent' });
  if (!hex(req.expectedOwnerRevision)) refuse('invalid_request', { field: 'expectedOwnerRevision' });
  if (!active || digest(active.owner.generation) !== req.expectedOwnerRevision) {
    refuse('stale_generation', { active: publicActive(active) });
  }
  const pending = fileListInFlight(active);
  if (pending && pending.id !== req.stoppedDelegationId) refuse('pending_delegation', { id: pending.id });
  if (req.stoppedDelegationId !== undefined && !pending) refuse('invalid_request', { field: 'stoppedDelegationId' });
  if (pending) {
    pending.status = 'cancelled';
    pending.returned_at = iso();
    active.mode = 'inline';
    active.status = 'ready';
  }
  active.owner = newOwner(identity);
  // Scoped delegations in flight or in violation move to the new owner, who waits for them, finishes them, or cancels them (R34).
  for (const attempt of unresolved(active)) attempt.generation = active.owner.generation;
  return active;
}

function writeControl(root, state, req) {
  if (!hashOrMissing(req.expectedHash)) refuse('invalid_request', { field: 'expectedHash' });
  if (typeof req.path !== 'string' || !req.path) refuse('invalid_request', { field: 'path' });
  if (req.allowEmpty !== undefined && typeof req.allowEmpty !== 'boolean') refuse('invalid_request', { field: 'allowEmpty' });
  const path = controlPath(root, state, req.path, state.active.flow);
  const before = bytes(path);
  if (hash(before) !== req.expectedHash) refuse('stale_content', { path: req.path });
  let after = req.content;
  if (req.path.endsWith('.json')) {
    if (!object(after)) refuse('invalid_request', { field: 'content', path: req.path });
    if (before) parseObject(before, 'invalid_state', req.path);
    if (req.path === STATE) {
      for (const field of ['active', 'delegation-format', 'resume_position']) {
        if (Object.hasOwn(after, field)) refuse('invalid_request', { field: `content.${field}`, path: STATE });
      }
      // `checkpoints` merges key by key, so one agent's entry does not need the others resent.
      const checkpoints = object(state.checkpoints) && object(after.checkpoints)
        ? { checkpoints: { ...state.checkpoints, ...after.checkpoints } } : {};
      after = { ...state, ...after, ...checkpoints };
    } else if (before && !req.allowEmpty && !Object.keys(after).length) {
      refuse('empty_content', { field: 'content', path: req.path });
    }
    after = json(after);
  } else {
    if (typeof after !== 'string') refuse('invalid_request', { field: 'content', path: req.path });
    if (before && !req.allowEmpty && !/[^\p{White_Space}\p{Default_Ignorable_Code_Point}]/u.test(after)) {
      refuse('empty_content', { field: 'content', path: req.path });
    }
  }
  replace(safePath(root, req.path, { createParents: true }), after);
  // stateHash lets the caller chain the next state write without an `inspect`.
  return { path: req.path, sha256: digest(after), stateHash: req.path === STATE ? digest(after) : hash(bytes(safePath(root, STATE))) };
}

function snapshotEntries(root, target, state, entries, output, seen) {
  const field = output ? 'outputs' : 'inputs';
  if (!Array.isArray(entries)) refuse('invalid_request', { field });
  return entries.map((entry, i) => {
    const item = `${field}[${i}]`;
    if (!object(entry)) refuse('invalid_request', { field: item });
    if (!parts(entry.path)) refuse('invalid_request', { field: `${item}.path` });
    if (typeof entry.required !== 'boolean') refuse('invalid_request', { field: `${item}.required` });
    const { path, required } = entry;
    const key = path.toLowerCase();
    if (seen.has(key)) refuse('invalid_request', { field: `${item}.path` });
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
  if (active.status === 'waiting_user') refuse('invalid_request', { field: 'position.status' });
  if (!singleLine(req.target, 160)) refuse('invalid_request', { field: 'target' });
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
  const attempt = fileListInFlight(active);
  if (!attempt || attempt.id !== req.id || attempt.generation !== req.generation || active.agent !== attempt.agent || active.step !== attempt.step) {
    refuse('invalid_request', { field: 'id' });
  }
  if (req.stopped !== true) refuse('pending_delegation', { id: attempt.id });
  let status = 'cancelled';
  let waiting = false;
  let artifacts = [];
  if (req.result !== null) {
    const data = parseReturn(req.result);
    if (data.id !== attempt.id) refuse('invalid_request', { field: 'result.id' });
    const target = checkout(attempt.checkout);
    if (target !== attempt.checkout) refuse('unsafe_path');
    const reported = data.files;
    if ([...reported.keys()].some(path => !attempt.outputs.some(o => o.path === path))) refuse('invalid_request', { field: 'result.arquivos_escritos' });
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
    waiting = data.questions.length > 0;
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
  if (!attempt || attempt.checkout === root || inFlight(active) || active.agent !== attempt.agent || active.step !== attempt.step) {
    refuse('invalid_request', { field: 'id' });
  }
  if (!artifact || !entry) refuse('invalid_request', { field: 'path' });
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
  if (req.paths !== undefined && !Array.isArray(req.paths)) refuse('invalid_request', { field: 'paths' });
  const hashes = Object.fromEntries((req.paths ?? []).map(rel => [rel, rel === STATE ? stateHash : hash(bytes(controlPath(root, state, rel)))]));
  return result(state.active, req.identity === undefined ? undefined : requireIdentity(req.identity), {
    hashes, ...(state.resume_position && { resumePosition: state.resume_position }),
  });
}

function mutate(root, req, prepared) {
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
          if (fileListInFlight(active)) refuse('pending_delegation');
          return result(active, identity, writeControl(root, state, req));
        case 'checkpoint': {
          if (fileListInFlight(active)) refuse('pending_delegation');
          const next = position(req.position);
          if (next.flow !== active.flow) refuse('invalid_request', { field: 'position.flow' });
          // A scoped delegation binds to the phase agent that started it, not to the step (R31).
          const bound = scopedLive(active).find(attempt => attempt.agent !== next.agent);
          if (bound) refuse('pending_delegation', { id: bound.id });
          Object.assign(active, next);
          break;
        }
        case 'release':
          if (inFlight(active)) refuse('pending_delegation');
          if (req.preservePosition !== undefined && typeof req.preservePosition !== 'boolean') {
            refuse('invalid_request', { field: 'preservePosition' });
          }
          if (req.preservePosition) {
            const { owner: _, delegations: _delegations, mode: _mode, ...saved } = active;
            state.resume_position = saved;
          }
          active = state.active = null;
          break;
        case 'delegate-start': fields = prepared ? commitStart(root, state, prepared) : startDelegate(root, state, active, req); break;
        case 'delegate-finish': fields = prepared ? commitFinish(root, state, prepared) : finishDelegate(root, active, req); break;
        case 'delegate-import': return result(active, identity, importArtifact(root, active, req));
        default: refuse('invalid_request', { field: 'op' });
      }
    }
    if (active) active.owner.heartbeat_at = iso();
    if (active && unresolved(active).length) state['delegation-format'] = 2;
    else delete state['delegation-format'];
    const saved = json(state);
    replace(safePath(root, STATE), saved);
    return result(active, identity, { ...fields, stateHash: digest(saved) });
  } finally { unlock(); }
}

// The scoped form reads Git and hashes the checkout before it takes the lock (spec section 10).
// `mutate` then rechecks the state under the lock, so a request that ran meanwhile is never overwritten.
function prepareScoped(root, req) {
  if (!(req.op === 'delegate-start' && req.scope !== undefined) && req.op !== 'delegate-finish') return null;
  const { state } = readState(root, false);
  requireOwner(state.active, requireIdentity(req.identity), req.generation);
  if (req.op === 'delegate-start') return prepareStart(root, state, req);
  return state.active.delegations.some(d => isScoped(d) && d.id === req.id) ? prepareFinish(root, state, req) : null;
}

// `hooks.onScan` runs after the scan and before the lock; tests use it to send a request in that window.
export function runSessionRequest(root, req, hooks = {}) {
  if (!object(req)) refuse('invalid_request', { field: 'request' });
  if (!['inspect', 'claim', 'transfer', 'checkpoint', 'write', 'release', 'delegate-start', 'delegate-finish', 'delegate-import'].includes(req.op)) {
    refuse('invalid_request', { field: 'op' });
  }
  const physical = checkout(root);
  if (req.op === 'inspect') return inspect(physical, req);
  const prepared = prepareScoped(physical, req);
  if (prepared) hooks.onScan?.();
  return mutate(physical, req, prepared);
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
    if (process.argv.length !== 3) refuse('invalid_request', { field: 'checkout' });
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
