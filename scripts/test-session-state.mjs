import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const sandbox = realpathSync(mkdtempSync(join(tmpdir(), 'reversa-sessions-')));
const root = join(sandbox, 'checkout');
const other = join(sandbox, 'worktree');
const skills = join(root, 'tool-shelf', 'reversa');
const skill = join(skills, 'SKILL.md');
const cli = join(skills, 'scripts', 'session-state.mjs');
const source = fileURLToPath(new URL('../agents/reversa', import.meta.url));
const statePath = '.reversa/state.json';
const text = (rel, cwd = root) => readFileSync(join(cwd, rel), 'utf8');
const state = () => JSON.parse(text(statePath));
const put = (rel, body, cwd = root) => {
  const path = join(cwd, rel);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, body);
};
const asJson = (rel, value, cwd) => put(rel, JSON.stringify(value), cwd);
const digest = value => createHash('sha256').update(value).digest('hex');
const A = { harness: 'omp', session: 'one' };
const B = { harness: 'codex', session: 'two' };
const position = { flow: 'discovery', orchestrator: 'reversa', agent: 'reversa', skill_path: skill,
  step: 'Verify the inventory', step_index: 1, step_total: 2, status: 'ready' };

function parse(run) {
  assert.ifError(run.error);
  assert.equal(run.stderr, '');
  const result = JSON.parse(run.stdout);
  assert.equal(run.status, result.ok ? 0 : 1);
  return result;
}

const call = (op, data = {}, cwd = root) => parse(spawnSync(process.execPath, [cli, cwd], {
  input: JSON.stringify({ ...data, op }), encoding: 'utf8', timeout: 3000,
}));

function concurrentClaim(identity) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, [cli, root]);
    const chunks = [];
    const errors = [];
    child.stdout.on('data', data => chunks.push(data));
    child.stderr.on('data', data => errors.push(data));
    child.on('error', reject);
    child.on('close', status => resolve(parse({ status, stdout: Buffer.concat(chunks), stderr: Buffer.concat(errors).toString() })));
    child.stdin.end(JSON.stringify({ op: 'claim', identity, position }));
  });
}

