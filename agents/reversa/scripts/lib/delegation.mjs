// Scoped delegation: dispatch, Git verification at finish, and cancel (spec 6.4).
// `prepare*` reads and hashes the checkout without the lock; `commit*` rechecks the state under the lock and writes it.
// A finish that ends in `violation` leaves the delegation open: a later finish verifies again and can accept named paths.
// The dispatch record is written before `state.json` changes (R28), and the helper never writes in the checkout (I10).
import { randomUUID } from 'node:crypto';
import { isAbsolute } from 'node:path';
import { changedSince, headCommit, hiddenFiles, isAncestor, touchedBetween, trackedFiles } from './git-read.mjs';
import { parseReturn } from './messages.mjs';
import { resolveCheckout, validRepositoryId } from './repositories.mjs';
import { inScope, scopesOverlap, validScope, wholeRepository } from './scope.mjs';
import { bytes, checkout, digest, entryOf, hash, hex, iso, json, object, parseObject, parts, refuse, replace, safePath, singleLine,
  skillId } from './safe-fs.mjs';

export const MAX_IN_FLIGHT = 8;
export const MAX_FILES = 5000;
export const MAX_BYTES = 200 * 1024 * 1024;
const RECORDS = '.reversa/context/delegations';
const LOCK = '.reversa/session.lock';
const STATUS = new Set(['dispatched', 'completed', 'partial', 'blocked', 'violation', 'cancelled']);
const COMMIT = /^[0-9a-f]{40}(?:[0-9a-f]{24})?$/;
const FINAL = { concluido: 'completed', parcial: 'partial', bloqueado: 'blocked' };
const byPath = (a, b) => (a.path < b.path ? -1 : a.path > b.path ? 1 : 0);
const POLICY = /(^|\/)\.reversa\/reversa-config\.json$/i;
const SKILLS = /^\.[^/]+\/skills\/reversa(-[a-z0-9]+)*\//i;

export const isScoped = d => d.form === 'scope';
export const live = active => active.delegations.filter(d => d.status === 'dispatched');
export const scopedLive = active => live(active).filter(isScoped);
// Scoped delegations that still hold their checkout: in flight, or ended in a violation that the owner has not resolved.
export const unresolved = active => active.delegations.filter(d => isScoped(d) && (d.status === 'dispatched' || d.status === 'violation'));
const actionList = x => Array.isArray(x) && x.length > 0 && x.length <= 200 && x.every(a => singleLine(a, 80)) && new Set(x).size === x.length;
const pathList = x => Array.isArray(x) && x.length <= 200 && x.every(p => parts(p)) && new Set(x).size === x.length;
// The hash that pins a dispatch record: its JSON without the `result` that each finish replaces.
const pin = ({ result: _, ...record }) => digest(json(record));

export function validScopedAttempt(d) {
  return object(d) && singleLine(d.id, 80) && singleLine(d.generation, 80) && STATUS.has(d.status) && skillId(d.agent)
    && validRepositoryId(d.repository) && typeof d.checkout === 'string' && isAbsolute(d.checkout) && validScope(d.scope)
    && actionList(d.actions) && Array.isArray(d.deletions) && d.deletions.every(p => parts(p)) && COMMIT.test(d.base) && hex(d.record_sha256)
    && typeof d.started_at === 'string' && (d.returned_at === null || typeof d.returned_at === 'string');
}

// State-only preconditions, checked before the scan and again under the lock (R20 to R22, R26).
function admit(active, req, target) {
  if (active.status === 'waiting_user') refuse('user_gate');
  const flying = live(active);
  if (flying.some(d => !isScoped(d))) refuse('pending_delegation', { id: flying[0].id });
  const open = unresolved(active);
  if (open.length >= MAX_IN_FLIGHT) refuse('delegation_limit', { limit: MAX_IN_FLIGHT });
  if (!target) return;
  const busy = open.find(d => d.checkout === target.checkout);
  if (busy) refuse('checkout_busy', { id: busy.id });
  const overlap = open.find(d => d.repository === target.repository && scopesOverlap(d.scope, req.scope));
  if (overlap) refuse('scope_overlap', { id: overlap.id });
}

