// Resolves the checkout of a scoped delegation against the hub's registry (R17 to R19).
// The helper only reads the registry and the checkout's installation record; the owner writes the registry.
import { realpathSync } from 'node:fs';
import { isAbsolute, resolve } from 'node:path';
import { headCommit, relation, repositoryRoot } from './git-read.mjs';
import { bytes, object, parseObject, refuse, safePath, stat } from './safe-fs.mjs';

export const REGISTRY = '.reversa/repositories.json';
const MANIFEST = '.reversa/_config/files-manifest.json';
const ID = /^[a-z][a-z0-9-]{1,31}$/;
export const validRepositoryId = id => id === 'hub' || (typeof id === 'string' && ID.test(id));

function physical(path) {
  try { return realpathSync(path); }
  catch { return null; }
}

// `hub` names the hub itself, so a parallel checkout of the hub can take a delegation; its main checkout cannot.
function registeredPath(root, id) {
  if (id === 'hub') return root;
  const data = bytes(safePath(root, REGISTRY));
  if (!data) refuse('unregistered_repository', { repository: id });
  const registry = parseObject(data, 'invalid_state', REGISTRY);
  if (registry['schema-version'] !== 1 || !Array.isArray(registry.repositories)
    || !registry.repositories.every(r => object(r) && ID.test(r.id) && r.id !== 'hub' && typeof r.path === 'string' && r.path)) {
    refuse('invalid_state', { path: REGISTRY });
  }
  const entry = registry.repositories.find(r => r.id === id);
  if (!entry) refuse('unregistered_repository', { repository: id });
  const path = physical(resolve(root, entry.path));
  if (!path || !stat(path)?.isDirectory()) refuse('repository_unavailable', { repository: id });
  return path;
}

// The installation record of a checkout. A parallel checkout without one uses the registered checkout's record.
function installation(dir) {
  const data = bytes(safePath(dir, '.reversa/state.json'));
  return data ? parseObject(data, 'invalid_state', '.reversa/state.json') : null;
}

// The paths that the installer wrote, from the manifest beside the installation record; a missing or broken manifest lists none.
function manifest(dir) {
  try {
    const data = bytes(safePath(dir, MANIFEST));
    return data ? Object.keys(parseObject(data, 'invalid_state')).map(key => key.replace(/\\/g, '/')).sort() : [];
  } catch { return []; }
}

const folders = record => ['output_folder', 'forward_folder'].map(key => record?.[key])
  .filter(value => typeof value === 'string' && value && !isAbsolute(value) && !value.split(/[\\/]/).includes('..'))
  .map(value => value.replace(/\\/g, '/').replace(/^\.\/|\/+$/g, ''));

export function resolveCheckout(root, hubState, repository, requested) {
  if (!validRepositoryId(repository)) refuse('invalid_request', { field: 'repository' });
  if (typeof requested !== 'string' || !isAbsolute(requested)) refuse('invalid_request', { field: 'checkout' });
  const registered = registeredPath(root, repository);
  // Only a satellite installation takes delegations; any other registered checkout is unavailable.
  if (repository !== 'hub' && installation(registered)?.role !== 'satellite') refuse('repository_unavailable', { repository });
  const dir = physical(requested);
  if (!dir || !stat(dir)?.isDirectory()) refuse('repository_unavailable', { repository, checkout: requested });
  if (dir === root) refuse('hub_checkout');
  if (repositoryRoot(dir) !== dir || !headCommit(dir)) refuse('not_git_repository', { checkout: dir });
  if (repositoryRoot(registered) !== registered) refuse('not_git_repository', { checkout: registered });
  const kind = relation(registered, dir);
  if (!kind) refuse('foreign_checkout', { repository, checkout: dir });
  const home = installation(dir) ? dir : registered;
  const record = installation(home);
  const version = record?.version;
  if (typeof hubState.version !== 'string' || version !== hubState.version) {
    refuse('version_mismatch', { repository, hub: hubState.version ?? null, checkout: version ?? null });
  }
  return { repository, checkout: dir, kind, outputs: folders(record), manifest: manifest(home) };
}
