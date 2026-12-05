import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { syncBuiltinESMExports } from 'node:module';
import fs from 'node:fs';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = mkdtempSync(join(fs.realpathSync(tmpdir()), 'reversa anchor '));
const home = join(root, 'home');
const config = join(root, 'config');
const selector = join(config, 'agents', 'work-state.json');
const env = { ...process.env, HOME: home, XDG_CONFIG_HOME: config };
const selectedCase = process.argv[2];
const cases = ['selector-claude', 'selector-codex', 'selector-omp', 'selector-omp-race', 'typed-evidence', '--corpus'];
const file = join(root, '.reversa', 'state.json');
const script = join(root, '.reversa', 'hooks', 'reanchor.mjs');
const nested = join(root, 'src');
const active = { flow: 'forward', agent: 'reversa-coding', step: 'Confirmar validação', step_index: 2, step_total: 3,
  status: 'waiting_user', owner: { harness: 'claude-code', session: 'owner', generation: 'private generation' } };
const request = { cwd: nested, session_id: 'owner', hook_event_name: 'SessionStart' };

function call(input, harness = 'claude-code', options = {}) {
  const run = spawnSync(process.execPath, [...(options.prefix ?? []), script, harness], {
    input, env: options.env ?? env, encoding: 'utf8', timeout: 2500,
  });
  assert.ifError(run.error);
  assert.equal(run.status, 0, run.stderr);
  assert.equal(run.stderr, '');
  return run.stdout;
}

const event = (over = {}, harness, options) => call(JSON.stringify({ ...request, ...over }), harness, options);
const put = state => writeFileSync(file, JSON.stringify({ version: '1.15.0', schema_version: 1, ...state,
  ...(state.active ? { active: { delegations: [], ...state.active } } : {}) }));

function select(mode, over = {}) {
  mkdirSync(join(config, 'agents'), { recursive: true, mode: 0o700 });
  writeFileSync(selector, JSON.stringify({
    schema_version: 1, revision: 1, family: 'work-state-recovery', stop_mode: 'observe',
    owners: { claude: mode, codex: mode, omp: mode }, ...over,
  }), { mode: 0o600 });
}

const feature = 'features/checkout';
const actions = join(root, feature, 'actions.md');
const table = '| T042 | done | `[X]` |\n| T045 | open | [ ] |\n';
function checkpoint(harness, overrides = {}) {
  mkdirSync(join(root, feature), { recursive: true });
  writeFileSync(actions, table);
  writeFileSync(join(root, '.reversa', 'active-requirements.json'), JSON.stringify({ 'feature-dir': feature }));
  put({ active: { ...active, step: `T042 [${feature}]`, status: 'working', owner: { ...active.owner, harness } }, ...overrides });
}

const evidenceTrap = `import fs from 'node:fs';
import { syncBuiltinESMExports } from 'node:module';
for (const method of ['lstatSync', 'statSync', 'openSync', 'readFileSync']) {
  const original = fs[method];
  fs[method] = (path, ...args) => {
    if (/(?:^|[\\\\/])(?:state\\.json|active-requirements\\.json|actions\\.md)$/.test(String(path))) {
      process.stderr.write('unexpected checkout evidence access\\n');
    }
    return original(path, ...args);
  };
}
syncBuiltinESMExports();`;
const trap = ['--import', `data:text/javascript,${encodeURIComponent(evidenceTrap)}`];

function commandModes(harness) {
  checkpoint(harness);
  const stop = { hook_event_name: 'Stop' };
  assert.match(event(stop, harness), /Checkpoint atrasado.*T042/, 'absent selector retains standalone recovery');
  for (const mode of ['global', 'off', 'invalid']) {
    select(mode === 'invalid' ? 'standalone' : mode, mode === 'invalid' ? { revision: 0 } : {});
    for (const hook_event_name of ['SessionStart', 'UserPromptSubmit', 'Stop']) {
      assert.equal(event({ hook_event_name, source: 'compact' }, harness, { prefix: trap }), '',
        `${harness} ${mode}: ${hook_event_name} must skip checkout evidence`);
    }
  }
  select('global', { owners: { claude: 'standalone', codex: 'off', omp: 'global' } });
  const output = event(stop, harness);
  if (harness === 'claude-code') assert.match(output, /Checkpoint atrasado.*T042/);
  else assert.equal(output, '');
}

