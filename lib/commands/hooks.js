import chalk from 'chalk';
import { resolve } from 'path';
import { readCheckoutState } from '../../agents/reversa/scripts/session-state.mjs';
import { applyWhenIdle, idlePreview } from '../installer/checkout-guard.js';
import { applyRecoveryHooks, planRecoveryHooks, recoveryEngines, recoveryLocalNotice, recoveryStatus, verifyRecoveryHookFiles } from '../installer/recovery-hooks.js';
import { pathState } from '../installer/reconcile.js';
import { roleOf, SATELLITE } from '../installer/role.js';

export default async function hooks([verb, ...args]) {
  const engine = args[0]?.startsWith('--engine=') ? args[0].slice(9) : undefined;
  if (!['enable', 'disable', 'status'].includes(verb) || (args.length && (args.length !== 1 || !recoveryEngines.includes(engine)))) {
    throw new Error('Usage: hooks <enable|disable|status> [--engine=claude-code|codex|omp]');
  }
  const root = resolve(process.cwd());
  if (pathState(root, '.reversa/state.json') !== 'file') throw new Error('Reversa is not installed here.');
  const snapshot = verb === 'status' ? readCheckoutState(root) : idlePreview(root, chalk);
  if (!snapshot) { process.exitCode = 1; return; }
  const { state } = snapshot;
  const installed = recoveryEngines.filter(id => state.engines?.includes(id));
  const selected = engine ? [engine] : installed;
  if (verb === 'enable' && (roleOf(state) === SATELLITE || selected.some(id => !installed.includes(id)))) {
    throw new Error('Recovery hooks require a standalone installation and an installed engine.');
  }
  if (!selected.length) throw new Error('No supported recovery hook engine is installed.');
  const show = data => selected.forEach(id => console.log(`${id}: ${recoveryStatus(root, data, id)}`));
  if (verb === 'status') { show(state); return; }
  if (verb === 'enable') verifyRecoveryHookFiles(root, selected);
  const plan = planRecoveryHooks(root, state, { [verb]: selected });
  const applied = await applyWhenIdle(root, snapshot, chalk, () => applyRecoveryHooks(root, plan, state));
  if (!applied) { process.exitCode = 1; return; }
  for (const warning of plan.warnings) console.log(chalk.yellow(warning));
  if (verb === 'enable') console.log(recoveryLocalNotice);
  show({ ...state, recovery_hooks: plan.records });
}
