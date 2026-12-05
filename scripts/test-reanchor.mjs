import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = mkdtempSync(join(tmpdir(), 'reversa anchor '));
const file = join(root, '.reversa', 'state.json');
const script = join(root, '.reversa', 'hooks', 'reanchor.mjs');
const nested = join(root, 'src');
const active = { flow: 'forward', agent: 'reversa-coding', step: 'Confirmar validação', step_index: 2, step_total: 3,
  status: 'waiting_user', owner: { harness: 'claude-code', session: 'owner', generation: 'private generation' } };
const request = { cwd: nested, session_id: 'owner', hook_event_name: 'SessionStart' };

function call(input, harness = 'claude-code') {
  const run = spawnSync(process.execPath, [script, harness], { input, encoding: 'utf8', timeout: 2500 });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, '');
  return run.stdout;
}

const event = (over = {}, harness) => call(JSON.stringify({ ...request, ...over }), harness);
const put = state => writeFileSync(file, JSON.stringify(state));

try {
  mkdirSync(join(root, '.reversa', 'hooks'), { recursive: true });
  mkdirSync(nested);
  copyFileSync(new URL('../templates/hooks/reanchor.mjs', import.meta.url), script);
  assert.equal(event(), '');
  put({ active });
  const before = readFileSync(file, 'utf8');
  const own = event();
  const { hookEventName, additionalContext } = JSON.parse(own).hookSpecificOutput;
  assert.equal(hookEventName, 'SessionStart');
  assert.match(additionalContext, /Reversa › forward › reversa-coding › Confirmar validação \(2\/3\) · aguardando sua resposta/);
  assert.doesNotMatch(own, /private generation/);
  assert.equal(event({ session_id: 'other' }), '');
  assert.equal(event({ session_id: '' }), '');
  assert.equal(event({ agent_id: 'child' }), '');
  assert.equal(event({ hook_event_name: 'PreToolUse' }), '');
  assert.equal(event({}, 'codex'), '');
  assert.equal(call('{broken'), '');
  assert.equal(readFileSync(file, 'utf8'), before);

  const feature = '_reversa_forward/010-hooks';
  const actionsPath = join(root, feature, 'actions.md');
  mkdirSync(join(root, feature), { recursive: true });
  writeFileSync(join(root, '.reversa', 'active-requirements.json'), JSON.stringify({ 'feature-dir': feature }));
  const actions = '| T042 | Old action | `[X]` |\n| T045 | Current action | `[ ]` |\n';
  writeFileSync(actionsPath, actions);
  writeFileSync(join(root, feature, 'progress.jsonl'), '{"ts":"2099-01-01T00:00:00Z","action":"T045","status":"done"}\n{"ts":"2000-01-01T00:00:00Z","action":"T042","status":"done"}\n');
  const stale = { ...active, step: 'T042 synthetic acceptance run', status: 'working' };
  put({ active: stale });
  const saved = readFileSync(file, 'utf8');
  assert.match(event(), /Checkpoint atrasado.*T042/);
  const hint = JSON.parse(event()).hookSpecificOutput.additionalContext;
  assert.match(hint, /reversa-coding › T042/);
  assert.match(hint, /Releia o estado, o gate e o SKILL\.md/);
  assert.doesNotMatch(hint, /reversa-coding › T045/);
  function observe(harness, candidate, repeated = false) {
    put({ active: { ...candidate, owner: { ...active.owner, harness } } });
    const stdout = event({ hook_event_name: 'Stop', stop_hook_active: repeated }, harness);
    if (!stdout) return null;
    const value = JSON.parse(stdout);
    assert.ok(!('decision' in value) && !('continue' in value));
    return value.systemMessage;
  }
  for (const harness of ['claude-code', 'codex']) {
    assert.match(observe(harness, stale), /Checkpoint atrasado.*T042/);
    assert.equal(observe(harness, stale, true), null);
    assert.equal(observe(harness, { ...stale, step: 'T045 ongoing work' }), null);
    assert.equal(observe(harness, { ...stale, step: 'Investigate progress' }), null);
    assert.equal(observe(harness, { ...stale, step: `T${'0'.repeat(700)}` }), null);
  }
  const omp = await import(new URL('../templates/hooks/reanchor-omp.mjs', import.meta.url));
  const handlers = new Map();
  const notices = [];
  omp.default({ on: (name, fn) => handlers.set(name, fn), registerTool() {}, zod: { object: () => ({}) } });
  const ctx = { cwd: nested, agent: { kind: 'main' }, sessionManager: { getSessionId: () => 'owner' },
    ui: { notify: text => notices.push(text) } };
  put({ active: { ...stale, owner: { ...active.owner, harness: 'omp' } } });
  const stop = handlers.get('session_stop');
  assert.equal(typeof stop, 'function');
  assert.equal(await stop({ session_id: 'owner', stop_hook_active: false }, ctx), undefined);
  assert.match(notices.pop(), /Checkpoint atrasado.*T042/);
  assert.equal(await stop({ session_id: 'owner', stop_hook_active: true }, ctx), undefined);
  assert.deepEqual(notices, []);
  for (const [readVersion, expected] of [
    [() => { throw new Error('Unavailable host module'); }, 0],
    [() => '18.0.0', 2],
  ]) {
    let reads = 0;
    omp.registerRecovery({ on: (name, fn) => handlers.set(name, fn), registerTool() {}, zod: { object: () => ({}) } },
      () => { reads++; return readVersion(); });
    const legacy = handlers.get('agent_end');
    await legacy({}, ctx);
    await legacy({}, ctx);
    assert.equal(reads, 1);
    assert.equal(notices.splice(0).length, expected);
  }
  put({ active: stale });

  assert.equal(event({ session_id: 'other' }), '');
  assert.equal(readFileSync(file, 'utf8'), saved);
  assert.equal(readFileSync(actionsPath, 'utf8'), actions);
  put({ active: { ...stale, step: 'T045 active work' } });
  assert.doesNotMatch(event(), /Checkpoint atrasado/);
  put({ active: { ...stale, status: 'waiting_user' } });
  assert.doesNotMatch(event(), /Checkpoint atrasado/);
  put({ active: { ...stale, owner: { ...active.owner, harness: 'codex' } } });
  assert.match(event({ hook_event_name: 'UserPromptSubmit' }, 'codex'), /Checkpoint atrasado.*T042/);
  if (process.platform !== 'win32') {
    rmSync(actionsPath);
    writeFileSync(join(root, 'outside-actions.md'), actions);
    symlinkSync(join(root, 'outside-actions.md'), actionsPath);
    put({ active: stale });
    assert.doesNotMatch(event(), /Checkpoint atrasado/);
  }

  put({ active: { ...active, step: '👍'.repeat(620) + '\n\u001b\u2028command', owner: { ...active.owner, harness: 'codex' } } });
  const codex = JSON.parse(event({ hook_event_name: 'UserPromptSubmit' }, 'codex')).hookSpecificOutput;
  assert.equal(codex.hookEventName, 'UserPromptSubmit');
  assert.ok(Array.from(codex.additionalContext).length <= 600);
  assert.doesNotMatch(codex.additionalContext, /[\n\p{Cc}\p{Zl}]/u);
  assert.match(codex.additionalContext, /Releia o estado/);
  put({ active: null });
  assert.equal(event(), '');
  writeFileSync(file, 'invalid json');
  assert.equal(event(), '');
  put({ active, history: 'X'.repeat(256 * 1024) });
  assert.equal(event(), '');
  if (process.platform !== 'win32') {
    rmSync(file);
    const alternate = join(root, 'elsewhere.json');
    writeFileSync(alternate, JSON.stringify({ active }));
    symlinkSync(alternate, file);
    assert.equal(event(), '');
  }
  console.log('✓ recovery hook: owner-only bounded context, silent refusal, no writes');
} finally {
  rmSync(root, { recursive: true, force: true });
}
