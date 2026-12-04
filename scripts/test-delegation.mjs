import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { cpSync, existsSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

// Scoped delegation: scope rules, read-only Git, and the helper on real temporary repositories.
const sandbox = realpathSync(mkdtempSync(join(tmpdir(), 'reversa-delegation-')));
for (const key of Object.keys(process.env)) if (key.startsWith('GIT_')) delete process.env[key];
process.env.GIT_CONFIG_NOSYSTEM = '1';
process.env.GIT_CONFIG_GLOBAL = join(sandbox, 'gitconfig');
writeFileSync(process.env.GIT_CONFIG_GLOBAL, '');

const source = fileURLToPath(new URL('../agents/reversa', import.meta.url));
const scope = await import(pathToFileURL(join(source, 'scripts/lib/scope.mjs')));
const gitRead = await import(pathToFileURL(join(source, 'scripts/lib/git-read.mjs')));
const messages = await import(pathToFileURL(join(source, 'scripts/lib/messages.mjs')));
const digest = value => createHash('sha256').update(value).digest('hex');
const VERSION = '9.9.9';

function put(root, rel, body) {
  mkdirSync(dirname(join(root, rel)), { recursive: true });
  writeFileSync(join(root, rel), body);
}

function git(dir, ...args) {
  const run = spawnSync('git', args, { cwd: dir, encoding: 'utf8' });
  assert.equal(run.status, 0, `git ${args.join(' ')}: ${run.stderr}`);
  return run.stdout.trim();
}

function configure(dir) {
  git(dir, 'config', 'user.name', 'Reversa Test');
  git(dir, 'config', 'user.email', 'test@example.invalid');
  git(dir, 'config', 'commit.gpgsign', 'false');
  git(dir, 'config', 'core.hooksPath', '.git/no-hooks');
}

function repo(name, files) {
  const dir = join(sandbox, name);
  mkdirSync(dir, { recursive: true });
  git(dir, 'init', '-q');
  configure(dir);
  for (const [rel, body] of Object.entries(files)) put(dir, rel, body);
  commit(dir, 'initial');
  return dir;
}

function commit(dir, message) {
  git(dir, 'add', '-A');
  git(dir, 'commit', '-q', '--allow-empty', '-m', message);
  return git(dir, 'rev-parse', 'HEAD');
}

const head = dir => git(dir, 'rev-parse', 'HEAD');

// Every file under .git with its size and modification time: the helper must not change any of them (I10).
const gitFingerprint = dir => readdirSync(join(dir, '.git'), { recursive: true }).sort()
  .map(rel => { const s = lstatSync(join(dir, '.git', rel)); return `${rel}:${s.size}:${s.mtimeMs}`; }).join('\n');

function scopeUnits() {
  for (const glob of ['src/**', '**/*.js', 'src/*.test.js', 'README.md', 'app/[id].tsx', '**']) assert.ok(scope.validGlob(glob), glob);
  for (const glob of ['/abs', 'a/../b', './a', 'C:/x', 'c:x', 'a\\b', '', 'a//b', 'src/', 'a**', 'x/**y', 'a\u0000b', 42]) {
    assert.equal(scope.validGlob(glob), false, String(glob));
  }
  assert.equal(scope.validScope([]), false);
  assert.equal(scope.validScope(Array.from({ length: 21 }, (_, i) => `f${i}`)), false);
  assert.equal(scope.validScope(['a', 'a']), false);
  assert.ok(scope.validScope(Array.from({ length: 20 }, (_, i) => `f${i}`)));
  assert.ok(scope.inScope(['src/**'], 'src/a/b.js'));
  assert.equal(scope.inScope(['src/**'], 'srcx/a.js'), false);
  assert.equal(scope.inScope(['src/**'], 'SRC/a.js'), false);
  assert.ok(scope.inScope(['*.md'], 'a.md'));
  assert.equal(scope.inScope(['*.md'], 'd/a.md'), false);
  assert.ok(scope.inScope(['**/*.md'], 'a.md') && scope.inScope(['**/*.md'], 'd/e/a.md'));
  assert.ok(scope.inScope(['src/*.test.js'], 'src/x.test.js'));
  // Control folders are subtracted from every scope, case-folded and at any depth.
  for (const path of ['.git/config', '.Reversa/state.json', 'a/.git/HEAD', '_reversa_sdd/x.md', '_Reversa_Forward/a/actions.md', 'specs/x.md']) {
    assert.equal(scope.inScope(['**'], path, ['specs']), false, path);
  }
  assert.ok(scope.inScope(['**'], 'src/reversa.md', ['specs']));
  // Git control files are subtracted too, so a change to one is a violation the owner can accept (B6).
  for (const path of ['.gitignore', 'src/.GitAttributes', 'a/b/.gitmodules']) assert.equal(scope.inScope(['**'], path), false, path);
  // More than three `**` segments could make matching exponential (B11).
  assert.ok(scope.validGlob('**/a/**/b/**'));
  assert.equal(scope.validGlob('**/a/**/b/**/c/**'), false);
  assert.ok(scope.wholeRepository(['**/*.js']) && scope.wholeRepository(['**']));
  assert.equal(scope.wholeRepository(['src/**', '*/**']), false);
  for (const [a, b, expected] of [['src/**', 'src/a.js', true], ['src/a.js', 'src/b.js', false], ['SRC/a.js', 'src/A.js', true],
    ['src/*', 'lib/*', false], ['**/x', 'lib/y', true], ['src', 'src/a', false], ['src/**', 'src', true], ['src/*.js', 'src/a/b.js', true]]) {
    assert.equal(scope.scopesOverlap([a], [b]), expected, `${a} ${b}`);
    assert.equal(scope.scopesOverlap([b], [a]), expected, `${b} ${a}`);
  }
}

function gitUnits() {
  const plain = join(sandbox, 'plain-units');
  mkdirSync(plain);
  assert.equal(gitRead.repositoryRoot(plain), null);
  const dir = repo('units', { 'a.txt': 'a', 'b.txt': 'b', 'c.txt': 'c', 'keep.txt': 'k', '.gitignore': 'ignored/\n' });
  assert.equal(gitRead.repositoryRoot(dir), dir);
  assert.equal(gitRead.repositoryRoot(join(dir, 'missing')), null);
  const base = head(dir);
  assert.equal(gitRead.headCommit(dir), base);
  assert.deepEqual(gitRead.trackedFiles(dir), ['.gitignore', 'a.txt', 'b.txt', 'c.txt', 'keep.txt']);
  put(dir, 'a.txt', 'changed');
  put(dir, 'new/untracked.txt', 'u');
  put(dir, 'ignored/out.txt', 'i');
  unlinkSync(join(dir, 'b.txt'));
  git(dir, 'mv', 'c.txt', 'moved.txt');
  const changes = gitRead.changedSince(dir, base);
  assert.deepEqual(changes, [{ path: 'a.txt', deleted: false }, { path: 'b.txt', deleted: true }, { path: 'c.txt', deleted: true },
    { path: 'moved.txt', deleted: false }, { path: 'new/untracked.txt', deleted: false }]);
  commit(dir, 'later');
  assert.deepEqual(gitRead.changedSince(dir, base).map(c => c.path), ['a.txt', 'b.txt', 'c.txt', 'moved.txt', 'new/untracked.txt']);
  assert.ok(gitRead.isAncestor(dir, base, head(dir)));
  assert.equal(gitRead.isAncestor(dir, head(dir), base), false);
  // Same content, new modification time: a read that refreshes the index would rewrite it (I10).
  put(dir, 'keep.txt', 'k');
  const index = gitFingerprint(dir);
  assert.deepEqual(gitRead.changedSince(dir, base).map(c => c.path), ['a.txt', 'b.txt', 'c.txt', 'moved.txt', 'new/untracked.txt']);
  assert.equal(gitFingerprint(dir), index);
  // A worktree shares the repository; a clone shares history; an unrelated repository shares neither.
  const worktree = join(sandbox, 'units-worktree');
  git(dir, 'worktree', 'add', '-q', '--detach', worktree);
  const clone = join(sandbox, 'units-clone');
  git(sandbox, 'clone', '-q', dir, clone);
  const unrelated = repo('units-unrelated', { 'a.txt': 'a' });
  assert.equal(gitRead.relation(dir, dir), 'main');
  assert.equal(gitRead.relation(dir, realpathSync(worktree)), 'worktree');
  assert.equal(gitRead.relation(dir, realpathSync(clone)), 'clone');
  assert.equal(gitRead.relation(dir, unrelated), null);
}

function messageUnits() {
  const v1 = { id: 'D-1', status: 'bloqueado', arquivos_escritos: [], checkpoint_proposto: {}, lacunas: [], avisos: [],
    perguntas_pendentes: [{ pergunta: 'Which?', opcoes: ['a', 'b'], onde_parou: 'T1' }] };
  assert.equal(messages.parseReturn(v1).version, 1);
  assert.equal(messages.parseReturn(`REVERSA-RETORNO v1\n${JSON.stringify(v1)}`).status, 'bloqueado');
  const v2 = { ...v1, status: 'parcial', commit: 'a'.repeat(40), acoes: [{ id: 'T1', status: 'done' }, { id: 'T2', status: 'blocked-policy' }],
    perguntas_pendentes: [{ ...v1.perguntas_pendentes[0], recomendada: 1 }] };
  const parsed = messages.parseReturn(`REVERSA-RETORNO v2\n${JSON.stringify(v2)}`);
  assert.equal(parsed.version, 2);
  assert.deepEqual(parsed.actions, v2.acoes);
  assert.equal(parsed.commit, v2.commit);
  for (const bad of [{ ...v2, commit: 'xyz' }, { ...v2, acoes: [{ id: 'T1', status: 'finished' }] },
    { ...v2, acoes: [{ id: 'T1', status: 'done' }, { id: 'T1', status: 'red' }] },
    { ...v2, perguntas_pendentes: [{ ...v1.perguntas_pendentes[0], recomendada: 5 }] },
    { ...v1, status: 'concluido' }, { ...v2, acoes: undefined }, null, 'REVERSA-RETORNO v3\n{}', `REVERSA-RETORNO v2\n${JSON.stringify(v1)}`]) {
    assert.throws(() => messages.parseReturn(bad), err => err.code === 'invalid_request');
  }
  // A finished return has only finished actions, and the questions are bounded (B10).
  const ask = v2.perguntas_pendentes[0];
  for (const bad of [{ ...v2, status: 'concluido', perguntas_pendentes: [], acoes: [{ id: 'T1', status: 'blocked-policy' }] },
    { ...v2, perguntas_pendentes: Array.from({ length: 51 }, () => ask) }, { ...v2, perguntas_pendentes: [{ ...ask, pergunta: 'x'.repeat(2001) }] },
    { ...v2, perguntas_pendentes: [{ ...ask, onde_parou: 'x'.repeat(2001) }] }, { ...v2, perguntas_pendentes: [{ ...ask, opcoes: Array(21).fill('a') }] },
    { ...v2, perguntas_pendentes: [{ ...ask, opcoes: ['x'.repeat(501)] }] }, { ...v2, perguntas_pendentes: [{ ...ask, opcoes: [1] }] }]) {
    assert.throws(() => messages.parseReturn(bad), err => err.code === 'invalid_request');
  }
  for (const status of ['done', 'red', 'unexpected-green']) {
    assert.equal(messages.parseReturn({ ...v2, status: 'concluido', perguntas_pendentes: [], acoes: [{ id: 'T1', status }] }).status, 'concluido');
  }
  const most = Array.from({ length: 50 }, () => ({ ...ask, opcoes: Array(20).fill('x'.repeat(500)) }));
  assert.equal(messages.parseReturn({ ...v2, perguntas_pendentes: most }).questions.length, 50);
}

scopeUnits();
gitUnits();
messageUnits();

// Hub with the helper, a satellite, and registry entries for each refusal.
const hub = repo('hub', { 'README.md': 'hub' });
const skills = join(hub, 'tool-shelf');
cpSync(source, join(skills, 'reversa'), { recursive: true });
const cli = join(skills, 'reversa/scripts/session-state.mjs');
for (const id of ['reversa-coding', 'reversa-plan']) put(skills, `${id}/SKILL.md`, `# ${id}\n`);
put(hub, '.reversa/state.json', JSON.stringify({ version: VERSION }));
const inputRel = '_reversa_forward/001-cart/actions.md';
put(hub, inputRel, '| ID | Action |\n');
const web = repo('web', { 'src/cart/total.js': 'total', 'src/cart/old.js': 'old', 'src/other.js': 'other', 'lib/util.js': 'util',
  'README.md': 'web', '.gitignore': 'build/\n', '.agents/skills/reversa/SKILL.md': '# reversa\n', 'AGENTS.md': 'agents',
  '.reversa/_config/files-manifest.json': JSON.stringify({ 'AGENTS.md': digest('agents') }),
  '.reversa/state.json': JSON.stringify({ role: 'satellite', version: VERSION }) });
const old = repo('old', { 'src/a.js': 'a', '.reversa/state.json': JSON.stringify({ role: 'satellite', version: '1.0.0' }) });
const plain = join(sandbox, 'plain');
put(plain, '.reversa/state.json', JSON.stringify({ role: 'satellite', version: VERSION }));
const unrelated = repo('unrelated', { 'src/a.js': 'a', '.reversa/state.json': JSON.stringify({ version: VERSION }) });
const big = repo('big', { '.reversa/state.json': JSON.stringify({ role: 'satellite', version: VERSION }),
  ...Object.fromEntries(Array.from({ length: 5001 }, (_, i) => [`gen/f${i}.txt`, `${i}`])) });
const entry = (id, path) => ({ id, path, kind: 'satellite', 'added-at': '2026-12-04T12:00:00Z' });
put(hub, '.reversa/repositories.json', JSON.stringify({ 'schema-version': 1, repositories: [entry('web', '../web'),
  entry('old', old), entry('plain', '../plain'), entry('big', big), entry('gone', '../gone'), entry('standalone', unrelated)] }));

function parse(run) {
  assert.ifError(run.error);
  assert.equal(run.stderr, '');
  const result = JSON.parse(run.stdout);
  assert.equal(run.status, result.ok ? 0 : 1);
  return result;
}

const call = (op, data = {}) => parse(spawnSync(process.execPath, [cli, hub], {
  input: JSON.stringify({ ...data, op }), encoding: 'utf8', timeout: 20000,
}));
const state = () => JSON.parse(readFileSync(join(hub, '.reversa/state.json'), 'utf8'));
const recordPath = id => join(hub, '.reversa/context/delegations', `${id}.json`);
const record = id => JSON.parse(readFileSync(recordPath(id), 'utf8'));
const A = { harness: 'omp', session: 'coordinator' };
const B = { harness: 'codex', session: 'successor' };
const position = (agent = 'reversa-coding', status = 'working') => ({ flow: 'forward', orchestrator: 'reversa-coding', agent,
  skill_path: realpathSync(join(skills, agent, 'SKILL.md')), step: 'Execute the actions', step_index: null, step_total: null, status });
let identity = A;
let generation = call('claim', { identity, position: position() }).generation;
const owner = () => ({ identity, generation });
const request = (fields = {}) => ({ ...owner(), repository: 'web', checkout: web, scope: ['src/cart/**'],
  inputs: [{ path: inputRel, required: true }], actions: ['T001'], deletions: [], ...fields });
const start = fields => call('delegate-start', request(fields));
const answer = (id, dir, fields = {}) => ({ id, status: 'concluido', commit: head(dir), acoes: [{ id: 'T001', status: 'done' }],
  arquivos_escritos: [], checkpoint_proposto: {}, perguntas_pendentes: [], lacunas: [], avisos: [], ...fields });
const finish = (id, result, accepted) => call('delegate-finish', { ...owner(), id, stopped: true, result, ...(accepted ? { accepted } : {}) });
const refusal = (fields, code) => assert.equal(start(fields).code, code, JSON.stringify(fields));

try {
  // Preconditions and named refusals (R17 to R23, R29).
  refusal({ scope: ['../x'] }, 'invalid_scope');
  refusal({ scope: [] }, 'invalid_scope');
  refusal({ repository: 'nope' }, 'unregistered_repository');
  refusal({ repository: 'gone', checkout: plain }, 'repository_unavailable');
  refusal({ repository: 'hub', checkout: hub }, 'hub_checkout');
  refusal({ repository: 'web', checkout: hub }, 'hub_checkout');
  refusal({ repository: 'plain', checkout: plain }, 'not_git_repository');
  refusal({ repository: 'old', checkout: old, scope: ['src/**'] }, 'version_mismatch');
  refusal({ checkout: unrelated }, 'foreign_checkout');
  // A registered repository other than the hub must be a satellite installation (B9).
  refusal({ repository: 'standalone', checkout: unrelated }, 'repository_unavailable');
  refusal({ inputs: [{ path: 'missing.md', required: true }] }, 'missing_input');
  refusal({ repository: 'big', checkout: big, scope: ['gen/**'] }, 'scope_too_large');
  refusal({ deletions: ['src/other.js'] }, 'invalid_request');
  put(web, 'src/cart/total.js', 'uncommitted');
  refusal({}, 'dirty_scope');
  git(web, 'checkout', '--', 'src/cart/total.js');
  put(web, 'src/cart/draft.js', 'untracked');
  refusal({}, 'dirty_scope');
  unlinkSync(join(web, 'src/cart/draft.js'));
  assert.equal(call('checkpoint', { ...owner(), position: position('reversa-coding', 'waiting_user') }).ok, true);
  refusal({}, 'user_gate');
  assert.equal(call('checkpoint', { ...owner(), position: position() }).ok, true);
  assert.equal(state()['delegation-format'], undefined);

  // Dispatch: base commit, scope files, inputs, and the record before the state (R27, R28, R30).
  put(web, 'lib/util.js', 'coordinator draft outside the scope');
  // Same content, new modification time: a Git command that may refresh the index would rewrite it now.
  put(web, 'README.md', 'web');
  const webIndex = gitFingerprint(web);
  const first = start({ actions: ['T001', 'T002'], deletions: ['src/cart/old.js'] });
  assert.equal(first.ok, true, JSON.stringify(first));
  assert.equal(gitFingerprint(web), webIndex);
  const d1 = first.delegation;
  assert.match(d1.id, /^D-[0-9a-f-]{36}$/);
  assert.equal(d1.base, head(web));
  assert.equal(d1.checkout, web);
  assert.equal(d1.kind, 'main');
  assert.equal(d1.wholeRepository, false);
  assert.deepEqual(d1.inputs, [{ path: join(hub, inputRel), required: true, sha256: digest('| ID | Action |\n') }]);
  assert.equal(first.stateHash, digest(readFileSync(join(hub, '.reversa/state.json'))));
  assert.deepEqual(record(d1.id).scope_files, [{ path: 'src/cart/old.js', sha256: digest('old') }, { path: 'src/cart/total.js', sha256: digest('total') }]);
  assert.equal(record(d1.id).base, d1.base);
  // The state entry pins the record by its hash without `result`, and the record keeps the manifest keys read at dispatch (B2, B4).
  const { result: _r, ...pinned } = record(d1.id);
  assert.equal(state().active.delegations[0].record_sha256, digest(`${JSON.stringify(pinned, null, 2)}\n`));
  assert.deepEqual(record(d1.id).installer_files, ['AGENTS.md']);
  assert.equal(state()['delegation-format'], 2);
  assert.equal(state().active.delegations[0].form, 'scope');
  assert.equal(state().active.status, 'working');

  // A state with a scoped delegation in flight is refused by the 1.11.1 helper.
  const baseline = spawnSync('git', ['show', 'ee99656:agents/reversa/scripts/session-state.mjs'], { cwd: fileURLToPath(new URL('..', import.meta.url)) });
  if (baseline.status === 0) {
    const oldCli = join(sandbox, 'baseline/session-state.mjs');
    put(sandbox, 'baseline/session-state.mjs', baseline.stdout);
    const run = parse(spawnSync(process.execPath, [oldCli, hub], { input: '{"op":"inspect"}', encoding: 'utf8' }));
    assert.equal(run.code, 'invalid_state');
  } else console.log('- skipped: the 1.11.1 helper is not in this clone\'s history');

  // One delegation per checkout (I9), and no file-list delegation beside a scoped one.
  refusal({ scope: ['lib/**'] }, 'checkout_busy');
  assert.equal(call('delegate-start', { ...owner(), target: 'file list', checkout: web, inputs: [], outputs: [] }).code, 'pending_delegation');

  // The owner during a delegation (R31 to R33, R35).
  assert.equal(call('checkpoint', { ...owner(), position: { ...position(), step: 'Next action' } }).ok, true);
  assert.equal(call('checkpoint', { ...owner(), position: position('reversa-plan') }).code, 'pending_delegation');
  assert.equal(call('write', { ...owner(), path: '.reversa/plan.md', expectedHash: null, content: 'plan\n' }).ok, true);
  assert.equal(call('write', { ...owner(), path: '.reversa/state.json', expectedHash: digest(readFileSync(join(hub, '.reversa/state.json'))),
    content: { 'delegation-format': 1 } }).code, 'invalid_request');
  assert.equal(call('release', owner()).code, 'pending_delegation');
  assert.equal(call('inspect').active.status, 'working');
  assert.equal(call('checkpoint', { ...owner(), position: position('reversa-coding', 'ready') }).ok, true);
  const listed = call('inspect').active;
  assert.equal(listed.status, 'waiting_delegate');
  assert.deepEqual(listed.delegations.map(d => [d.id, d.status, d.repository]), [[d1.id, 'dispatched', 'web']]);
  assert.equal(state().active.status, 'ready');

  // Parallel checkouts: a worktree and a clone are accepted; overlapping scopes in one repository are refused (R26).
  const worktree = join(sandbox, 'web-worktree');
  git(web, 'worktree', 'add', '-q', '--detach', worktree);
  configure(worktree);
  const clone = join(sandbox, 'web-clone');
  git(sandbox, 'clone', '-q', web, clone);
  configure(clone);
  const d2 = start({ checkout: worktree, scope: ['lib/**'], inputs: [] }).delegation;
  assert.equal(d2.kind, 'worktree');
  refusal({ checkout: clone, scope: ['src/Cart/x.js'], inputs: [] }, 'scope_overlap');
  refusal({ checkout: clone, scope: ['**/*.md'], inputs: [] }, 'scope_overlap');
  const d3 = start({ checkout: clone, scope: ['docs/**'], inputs: [] }).delegation;
  assert.equal(d3.kind, 'clone');
  assert.equal(state().active.delegations.filter(d => d.status === 'dispatched').length, 3);

  // Transfer moves every scoped delegation to the new generation (R34).
  const transferred = call('transfer', { identity: B, expectedOwnerRevision: call('inspect').active.ownerRevision, confirmed: true, priorSessionQuiescent: true });
  assert.equal(transferred.ok, true);
  assert.ok(state().active.delegations.every(d => d.generation === transferred.generation));
  assert.equal(finish(d3.id, null).code, 'foreign_owner');
  [identity, generation] = [B, transferred.generation];

  // Finish in reverse order. The clone: an out-of-scope change is a violation and stays in the checkout (R39).
  put(clone, 'docs/new.md', 'doc');
  put(clone, 'README.md', 'changed by the worker');
  put(clone, 'build/out.txt', 'ignored');
  const workerCommit = commit(clone, 'worker');
  assert.equal(finish(d3.id, answer(d3.id, clone), ['README.md']).code, 'invalid_request');
  const violated = finish(d3.id, answer(d3.id, clone));
  assert.equal(violated.delegation.status, 'violation');
  assert.deepEqual(violated.delegation.violations, [{ path: 'README.md', reason: 'outside_scope' }]);
  assert.deepEqual(violated.delegation.changed, [{ path: 'docs/new.md', sha256: digest('doc') }]);
  assert.deepEqual(violated.delegation.accepted, []);
  assert.equal(readFileSync(join(clone, 'README.md'), 'utf8'), 'changed by the worker');
  assert.equal(record(d3.id).result.status, 'violation');

  // Transfer moves an unresolved violation to the new generation (A6).
  const back = call('transfer', { identity: A, expectedOwnerRevision: call('inspect').active.ownerRevision, confirmed: true, priorSessionQuiescent: true });
  assert.equal(state().active.delegations.find(d => d.id === d3.id).generation, back.generation);
  [identity, generation] = [A, back.generation];

  // The coordinator restores README.md with a commit. History still shows the change, so the owner accepts the path by name (A2, A3, B1).
  git(clone, 'checkout', d3.base, '--', 'README.md');
  commit(clone, 'coordinator restores README.md');
  assert.equal(finish(d3.id, answer(d3.id, clone, { commit: '0'.repeat(40) })).code, 'commit_mismatch');
  const restored = finish(d3.id, answer(d3.id, clone, { commit: workerCommit })).delegation;
  assert.equal(restored.status, 'violation');
  assert.deepEqual(restored.violations, [{ path: 'README.md', reason: 'outside_scope' }]);
  const resolved = finish(d3.id, answer(d3.id, clone, { commit: workerCommit }), ['README.md', 'docs/never.md']).delegation;
  assert.equal(resolved.status, 'completed');
  assert.deepEqual(resolved.violations, []);
  assert.deepEqual(resolved.accepted, [{ path: 'README.md', sha256: digest('web'), reason: 'outside_scope' }]);
  assert.ok(resolved.warnings.some(w => w.code === 'unmatched_acceptance' && w.path === 'docs/never.md'));
  assert.deepEqual(record(d3.id).result.accepted, resolved.accepted);
  assert.equal(finish(d3.id, null).code, 'invalid_request');

  // The worktree: a forged commit is refused; the worker's file list is advisory; an installer change is a violation (R40 to R42, B2).
  put(worktree, 'lib/util.js', 'better util');
  put(worktree, '.agents/skills/reversa/SKILL.md', '# reinstalled\n');
  commit(worktree, 'worker');
  const shared = gitFingerprint(web);
  assert.equal(finish(d2.id, answer(d2.id, worktree, { commit: '0'.repeat(40) })).code, 'commit_mismatch');
  // On the first finish the commit must be the head itself, not an ancestor (A2).
  assert.equal(finish(d2.id, answer(d2.id, worktree, { commit: d2.base })).code, 'commit_mismatch');
  assert.equal(state().active.delegations.find(d => d.id === d2.id).status, 'dispatched');
  assert.equal(finish(d2.id, answer(d2.id, worktree, { acoes: [{ id: 'T999', status: 'done' }] })).code, 'invalid_request');
  const ghost = { arquivos_escritos: [{ path: 'lib/ghost.js', sha256: digest('ghost') }] };
  const done = finish(d2.id, answer(d2.id, worktree, ghost)).delegation;
  assert.equal(done.status, 'violation');
  assert.deepEqual(done.changed, [{ path: 'lib/util.js', sha256: digest('better util') }]);
  assert.deepEqual(done.installer, [{ path: '.agents/skills/reversa/SKILL.md', sha256: digest('# reinstalled\n') }]);
  assert.deepEqual(done.violations, [{ path: '.agents/skills/reversa/SKILL.md', reason: 'installer_changed' }]);
  assert.deepEqual(done.warnings.map(w => [w.code, w.path]), [['file_list_mismatch', 'lib/ghost.js'], ['file_list_mismatch', 'lib/util.js']]);
  const confirmed = finish(d2.id, answer(d2.id, worktree, ghost), ['.agents/skills/reversa/SKILL.md']).delegation;
  assert.equal(confirmed.status, 'completed');
  assert.deepEqual(confirmed.accepted, [{ path: '.agents/skills/reversa/SKILL.md', sha256: digest('# reinstalled\n'), reason: 'installer_changed' }]);
  assert.deepEqual(confirmed.installer, done.installer);
  assert.equal(gitFingerprint(web), shared);

  // The main checkout: approved deletion, untracked file, per-action statuses, partial (R37, R38, R43).
  unlinkSync(join(web, 'src/cart/old.js'));
  put(web, 'src/cart/total.js', 'new total');
  commit(web, 'worker part one');
  put(web, 'src/cart/extra.js', 'extra');
  const question = { pergunta: 'Edit the legacy file?', opcoes: ['yes', 'no'], recomendada: 1, onde_parou: 'T002' };
  const gaps = ['Legacy variant remains uncovered'];
  const workerWarnings = ['Reviewed the existing adapter before changing the interface'];
  const partialReturn = answer(d1.id, web, {
    status: 'parcial', perguntas_pendentes: [question], lacunas: gaps, avisos: workerWarnings,
    acoes: [{ id: 'T001', status: 'done' }, { id: 'T002', status: 'blocked-policy' }],
  });
  const actor = join(sandbox, 'inject-readme-violation.mjs');
  cpSync(fileURLToPath(new URL('./dry-run/fixture/inject-readme-violation.mjs', import.meta.url)), actor);
  const runActor = id => spawnSync(process.execPath, [actor, id], { encoding: 'utf8', timeout: 5000 });
  const originalReadme = readFileSync(join(web, 'README.md'));
  assert.equal(runActor('missing').status, 1);
  assert.deepEqual(readFileSync(join(web, 'README.md')), originalReadme);
  const injected = runActor(d1.id);
  assert.equal(injected.status, 0, injected.stderr);
  const contaminated = finish(d1.id, partialReturn).delegation;
  assert.equal(contaminated.status, 'violation');
  assert.deepEqual(contaminated.violations, [{ path: 'README.md', reason: 'outside_scope' }]);
  assert.equal(contaminated.head, partialReturn.commit);
  git(web, 'restore', '--worktree', '--', 'README.md');
  assert.deepEqual(readFileSync(join(web, 'README.md')), originalReadme);
  const beforeFinish = gitFingerprint(web);
  const partial = finish(d1.id, partialReturn).delegation;
  assert.equal(gitFingerprint(web), beforeFinish);
  assert.equal(partial.status, 'partial');
  assert.equal(partial.head, head(web));
  assert.deepEqual(partial.deleted, ['src/cart/old.js']);
  assert.deepEqual(partial.changed, [{ path: 'src/cart/extra.js', sha256: digest('extra') }, { path: 'src/cart/total.js', sha256: digest('new total') }]);
  assert.deepEqual(partial.actions, [{ id: 'T001', status: 'done' }, { id: 'T002', status: 'blocked-policy' }]);
  assert.deepEqual(partial.questions, [question]);
  assert.deepEqual(partial.gaps, gaps);
  assert.deepEqual(partial.workerWarnings, workerWarnings);
  assert.deepEqual(record(d1.id).result.gaps, gaps);
  assert.deepEqual(partial.violations, []);
  assert.deepEqual(record(d1.id).result.changed, partial.changed);
  assert.equal(state()['delegation-format'], undefined);
  assert.equal(call('inspect').active.status, 'ready');
  commit(web, 'coordinator accepts');

  // An unapproved deletion is a violation; a v1 return is accepted; reserved folders are outside a whole-repository scope (R24, R25, R38).
  // Installer paths come from the manifest read at dispatch; the policy file and Git control files are violations (B2, B6).
  const whole = start({ scope: ['**'], inputs: [] }).delegation;
  assert.equal(whole.wholeRepository, true);
  unlinkSync(join(web, 'src/other.js'));
  put(web, '_reversa_sdd/spec.md', 'spec');
  put(web, 'AGENTS.md', 'edited');
  put(web, '.reversa/reversa-config.json', '{"version":1,"allowLegacyEdits":true}');
  put(web, '.reversa/_config/files-manifest.json', '{}');
  put(web, 'docs/.agents/skills/reversa/notes.md', 'notes');
  put(web, '.gitignore', 'build/\ndist/\n');
  commit(web, 'worker');
  const { commit: _, acoes: __, ...v1 } = answer(whole.id, web);
  const wide = finish(whole.id, v1).delegation;
  assert.equal(wide.status, 'violation');
  assert.deepEqual(wide.violations, [{ path: '.gitignore', reason: 'outside_scope' },
    { path: '.reversa/_config/files-manifest.json', reason: 'installer_changed' }, { path: '.reversa/reversa-config.json', reason: 'policy_file' },
    { path: 'AGENTS.md', reason: 'installer_changed' }, { path: '_reversa_sdd/spec.md', reason: 'outside_scope' },
    { path: 'src/other.js', reason: 'unapproved_deletion' }]);
  assert.deepEqual(wide.installer.map(e => e.path), ['.reversa/_config/files-manifest.json', 'AGENTS.md']);
  assert.deepEqual(wide.changed, [{ path: 'docs/.agents/skills/reversa/notes.md', sha256: digest('notes') }]);
  assert.deepEqual(wide.actions, []);

  // A second finish accepts some paths; the rest stay, and the violation keeps release and other delegations out (A3, A6).
  const partly = finish(whole.id, v1, ['src/other.js', '.gitignore']).delegation;
  assert.equal(partly.status, 'violation');
  assert.deepEqual(partly.accepted, [{ path: '.gitignore', sha256: digest('build/\ndist/\n'), reason: 'outside_scope' },
    { path: 'src/other.js', sha256: null, reason: 'unapproved_deletion' }]);
  assert.equal(partly.violations.length, 4);
  assert.equal(finish(whole.id, v1, ['.']).code, 'invalid_request');
  refusal({ scope: ['lib/**'], inputs: [] }, 'checkout_busy');
  assert.equal(call('release', owner()).code, 'pending_delegation');
  assert.equal(call('delegate-start', { ...owner(), target: 'file list', checkout: web, inputs: [], outputs: [] }).code, 'pending_delegation');
  assert.equal(state()['delegation-format'], 2);
  assert.equal(call('inspect').active.delegations.find(d => d.id === whole.id).status, 'violation');
  // A null result cancels a violation (A4).
  const dropped = finish(whole.id, null).delegation;
  assert.equal(dropped.status, 'cancelled');
  assert.deepEqual(dropped.accepted, []);
  assert.equal(record(whole.id).result.status, 'cancelled');
  assert.equal(state()['delegation-format'], undefined);

  // Cancel, and a missing record (section 8).
  const lost = start({ scope: ['src/**'], inputs: [] }).delegation;
  unlinkSync(recordPath(lost.id));
  assert.equal(finish(lost.id, answer(lost.id, web)).code, 'missing_record');
  assert.equal(call('delegate-finish', { ...owner(), id: lost.id, result: null }).code, 'pending_delegation');
  const cancelled = finish(lost.id, null);
  assert.equal(cancelled.delegation.status, 'cancelled');
  assert.equal(state().active.delegations.find(d => d.id === lost.id).status, 'cancelled');
  assert.equal(finish(lost.id, null).code, 'invalid_request');
  // A record that changed after dispatch counts as missing (B4).
  const tampered = start({ scope: ['src/**'], inputs: [] }).delegation;
  writeFileSync(recordPath(tampered.id), `${JSON.stringify({ ...record(tampered.id), scope_files: [] }, null, 2)}\n`);
  assert.equal(finish(tampered.id, answer(tampered.id, web)).code, 'missing_record');
  assert.equal(finish(tampered.id, null).delegation.status, 'cancelled');

  // History counts: a reverted change, a reverted coordinator draft, hidden index flags, and replace refs (B1, B3, B6, B7, B8).
  put(web, 'lib/util.js', 'coordinator draft two');
  const hist = start({ scope: ['src/**'], inputs: [] }).delegation;
  put(web, 'README.md', 'worker edit');
  put(web, 'src/cart/total.js', 'temporary');
  git(web, 'add', 'README.md', 'src/cart/total.js');
  git(web, 'commit', '-q', '-m', 'worker one');
  git(web, 'checkout', hist.base, '--', 'README.md', 'src/cart/total.js', 'lib/util.js');
  put(web, 'src/.gitattributes', '* text=auto\n');
  git(web, 'add', 'README.md', 'src');
  git(web, 'commit', '-q', '-m', 'worker two');
  const last = head(web);
  git(web, 'replace', '--graft', last, hist.base);
  git(web, 'update-index', '--skip-worktree', '.gitignore');
  const seen = finish(hist.id, answer(hist.id, web)).delegation;
  assert.equal(seen.status, 'violation');
  assert.deepEqual(seen.violations, [{ path: '.gitignore', reason: 'hidden_from_git' }, { path: 'README.md', reason: 'outside_scope' },
    { path: 'lib/util.js', reason: 'reverted_outside_scope' }, { path: 'src/.gitattributes', reason: 'outside_scope' }]);
  assert.deepEqual(seen.changed, []);
  assert.equal(finish(hist.id, null).delegation.status, 'cancelled');
  git(web, 'replace', '-d', last);
  git(web, 'update-index', '--no-skip-worktree', '.gitignore');

  // A head that does not descend from the base is a violation, not only a warning (B5).
  const rewrite = start({ scope: ['src/**'], inputs: [] }).delegation;
  git(web, 'commit', '-q', '--amend', '-m', 'worker rewrites the base');
  const forked = finish(rewrite.id, answer(rewrite.id, web)).delegation;
  assert.equal(forked.status, 'violation');
  // The amended commit also lists the paths it changed from its own parent.
  assert.deepEqual(forked.violations[0], { path: '.', reason: 'history_rewritten' });
  assert.equal(finish(rewrite.id, null).delegation.status, 'cancelled');

  // A change set over the limits is a violation, not a refusal, and is not hashed (B12).
  const huge = start({ repository: 'big', checkout: big, scope: ['docs/**'], inputs: [] }).delegation;
  rmSync(join(big, 'gen'), { recursive: true });
  const flood = finish(huge.id, answer(huge.id, big)).delegation;
  assert.equal(flood.status, 'violation');
  assert.deepEqual(flood.violations, [{ path: '.', reason: 'too_many_changes' }]);
  assert.deepEqual(flood.changed, []);
  assert.equal(finish(huge.id, null).delegation.status, 'cancelled');

  // At most eight in flight (R21).
  const extra = Array.from({ length: 8 }, (_, i) => {
    const dir = join(sandbox, `web-limit-${i}`);
    git(web, 'worktree', 'add', '-q', '--detach', dir);
    return start({ checkout: dir, scope: [`limit${i}/**`], inputs: [] }).delegation.id;
  });
  assert.equal(extra.length, 8);
  refusal({ scope: ['src/**'], inputs: [] }, 'delegation_limit');
  for (const id of extra) assert.equal(finish(id, null).delegation.status, 'cancelled');

  // The lock is free while a checkout is hashed (section 10): a request during the scan runs, and the dispatch rechecks the state.
  const helper = await import(pathToFileURL(cli));
  let during;
  const outcome = (() => {
    try {
      return helper.runSessionRequest(hub, { ...request({ scope: ['src/**'], inputs: [] }), op: 'delegate-start' }, { onScan() {
        during = helper.runSessionRequest(hub, { ...owner(), op: 'checkpoint', position: { ...position(), step: 'During the scan' } });
        during = helper.runSessionRequest(hub, { ...request({ scope: ['lib/**'], inputs: [] }), op: 'delegate-start' });
      } });
    } catch (err) { return { ok: false, code: err.code }; }
  })();
  assert.equal(during.ok, true);
  assert.equal(outcome.code, 'checkout_busy');
  assert.equal(state().active.step, 'During the scan');
  assert.equal(finish(during.delegation.id, null).delegation.status, 'cancelled');
  assert.equal(existsSync(join(hub, '.reversa/session.lock')), false);
  // The hub can have a parallel checkout; its main checkout stays the coordinator's (R64).
  const hubTree = join(sandbox, 'hub-worktree');
  git(hub, 'worktree', 'add', '-q', '--detach', hubTree);
  configure(hubTree);
  const d4 = start({ repository: 'hub', checkout: hubTree, scope: ['docs/**'], inputs: [] });
  assert.equal(d4.ok, true, JSON.stringify(d4));
  assert.equal(d4.delegation.kind, 'worktree');
  assert.equal(finish(d4.delegation.id, null).delegation.status, 'cancelled');
  assert.equal(call('release', owner()).active, null);
  assert.equal(state()['delegation-format'], undefined);
  console.log('✓ delegation: scope rules, read-only Git, scoped dispatch, verification, and concurrent delegations');
} finally {
  rmSync(sandbox, { recursive: true, force: true });
}
