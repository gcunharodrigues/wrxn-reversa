import { anchorFor } from './reanchor.mjs';

const identity = ctx => ctx.agent.kind === 'main'
  ? { harness: 'omp', session: ctx.sessionManager.getSessionId() }
  : undefined;

function anchor(ctx) {
  const current = identity(ctx);
  return current ? anchorFor(ctx.cwd, current) : null;
}

export default function reanchor(pi) {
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