try {
  cpSync(source, skills, { recursive: true });
  mkdirSync(other);
  assert.equal(call('inspect', {}, other).active, null);
  assert.equal(existsSync(join(other, '.reversa')), false);
  const legacyProgress = { current: 'inventory.md', completed: ['code-analysis.md'] };
  asJson(statePath, { redator_progress: legacyProgress, output_folder: 'custom-specs', forward_folder: 'custom-forward' });
  const claims = await Promise.all([concurrentClaim(A), concurrentClaim(B)]);
  assert.equal(claims.filter(x => x.ok).length, 1);
  assert.ok(['busy', 'foreign_owner'].includes(claims.find(x => !x.ok).code));
  let identity = claims[0].ok ? A : B;
  let foreign = claims[0].ok ? B : A;
  let generation = claims.find(x => x.ok).generation;
  const owner = () => ({ identity, generation });
  assert.deepEqual(state().redator_progress, legacyProgress);
  assert.equal(existsSync(join(root, '.reversa/session.lock')), false);
  assert.equal(call('claim', { identity, position }).generation, generation);
  assert.equal(call('inspect', { identity: foreign }).generation, undefined);
  assert.equal(call('inspect', { identity }).generation, generation);
  assert.equal(call('write', { identity: foreign, generation, path: '.reversa/plan.md', expectedHash: null, content: 'not accepted' }).code, 'foreign_owner');
  assert.equal(call('claim', { identity: foreign, position }, other).ok, true);
  assert.deepEqual(state().redator_progress, legacyProgress);
  assert.equal(call('write', { ...owner(), path: '.reversa/plan.md', expectedHash: null, content: 'main\n' }).ok, true);
  const oldHash = call('inspect', { paths: ['.reversa/plan.md'] }).hashes['.reversa/plan.md'];
  put('.reversa/plan.md', 'later\n');
  assert.equal(call('write', { ...owner(), path: '.reversa/plan.md', expectedHash: oldHash, content: 'overwritten' }).code, 'stale_content');
  assert.equal(text('.reversa/plan.md'), 'later\n');
  const actionPath = 'custom-forward/changes/actions.md';
  put(actionPath, '# Actions\n\n- [ ] Keep this action\n');
  const actionWrite = { ...owner(), path: actionPath, expectedHash: digest(text(actionPath)) };
  for (const content of ['', ' \t\n', '\u200b\uFEFF\n']) {
    assert.deepEqual(call('write', { ...actionWrite, content }), { ok: false, code: 'empty_content', field: 'content', path: actionPath });
    assert.match(text(actionPath), /Keep this action/);
  }
  assert.equal(call('write', { ...actionWrite, content: '', allowEmpty: true }).ok, true);
  assert.equal(text(actionPath), '');
  assert.deepEqual(call('checkpoint', { ...owner(), step: position.step }), { ok: false, code: 'invalid_request', field: 'position' });
  assert.deepEqual(call('checkpoint', { ...owner(), position: { ...position, flow: 'forward' } }),
    { ok: false, code: 'invalid_request', field: 'position.flow' });
  assert.equal(call('checkpoint', { ...owner(), position: { ...position, step_total: 0 } }).field, 'position.step_total');
  assert.equal(call('write', { ...owner(), path: 'custom-specs/migration/.state.json', expectedHash: null, content: { topologyApproved: false } }).ok, true);
  const migrationPath = 'custom-specs/migration/.state.json';
  assert.deepEqual(call('write', { ...owner(), path: migrationPath, expectedHash: digest(text(migrationPath)), content: {} }),
    { ok: false, code: 'empty_content', field: 'content', path: migrationPath });
  assert.equal(call('write', { ...owner(), path: '.reversa/reversa-config.json', expectedHash: null, content: {} }).code, 'unsafe_path');
  if (process.platform !== 'win32') {
    put('user-config.toml', '[protected]\n');
    symlinkSync(join(root, 'user-config.toml'), join(root, '.reversa/config.toml'));
    assert.equal(call('write', { ...owner(), path: '.reversa/config.toml', expectedHash: null, content: 'not accepted' }).code, 'unsafe_path');
    assert.equal(text('user-config.toml'), '[protected]\n');
  }
  mkdirSync(join(root, '.reversa/session.lock'));
  put('.reversa/session.lock/holder.json', 'held');
  assert.equal(call('checkpoint', { ...owner(), position }).code, 'busy');
  assert.equal(text('.reversa/session.lock/holder.json'), 'held');
  rmSync(join(root, '.reversa/session.lock'), { recursive: true });
  const approveTransfer = active => ({ identity: foreign, expectedOwnerRevision: active.ownerRevision, confirmed: true, priorSessionQuiescent: true });
  assert.equal(call('transfer', { ...approveTransfer(call('inspect').active), confirmed: false }).code, 'invalid_request');

  const inputs = [{ path: 'custom-specs/inventory.md', required: true }];
  const outputs = [{ path: 'custom-specs/result.md', required: true }];
  const start = () => call('delegate-start', { ...owner(), target: 'test delegate', checkout: other, inputs, outputs });
  put(inputs[0].path, 'source');
  assert.equal(start().code, 'missing_input');
  put(inputs[0].path, 'source', other);
  assert.equal(start().code, 'missing_input');
  put('tool-shelf/reversa/SKILL.md', text('tool-shelf/reversa/SKILL.md'), other);
  assert.equal(call('delegate-start', { ...owner(), target: 'test delegate', checkout: other, inputs,
    outputs: [{ path: '.reversa/plan.md', required: true }] }).code, 'unsafe_path');
  const { delegation } = start();
  assert.ok(delegation.id);
  assert.equal(delegation.skill_path, join(other, 'tool-shelf/reversa/SKILL.md'));
  assert.equal(call('transfer', approveTransfer(call('inspect').active)).code, 'pending_delegation');
  assert.equal(call('release', owner()).code, 'pending_delegation');
  assert.equal(start().code, 'pending_delegation');
  const finish = (id, files, status = 'concluido', perguntas_pendentes = []) => call('delegate-finish', { ...owner(), id, stopped: true,
    result: { id, status, arquivos_escritos: files, checkpoint_proposto: {}, perguntas_pendentes, lacunas: [], avisos: [] },
  });
  assert.equal(finish(delegation.id, []).code, 'missing_output');
  assert.equal(finish('unknown', []).code, 'invalid_request');
  assert.equal(finish(delegation.id, [{ path: 'out-of-scope.md', sha256: digest('fake') }]).code, 'invalid_request');
  const question = { pergunta: 'Approve the plan?', opcoes: ['yes', 'no'], onde_parou: 'plan' };
  const stopped = finish(delegation.id, [], 'bloqueado', [question]);
  assert.equal(stopped.active.status, 'waiting_user');
  assert.equal(existsSync(join(other, outputs[0].path)), false);
  assert.equal(start().code, 'invalid_request');
  assert.equal(call('checkpoint', { ...owner(), position }).ok, true);
  const next = start().delegation.id;
  assert.notEqual(next, delegation.id);
  assert.equal(finish(delegation.id, []).code, 'invalid_request');
  put(outputs[0].path, 'verified report', other);
  const artifact = { path: outputs[0].path, sha256: digest('verified report') };
  assert.equal(finish(next, [{ ...artifact, sha256: digest('wrong') }]).code, 'stale_content');
  assert.equal(finish(next, [artifact]).active.step, position.step);
  assert.equal(existsSync(join(root, artifact.path)), false);
  assert.equal(call('delegate-import', { ...owner(), id: next, path: artifact.path }).ok, true);
  assert.equal(text(artifact.path), 'verified report');
  assert.equal(call('delegate-import', { ...owner(), id: next, path: artifact.path }).code, 'stale_content');
  const stale = owner();
  const unaltered = state();
  unaltered.active.owner.heartbeat_at = '2000-01-01T00:00:00Z';
  asJson(statePath, unaltered);
  const active = call('inspect').active;
  assert.equal(call('transfer', { ...approveTransfer(active), priorSessionQuiescent: false }).code, 'invalid_request');
  const newOwner = call('transfer', approveTransfer(active));
  assert.equal(newOwner.ok, true);
  assert.notEqual(newOwner.generation, generation);
  assert.equal(call('transfer', approveTransfer(active)).code, 'stale_generation');
  for (const [op, args] of [['checkpoint', { position }], ['write', { path: '.reversa/plan.md' }], ['release', {}], ['delegate-finish', { id: next }]]) {
    assert.equal(call(op, { ...stale, ...args }).code, 'foreign_owner');
  }
  [identity, foreign] = [foreign, identity];
  generation = newOwner.generation;
  assert.equal(call('checkpoint', { identity, generation: stale.generation, position }).code, 'stale_generation');
  const stateHash = call('inspect', { paths: [statePath] }).hashes[statePath];
  const first = call('write', { ...owner(), path: statePath, expectedHash: stateHash, content: { phase: 'geracao', checkpoints: { scout: 'done' } } });
  assert.equal(first.ok, true);
  // Each mutation returns the new state hash, so the next state write needs no inspect.
  assert.equal(first.stateHash, digest(text(statePath)));
  const mark = call('checkpoint', { ...owner(), position: { ...position, step: 'Write the specs' } });
  assert.equal(mark.stateHash, digest(text(statePath)));
  const second = call('write', { ...owner(), path: statePath, expectedHash: mark.stateHash, content: { checkpoints: { writer: 'done' } } });
  assert.equal(second.ok, true);
  // `checkpoints` merges key by key.
  assert.deepEqual(state().checkpoints, { ...state().checkpoints, scout: 'done', writer: 'done' });
  assert.equal(call('write', { ...owner(), path: '.reversa/plan.md', expectedHash: digest(text('.reversa/plan.md')), content: 'plan\n' }).stateHash, digest(text(statePath)));
  assert.equal(call('release', { ...owner(), preservePosition: true }).active, null);
  const savedPosition = call('inspect', { identity }).resumePosition;
  assert.deepEqual(savedPosition, { ...position, step: 'Write the specs' });
  assert.deepEqual(state().resume_position, savedPosition);
  assert.equal(call('inspect', { identity }).generation, undefined);
  const reclaimed = call('claim', { identity, position: savedPosition });
  assert.notEqual(reclaimed.generation, generation);
  assert.equal(reclaimed.active.step, savedPosition.step);
  assert.equal(call('inspect').resumePosition, undefined);
  assert.ok(!Object.hasOwn(state(), 'resume_position'));
  assert.equal(call('release', { identity, generation: reclaimed.generation }).active, null);
  assert.deepEqual(state().redator_progress, legacyProgress);
  assert.equal(state().phase, 'geracao');
  assert.equal(existsSync(join(root, '.reversa/session.lock')), false);
  // A satellite checkout never owns a flow.
  const satellite = join(sandbox, 'satellite');
  asJson(statePath, { role: 'satellite' }, satellite);
  const refused = call('claim', { identity: A, position }, satellite);
  assert.equal(refused.ok, false);
  assert.equal(refused.code, 'satellite_checkout');
  assert.equal(call('inspect', {}, satellite).active, null);
  console.log('✓ session-state: one owner, guarded writes, delegated gates, and transfer');
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}
