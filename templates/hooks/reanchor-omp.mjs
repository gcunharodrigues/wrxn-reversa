import { anchorFor, readRecoverySelector, recoveryWarning } from './reanchor.mjs';

const identity = ctx => ctx.agent.kind === 'main'
  ? { harness: 'omp', session: ctx.sessionManager.getSessionId() }
  : undefined;

function anchor(ctx) {
  const current = identity(ctx);
  return current ? anchorFor(ctx.cwd, current) : null;
}

export default function reanchor(pi) {
  registerRecovery(pi, async () => (await import('@oh-my-pi/pi-coding-agent')).VERSION);
}

export function registerRecovery(pi, readVersion) {
  let legacy;
  pi.on('before_agent_start', (event, ctx) => {
    if (event.reason !== 'prompt') return;
    const value = anchor(ctx);
    if (value && typeof event.systemPrompt === 'string') return { systemPrompt: `${event.systemPrompt}\n\n${value}` };
    if (value && Array.isArray(event.systemPrompt)) return { systemPrompt: [...event.systemPrompt, value] };
  });

  pi.on('session_compact', (_event, ctx) => {
    const value = anchor(ctx);
    if (value) pi.sendMessage({ customType: 'reversa-position', content: value, display: false }, { deliverAs: 'nextTurn' });
  });

  function observe(event, ctx) {
    const current = identity(ctx);
    if (!current || event.stop_hook_active === true || (event.session_id && event.session_id !== current.session)) return;
    const warning = recoveryWarning(ctx.cwd, current);
    if (warning) ctx.ui?.notify(warning, 'warning');
  }

  pi.on('session_stop', observe);
  // Older engines expose only agent_end. Do not request a continuation there.
  pi.on('agent_end', async (event, ctx) => {
    if (!identity(ctx) || readRecoverySelector('omp').mode !== 'standalone') return;
    legacy ??= Promise.resolve().then(readVersion).then(version => {
      const match = /^(\d+)\.(\d+)\.(\d+)(?:[-+].*)?$/.exec(version ?? '');
      if (!match) return false;
      const [, major, minor, patch] = match.map(Number);
      return major < 19 || (major === 19 && (minor < 4 || (minor === 4 && patch < 1)));
    }).catch(() => false);
    if (await legacy) observe(event, ctx);
  });

  pi.registerTool({
    name: 'reversa_session_identity',
    label: 'Reversa session identity',
    description: 'Read the current native OMP session identity without reading Reversa project state.',
    parameters: pi.zod.object({}),
    async execute(_id, _params, _signal, _update, ctx) {
      const current = identity(ctx);
      if (!current?.session) throw new Error('No main OMP session identity');
      return { content: [{ type: 'text', text: JSON.stringify(current) }] };
    },
  });
}
