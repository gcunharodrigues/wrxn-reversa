// Repository registry of a hub: .reversa/repositories.json (owner-only, written by the `repo` command).
// `repo add` also writes the `coordinator` block into the satellite's installation record (R8 to R12).
import { existsSync, readFileSync, realpathSync, renameSync, statSync, writeFileSync } from 'fs';
import { join, relative, resolve, isAbsolute } from 'path';
import { readJsonSafe } from '../utils/json-safe.js';
import { hashFile, isUnder, normalizeRel } from './manifest.js';
import { ENGINES } from './detector.js';
import { skillRoots } from './skill-layout.js';
import { languageName } from './locale.js';
import { SATELLITE, STANDALONE, roleOf } from './role.js';
import { readCheckoutState, withIdleCheckout } from '../../agents/reversa/scripts/session-state.mjs';

export const REGISTRY = '.reversa/repositories.json';
export const ID_PATTERN = /^[a-z][a-z0-9-]{1,31}$/;
const STATE = '.reversa/state.json';
const MANIFEST = '.reversa/_config/files-manifest.json';

export class RegistryError extends Error {
  constructor(code, message) {
    super(message);
    this.code = code;
  }
}

const fail = (code, message) => { throw new RegistryError(code, message); };
const display = path => normalizeRel(path);
const samePath = (a, b) => {
  try { return realpathSync(a) === realpathSync(b); } catch { return false; }
};
const readState = root => {
  try { return readJsonSafe(join(root, STATE)); } catch { return null; }
};

export function readRegistry(hubRoot) {
  const path = join(hubRoot, REGISTRY);
  if (!existsSync(path)) return { 'schema-version': 1, repositories: [] };
  let data;
  try { data = readJsonSafe(path); } catch { fail('invalid_registry', `${REGISTRY} is not valid JSON.`); }
  if (data?.['schema-version'] !== 1 || !Array.isArray(data.repositories)) {
    fail('invalid_registry', `${REGISTRY} has an unknown shape. Expected schema-version 1 and a repositories list.`);
  }
  return data;
}

// Atomic write: the helper may read the registry while the owner changes it.
function writeRegistry(hubRoot, registry) {
  const path = join(hubRoot, REGISTRY);
  const temp = `${path}.${process.pid}.tmp`;
  writeFileSync(temp, `${JSON.stringify(registry, null, 2)}\n`, 'utf8');
  renameSync(temp, path);
}

function hubState(hubRoot) {
  const state = readState(hubRoot);
  if (!state) fail('hub_not_installed', 'Run this command in the hub: a repository with a Reversa installation.');
  if (roleOf(state) !== STANDALONE) fail('hub_not_standalone', 'This repository is a satellite. Run this command in the hub.');
  return state;
}

// Changes the satellite's installation record under its checkout lock.
async function updateSatellite(root, change) {
  const { stateHash } = readCheckoutState(root);
  await withIdleCheckout(root, stateHash, physical => {
    const path = join(physical, STATE);
    const state = readJsonSafe(path);
    change(state);
    writeFileSync(path, JSON.stringify(state, null, 2), 'utf8');
  });
}

// Problems of one registered path, as seen from the hub (R10, R12).
function inspect(hubRoot, hub, path, id) {
  const abs = resolve(hubRoot, path);
  const problems = [];
  const warnings = [];
  const state = readState(abs);
  if (!state || state.role !== SATELLITE) {
    problems.push(`no satellite installation at ${display(path)}: moved or removed`);
    return { abs, state, problems, warnings };
  }
  if (state.version !== hub.version) problems.push(`version ${state.version} differs from the hub's ${hub.version}: run update in the satellite`);
  const coordinator = state.coordinator;
  if (id && (!coordinator?.path || coordinator['repository-id'] !== id || !samePath(resolve(abs, coordinator.path), hubRoot))) {
    problems.push('its coordinator block names another hub or ID: moved? run repo add again');
  }
  const changed = editedSkillFiles(abs);
  if (changed > 0) problems.push(`${changed} skill file(s) differ from its bundle: run update in the satellite`);
  const hubLanguage = hub.skills_language ?? 'pt';
  const language = state.skills_language ?? 'pt';
  if (language !== hubLanguage) {
    warnings.push(`skills language ${languageName(language)} differs from the hub's ${languageName(hubLanguage)} (allowed)`);
  }
  return { abs, state, problems, warnings };
}