async function ompModes(race) {
  checkpoint('omp');
  const omp = await import(new URL('../templates/hooks/reanchor-omp.mjs', import.meta.url));
  const handlers = new Map();
  const messages = [];
  const notices = [];
  const tools = new Map();
  let finishVersion;
  const readVersion = () => new Promise(resolve => { finishVersion = resolve; });
  omp.registerRecovery({
    on: (name, fn) => handlers.set(name, fn),
    registerTool: tool => tools.set(tool.name, tool),
    sendMessage: (...args) => messages.push(args),
    zod: { object: () => ({}) },
  }, race ? readVersion : () => '18.0.0');
  const ctx = { cwd: nested, agent: { kind: 'main' }, sessionManager: { getSessionId: () => 'owner' },
    ui: { notify: text => notices.push(text) } };
  const post = handlers.get('session_stop');
  post({ session_id: 'owner' }, ctx);
  assert.match(notices.pop(), /Checkpoint atrasado.*T042/);
  if (race) {
    const pending = handlers.get('agent_end')({}, ctx);
    await Promise.resolve();
    assert.equal(typeof finishVersion, 'function');
    select('off');
    finishVersion('18.0.0');
    await pending;
    assert.deepEqual(notices, [], 'legacy OMP Stop must recheck ownership after version lookup');
    return;
  }
  let evidenceReads = 0;
  const original = fs.openSync;
  fs.openSync = (path, ...args) => {
    if ([file, actions].includes(String(path))) evidenceReads++;
    return original(path, ...args);
  };
  syncBuiltinESMExports();
  try {
    for (const mode of ['global', 'off', 'invalid']) {
      select(mode);
      assert.equal(handlers.get('before_agent_start')({ reason: 'prompt', systemPrompt: 'original' }, ctx), undefined);
      handlers.get('session_compact')({}, ctx);
      post({ session_id: 'owner' }, ctx);
      await handlers.get('agent_end')({}, ctx);
      const identity = await tools.get('reversa_session_identity').execute(null, {}, null, null, ctx);
      assert.deepEqual(JSON.parse(identity.content[0].text), { harness: 'omp', session: 'owner' });
      assert.deepEqual(messages, []);
      assert.deepEqual(notices, []);
      assert.equal(evidenceReads, 0, `OMP ${mode} must skip checkout evidence`);
    }
  } finally {
    fs.openSync = original;
    syncBuiltinESMExports();
  }
}

function typedEvidence() {
  const stop = { hook_event_name: 'Stop' };
  checkpoint('claude-code');
  const baseline = JSON.parse(readFileSync(file, 'utf8'));
  for (const [name, override] of [
    ['newer version', { version: '99.0.0' }],
    ['newer schema', { schema_version: 3 }],
    ['delegation in flight', { active: { ...baseline.active, delegations: [{ id: 'dispatch-1', status: 'dispatched' }] } }],
  ]) {
    put({ ...baseline, ...override });
    assert.equal(event(stop), '', `${name} must not render a stale-action warning`);
  }
  put(baseline);
  writeFileSync(join(root, '.reversa', 'active-requirements.json'), '{"feature-dir":"other","feature-dir":"features/checkout"}');
  assert.equal(event(stop), '', 'duplicate feature keys must not render a stale-action warning');
}