// Hashes files of a checkout within the limits of R29, or returns null beyond them without reading any file.
// Links are recorded by their target text and never followed.
function hashWithin(dir, paths) {
  if (paths.length > MAX_FILES) return null;
  const entries = paths.map(path => ({ path, entry: entryOf(dir, path) }));
  if (entries.reduce((sum, { entry }) => sum + (entry.size ?? 0), 0) > MAX_BYTES) return null;
  return entries.map(({ path, entry }) => ({ path, kind: entry.kind,
    sha256: entry.kind === 'file' ? hash(entry.read()) : entry.sha256 ?? null }));
}

const hashAll = (dir, paths) => hashWithin(dir, paths) ?? refuse('scope_too_large', { files: paths.length });

function hubInputs(root, entries) {
  if (!Array.isArray(entries) || entries.length > 200) refuse('invalid_request', { field: 'inputs' });
  const seen = new Set();
  return entries.map((entry, i) => {
    if (!object(entry)) refuse('invalid_request', { field: `inputs[${i}]` });
    if (!parts(entry.path)) refuse('invalid_request', { field: `inputs[${i}].path` });
    if (typeof entry.required !== 'boolean') refuse('invalid_request', { field: `inputs[${i}].required` });
    const key = entry.path.toLowerCase();
    if (seen.has(key)) refuse('invalid_request', { field: `inputs[${i}].path` });
    if (key === '.git' || key.startsWith('.git/') || key === LOCK || key.startsWith(`${LOCK}/`)) refuse('unsafe_path', { path: entry.path });
    seen.add(key);
    const sha256 = hash(bytes(safePath(root, entry.path)));
    if (entry.required && !sha256) refuse('missing_input', { path: entry.path });
    return { path: entry.path, required: entry.required, sha256 };
  });
}

const recordPath = (root, id, create = false) => safePath(root, `${RECORDS}/${id}.json`, { createParents: create });

function readRecord(root, attempt) {
  const data = bytes(recordPath(root, attempt.id));
  if (!data) return null;
  const record = parseObject(data, 'missing_record', `${RECORDS}/${attempt.id}.json`);
  if (pin(record) !== attempt.record_sha256 || record.id !== attempt.id || record.base !== attempt.base || !Array.isArray(record.preexisting)
    || !Array.isArray(record.inputs) || !Array.isArray(record.installer_files)) {
    refuse('missing_record', { id: attempt.id });
  }
  return record;
}

export function prepareStart(root, state, req) {
  const active = state.active;
  if (!validScope(req.scope)) refuse('invalid_scope');
  const deletions = req.deletions ?? [];
  if (!actionList(req.actions)) refuse('invalid_request', { field: 'actions' });
  if (!pathList(deletions)) refuse('invalid_request', { field: 'deletions' });
  admit(active, req, null);
  const target = resolveCheckout(root, state, req.repository, req.checkout);
  admit(active, req, target);
  const base = headCommit(target.checkout);
  const changes = changedSince(target.checkout, base);
  if (!changes) refuse('not_git_repository', { checkout: target.checkout });
  const dirty = changes.filter(c => inScope(req.scope, c.path, target.outputs)).map(c => c.path);
  if (dirty.length) refuse('dirty_scope', { paths: dirty.slice(0, 20) });
  const files = hashAll(target.checkout, trackedFiles(target.checkout).filter(p => inScope(req.scope, p, target.outputs)));
  if (deletions.some(p => !files.some(f => f.path === p))) refuse('invalid_request', { field: 'deletions', deletions });
  // Changes outside the scope that exist before dispatch belong to the coordinator; finish ignores them while they stay the same.
  const preexisting = hashAll(target.checkout, changes.map(c => c.path)).map(({ path, sha256 }) => ({ path, sha256 }));
  const inputs = hubInputs(root, req.inputs);
  return { req: { ...req, deletions }, target, base, files, preexisting, inputs };
}

