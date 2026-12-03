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