async function sharedParity(path) {
  assert.ok(path && fs.realpathSync(path) === path, 'Use the absolute canonical path to the committed shared corpus');
  const bytes = readFileSync(path);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),
    'ce9755680da247596b11120bb6a5cd53622e49329106db7f57b37e29f1d76b3a',
    'Expected global-work-state corpus from d82a910aad9b8e8127554c45b59bce637bdda007');
  // Preserve the lexical number fields that the shared Rust reader tests as strict integers.
  const rows = JSON.parse(bytes.toString('utf8').replace(/("(?:\\[\s\S]|[^"\\])*")(\s*:\s*)(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|"(?:\\[\s\S]|[^"\\])*"/g,
    (token, key, colon, number) => key === '"schema"' || key === '"delegation_format"'
      ? `${key}${colon}${JSON.stringify(number)}` : token));
  const { readRecoverySelector, probeRecovery, verifyRecovery } = await import('../templates/hooks/reanchor.mjs');
  assert.equal(typeof readRecoverySelector, 'function', 'The hook must expose its selector outcome for shared parity');
  assert.equal(typeof probeRecovery, 'function', 'The hook must expose its typed ownership probe for shared parity');
  assert.equal(typeof verifyRecovery, 'function', 'The hook must expose its typed evidence verdict for shared parity');
  assert.ok(rows.some(row => row.kind === 'selector') && rows.some(row => row.version === '99.0.0'));
  for (const [index, row] of rows.entries()) {
    if (row.kind !== 'selector') {
      checkpoint('codex');
      const { active: current } = JSON.parse(readFileSync(file, 'utf8'));
      current.step = row.step;
      current.status = row.state;
      current.owner.session = row.owner ?? 'owner';
      current.owner.generation = row.generation ?? current.owner.generation;
      if (row.delegated) current.delegations = [{ id: 'dispatch-1', status: 'dispatched' }];
      const installed = JSON.stringify({ version: row.version ?? '1.13.1', active: row.active === null ? null : current });
      const delegation = row.delegation_format === undefined ? '' : `,"delegation-format":${row.delegation_format}`;
      writeFileSync(file, row.state_document ?? `${installed.slice(0, -1)},"schema_version":${row.schema ?? 1}${delegation}}`);
      writeFileSync(actions, row.table ?? table);
      writeFileSync(join(root, '.reversa', 'active-requirements.json'), JSON.stringify({ 'feature-dir': row.feature ?? feature }));
      const probe = probeRecovery(nested, { harness: 'codex', session: 'owner' });
      const actual = probe.kind === 'owned' ? verifyRecovery(probe.snapshot).kind : probe.kind;
      assert.equal(actual, row.verdict, row.name);
      continue;
    }
    const scope = join(root, `scope-${index}`);
    const caseHome = join(scope, 'home');
    const caseConfig = join(scope, 'xdg');
    const realConfig = row.layout === 'config-symlink' ? join(scope, 'target')
      : row.xdg === '' || row.home === 'dot-component' ? join(caseHome, '.config') : caseConfig;
    const agents = join(realConfig, 'agents');
    mkdirSync(realConfig, { recursive: true });
    if (row.layout !== 'missing-agents') {
      mkdirSync(agents, { mode: 0o700 });
      if (row.layout === 'writable-parent') fs.chmodSync(agents, 0o770);
    }
    if (row.layout === 'config-symlink') symlinkSync(realConfig, caseConfig);
    if (row.document !== undefined) writeFileSync(join(agents, 'work-state.json'), row.document, { mode: 0o600 });
    const caseEnv = { HOME: caseHome, XDG_CONFIG_HOME: row.xdg ?? caseConfig };
    if (row.xdg === 'dot-component') caseEnv.XDG_CONFIG_HOME = `${scope}/./xdg`;
    if (row.home === 'dot-component') {
      caseEnv.HOME = `${scope}/./home`;
      delete caseEnv.XDG_CONFIG_HOME;
    }
    if (row.home === 'unset') {
      delete caseEnv.HOME;
      delete caseEnv.XDG_CONFIG_HOME;
    }
    assert.equal(readRecoverySelector('codex', caseEnv).mode, row.expected, row.name);
  }
  if (process.geteuid() !== 0) {
    const directory = join(config, 'agents');
    mkdirSync(config, { mode: 0o700 });
    mkdirSync(directory, { mode: 0o300 });
    try {
      assert.equal(readRecoverySelector('codex', env).mode, 'invalid',
        'an unreadable agents directory must not look like an absent selector');
    } finally {
      fs.chmodSync(directory, 0o700);
    }
  }
}

async function baselineCases() {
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
    rmSync(file);
  }
  console.log('✓ recovery hook: owner-only bounded context, silent refusal, no writes');
}

try {
  mkdirSync(join(root, '.reversa', 'hooks'), { recursive: true });
  mkdirSync(nested);
  mkdirSync(home, { mode: 0o700 });
  process.env.HOME = home;
  process.env.XDG_CONFIG_HOME = config;
  copyFileSync(new URL('../templates/hooks/reanchor.mjs', import.meta.url), script);
  assert.ok(!selectedCase || cases.includes(selectedCase), `Unknown selector case: ${selectedCase}`);
  if (!selectedCase) await baselineCases();
  if (process.platform !== 'win32') {
    for (const name of selectedCase ? [selectedCase] : cases.filter(entry => entry !== '--corpus')) {
      fs.rmSync(selector, { force: true });
      if (name === '--corpus') await sharedParity(process.argv[3]);
      else if (name === 'typed-evidence') typedEvidence();
      else if (name.startsWith('selector-omp')) await ompModes(name.endsWith('-race'));
      else commandModes(name === 'selector-claude' ? 'claude-code' : 'codex');
      console.log(`✓ ${name}`);
    }
  }
} finally {
  rmSync(root, { recursive: true, force: true });
}