// Installed skill files whose content no longer matches the installation manifest.
function editedSkillFiles(root) {
  let manifest;
  try { manifest = readJsonSafe(join(root, MANIFEST)); } catch { return 0; }
  const roots = skillRoots(ENGINES);
  let count = 0;
  for (const [key, hash] of Object.entries(manifest ?? {})) {
    const rel = normalizeRel(key);
    if (!roots.some(dir => isUnder(rel, dir))) continue;
    if (hashFile(join(root, rel)) !== hash) count++;
  }
  return count;
}

export async function addRepository(hubRoot, id, path, { now = new Date().toISOString() } = {}) {
  if (typeof id !== 'string' || !ID_PATTERN.test(id) || id === 'hub') {
    fail('invalid_id', `Invalid repository ID "${id}". Use 2 to 32 characters: a lowercase letter, then lowercase letters, digits, or "-". "hub" is reserved.`);
  }
  const hub = hubState(hubRoot);
  const registry = readRegistry(hubRoot);
  if (typeof path !== 'string' || path === '') fail('not_found', 'Give the path of the satellite repository.');
  const abs = resolve(hubRoot, path);
  if (!existsSync(abs) || !statSync(abs).isDirectory()) fail('not_found', `${path} is not a folder.`);
  if (samePath(abs, hubRoot)) fail('hub_itself', 'The hub cannot register itself: its ID is always "hub".');
  if (!existsSync(join(abs, '.git'))) fail('not_git', `${path} is not the root of a Git repository.`);
  const state = readState(abs);
  if (!state) fail('not_installed', `${path} has no Reversa installation. Run install --role=satellite there.`);
  if (roleOf(state) !== SATELLITE) fail('not_satellite', `${path} is a standalone installation. Run role set satellite there first.`);
  const other = registry.repositories.find(entry => entry.id !== id && samePath(resolve(hubRoot, entry.path), abs));
  if (other) fail('duplicate_path', `${path} is already registered as "${other.id}".`);
  const coordinator = state.coordinator?.path ? resolve(abs, state.coordinator.path) : null;
  if (coordinator && existsSync(coordinator) && !samePath(coordinator, hubRoot)) {
    fail('other_hub', `${path} is coordinated from ${state.coordinator.path}. Run repo remove there first.`);
  }
  const { problems, warnings } = inspect(hubRoot, hub, path);
  const mismatch = problems.find(problem => problem.startsWith('version '));
  if (mismatch) fail('version_mismatch', `${path}: ${mismatch}.`);

  const stored = isAbsolute(path) ? display(abs) : display(relative(hubRoot, abs));
  const hubPath = display(relative(abs, hubRoot)) || '.';
  await updateSatellite(abs, satellite => {
    satellite.coordinator = { path: hubPath, 'repository-id': id };
  });
  const entry = { id, path: stored, kind: SATELLITE, 'added-at': now };
  const at = registry.repositories.findIndex(item => item.id === id);
  if (at >= 0) registry.repositories[at] = entry;
  else registry.repositories.push(entry);
  writeRegistry(hubRoot, registry);
  return { entry, updated: at >= 0, warnings };
}

export async function removeRepository(hubRoot, id) {
  hubState(hubRoot);
  const registry = readRegistry(hubRoot);
  const entry = registry.repositories.find(item => item.id === id);
  if (!entry) fail('not_registered', `No repository is registered as "${id}".`);
  const abs = resolve(hubRoot, entry.path);
  const state = readState(abs);
  // Clear the satellite's record only when it still points to this hub under this ID.
  let cleared = false;
  if (state?.coordinator?.['repository-id'] === id && samePath(resolve(abs, state.coordinator.path), hubRoot)) {
    await updateSatellite(abs, satellite => { delete satellite.coordinator; });
    cleared = true;
  }
  registry.repositories = registry.repositories.filter(item => item.id !== id);
  writeRegistry(hubRoot, registry);
  return { entry, cleared };
}

export function listRepositories(hubRoot) {
  const hub = hubState(hubRoot);
  return readRegistry(hubRoot).repositories.map(entry => {
    const { problems, warnings } = inspect(hubRoot, hub, entry.path, entry.id);
    return { ...entry, problems, warnings };
  });
}