export function commitStart(root, state, plan) {
  const active = state.active;
  const { req, target, base } = plan;
  admit(active, req, target);
  const id = `D-${randomUUID()}`;
  const started_at = iso();
  const fields = { repository: target.repository, checkout: target.checkout, scope: req.scope, actions: req.actions, deletions: req.deletions, base };
  const record = { 'schema-version': 1, id, flow: active.flow, agent: active.agent, kind: target.kind, ...fields, reserved_folders: target.outputs,
    scope_files: plan.files.map(({ path, kind, sha256 }) => ({ path, sha256, ...(kind === 'file' ? {} : { kind }) })),
    preexisting: plan.preexisting, inputs: plan.inputs, installer_files: target.manifest, started_at, result: null };
  replace(recordPath(root, id, true), json(record));
  active.delegations.push({ id, form: 'scope', generation: active.owner.generation, agent: active.agent, ...fields,
    record_sha256: pin(record), started_at, returned_at: null, status: 'dispatched' });
  return { delegation: { id, flow: active.flow, agent: active.agent, kind: target.kind, ...fields, wholeRepository: wholeRepository(req.scope),
    inputs: plan.inputs.map(({ path, required, sha256 }) => ({ path: safePath(root, path), required, sha256 })), scopeFiles: plan.files.length } };
}

// A dispatched delegation of the current generation, or one whose finish found a violation, for any generation (A1).
function findOpen(active, id) {
  const attempt = active?.delegations.find(d => isScoped(d) && d.id === id);
  if (!attempt || !(attempt.status === 'violation' || (attempt.status === 'dispatched' && attempt.generation === active.owner.generation))) {
    refuse('invalid_request', { field: 'id' });
  }
  return attempt;
}

// Paths that an installer run writes: `.reversa/`, Reversa skill folders of a top-level dot folder, and the manifest keys read at dispatch (R40).
const installed = (path, manifest) => /^\.reversa\//i.test(path) || SKILLS.test(path) || manifest.has(path);

// Compares the checkout with the base commit: the final tree, every commit of `base..head`, and the index flags that hide changes.
// A later finish (`reopened`) accepts a commit below the head, because the coordinator may have added restore commits (A2).
function verify(root, attempt, record, answer, reopened, accepted) {
  const dir = checkout(attempt.checkout);
  if (dir !== attempt.checkout) refuse('unsafe_path', { checkout: attempt.checkout });
  const head = headCommit(dir);
  if (!head) refuse('not_git_repository', { checkout: dir });
  if (answer.commit && (reopened ? !isAncestor(dir, answer.commit, head) : answer.commit !== head)) refuse('commit_mismatch', { head });
  const changes = changedSince(dir, attempt.base);
  const touched = touchedBetween(dir, attempt.base, head);
  const hidden = hiddenFiles(dir);
  if (!changes || !touched || !hidden) refuse('not_git_repository', { checkout: dir });
  const result = { changed: [], deleted: [], violations: [], accepted: [], installer: [], warnings: [] };
  const flag = (path, reason) => result.violations.push({ path, reason });
  if (!isAncestor(dir, attempt.base, head)) flag('.', 'history_rewritten');
  // `final` maps each path that differs from the base to whether it is deleted; a path missing from it equals the base.
  const final = new Map(changes.map(c => [c.path, c.deleted]));
  const history = new Set(touched);
  const before = new Map(record.preexisting.map(e => [e.path, e.sha256]));
  const all = [...new Set([...final.keys(), ...touched, ...before.keys(), ...hidden])].sort();
  const hashed = hashWithin(dir, all);
  const now = new Map((hashed ?? []).map(e => [e.path, e]));
  const manifest = new Set(record.installer_files);
  const outputs = Array.isArray(record.reserved_folders) ? record.reserved_folders : [];
  if (!hashed) flag('.', 'too_many_changes');
  else for (const path of hidden) flag(path, 'hidden_from_git');
  for (const path of hashed ? all : []) {
    const entry = now.get(path);
    const deleted = final.get(path);
    const sha256 = deleted ? null : entry.sha256;
    if (deleted === undefined && before.has(path)) flag(path, 'reverted_outside_scope');
    else if (deleted === undefined ? !history.has(path) : before.has(path) && before.get(path) === sha256) continue;
    else if (POLICY.test(path)) flag(path, 'policy_file');
    else if (installed(path, manifest)) {
      result.installer.push({ path, sha256 });
      flag(path, 'installer_changed');
    } else if (!inScope(attempt.scope, path, outputs)) flag(path, 'outside_scope');
    else if (deleted === undefined) continue;
    else if (deleted) {
      if (attempt.deletions.includes(path)) result.deleted.push(path);
      else flag(path, 'unapproved_deletion');
    } else if (entry.kind !== 'file') flag(path, 'not_a_file');
    else result.changed.push({ path, sha256 });
  }
  result.violations.sort(byPath);
  // Only a later finish accepts: the owner names each path after seeing the first list (A3).
  for (const v of result.violations.filter(x => accepted.has(x.path))) {
    result.accepted.push({ path: v.path, sha256: final.get(v.path) ? null : now.get(v.path)?.sha256 ?? null, reason: v.reason });
  }
  result.violations = result.violations.filter(v => !accepted.has(v.path));
  // The worker's list is advisory (R41); Git decides what changed.
  const changed = new Map(result.changed.map(e => [e.path, e.sha256]));
  for (const path of new Set([...answer.files.keys(), ...changed.keys()])) {
    if (answer.files.get(path) !== changed.get(path)) result.warnings.push({ code: 'file_list_mismatch', path });
  }
  for (const path of accepted) {
    if (!result.accepted.some(a => a.path === path)) result.warnings.push({ code: 'unmatched_acceptance', path });
  }
  result.warnings.sort(byPath);
  for (const input of record.inputs) {
    if (object(input) && parts(input.path) && hash(bytes(safePath(root, input.path))) !== input.sha256) {
      result.warnings.push({ code: 'input_changed', path: input.path });
    }
  }
  return { head, ...result };
}

