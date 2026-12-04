// Repository role of an installation, recorded in .reversa/state.json.
// `standalone` (the default when `role` is absent) holds specs and flow state and can be a hub.
// `satellite` is a code repository coordinated from a hub: skills and rules, no specs, no flow state.
import { existsSync, readFileSync } from 'fs';
import { join } from 'path';
import { pathState } from './reconcile.js';

export const STANDALONE = 'standalone';
export const SATELLITE = 'satellite';
export const ROLES = [STANDALONE, SATELLITE];

// Dispatch records of coordinated delegations live here in the hub and stay out of Git.
export const DELEGATIONS_IGNORE = '.reversa/context/delegations/.gitignore';
export const DELEGATIONS_IGNORE_TEXT = '# Dispatch records of coordinated delegations: local to this checkout.\n*\n';

export function roleOf(state = {}) {
  const role = state.role ?? STANDALONE;
  if (!ROLES.includes(role)) {
    throw new Error(`Invalid role in .reversa/state.json. Expected one of: ${ROLES.join(', ')}.`);
  }
  return role;
}

// Role given with --role or --role=<value>, or undefined.
export function requestedRole(args = []) {
  const at = args.findIndex(arg => arg === '--role' || arg.startsWith('--role='));
  if (at < 0) return undefined;
  const value = args[at] === '--role' ? args[at + 1] : args[at].slice('--role='.length);
  if (!ROLES.includes(value)) throw new Error(`Invalid --role value. Expected one of: ${ROLES.join(', ')}.`);
  return value;
}

// Files that only a hub needs, planned on update: added when missing, never replaced.
export function planHubAssets(projectRoot, role) {
  const plan = { writes: [], kept: [], removals: [], adopted: [] };
  if (role === STANDALONE && pathState(projectRoot, DELEGATIONS_IGNORE) === 'missing') {
    plan.writes.push({ rel: DELEGATIONS_IGNORE, reason: 'new', content: DELEGATIONS_IGNORE_TEXT });
  }
  return plan;
}

// Reasons why a repository cannot become a satellite: flow state or a repository registry.
export function flowStateReasons(projectRoot, state) {
  const reasons = [];
  if (state.active) reasons.push('an active flow');
  if (Array.isArray(state.completed) && state.completed.length > 0) reasons.push('completed phases');
  const folders = [state.output_folder ?? '_reversa_sdd', '_reversa_docs', state.forward_folder ?? '_reversa_forward',
    '_reversa_bugs', '_reversa_refactor'];
  for (const folder of new Set(folders)) {
    if (typeof folder === 'string' && !['missing', 'blocked'].includes(pathState(projectRoot, folder))) reasons.push(`${folder}/`);
  }
  const registry = join(projectRoot, '.reversa', 'repositories.json');
  if (existsSync(registry)) {
    try {
      if (JSON.parse(readFileSync(registry, 'utf8')).repositories?.length > 0) reasons.push('registered repositories');
    } catch {
      reasons.push('an unreadable .reversa/repositories.json');
    }
  }
  return reasons;
}