export function prepareFinish(root, state, req) {
  const attempt = findOpen(state.active, req.id);
  if (req.stopped !== true) refuse('pending_delegation', { id: attempt.id });
  const reopened = attempt.status === 'violation';
  if (req.accepted !== undefined && (!reopened || !pathList(req.accepted))) refuse('invalid_request', { field: 'accepted' });
  const common = { id: attempt.id, repository: attempt.repository, checkout: attempt.checkout, base: attempt.base };
  const plan = { id: attempt.id, from: attempt.status };
  if (req.result === null) {
    return { ...plan, cancel: true, result: { ...common, status: 'cancelled', head: null, changed: [], deleted: [], accepted: [] } };
  }
  const record = readRecord(root, attempt);
  if (!record) refuse('missing_record', { id: attempt.id });
  const answer = parseReturn(req.result);
  if (answer.id !== attempt.id) refuse('invalid_request', { field: 'result.id' });
  if (answer.actions.some(a => !attempt.actions.includes(a.id))
    || (answer.version === 2 && answer.status === 'concluido' && attempt.actions.some(id => !answer.actions.some(a => a.id === id)))) {
    refuse('invalid_request', { field: 'result.acoes' });
  }
  const checked = verify(root, attempt, record, answer, reopened, new Set(req.accepted ?? []));
  const status = checked.violations.length ? 'violation' : FINAL[answer.status];
  return { ...plan, result: { ...common, status, ...checked, actions: answer.actions, questions: answer.questions,
    gaps: answer.gaps, workerWarnings: answer.workerWarnings } };
}

export function commitFinish(root, state, plan) {
  const attempt = findOpen(state.active, plan.id);
  // A finish that ran meanwhile changed the status; this plan verified the older one.
  if (attempt.status !== plan.from) refuse('invalid_request', { field: 'id' });
  let record = null;
  try { record = readRecord(root, attempt); }
  catch (err) { if (!plan.cancel) throw err; }
  if (!record && !plan.cancel) refuse('missing_record', { id: attempt.id });
  if (record) replace(recordPath(root, attempt.id), json({ ...record, result: plan.result }));
  attempt.status = plan.result.status;
  attempt.returned_at = iso();
  return { delegation: plan.result };
}
