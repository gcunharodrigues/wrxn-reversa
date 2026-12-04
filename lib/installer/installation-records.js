import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { hashContent } from './manifest.js';
import { pathState } from './reconcile.js';
import { SATELLITE, roleOf } from './role.js';

export const VERSION_FILE = '.reversa/version';
const SETUP = '.reversa/setup.json';
const SUMMARY = '.reversa/_config/manifest.yaml';
export const RECORD_PATHS = [VERSION_FILE, SETUP, SUMMARY];

export function renderInstallManifest({ version, engines = [], agents = [] }, installedAt, updatedAt) {
  const list = (key, values) => values.length ? `${key}:\n${values.map(value => `  - ${value}\n`).join('')}` : `${key}: []\n`;
  return `installation:\n  version: ${version}\n  installDate: ${installedAt}\n  lastUpdated: ${updatedAt}\n\n${list('engines', engines)}\n${list('agents', agents)}`;
}

export function renderSetup(state, installedAt, template) {
  const data = template ? JSON.parse(template) : {};
  return { ...data, 'reversa-version': state.version, 'installed-at': installedAt,
    'project-name': state.project ?? '', language: state.skills_language === 'en' ? 'en' : 'pt-BR' };
}

export function planInstallationRecords(root, state, index) {
  const plan = { writes: [], removals: [], adopted: [] };
  const read = rel => {
    const type = pathState(root, rel);
    if (type === 'file') return readFileSync(join(root, rel), 'utf8');
    if (type !== 'missing') throw new Error(`${rel} is not a regular file.`);
    return undefined;
  };
  const add = (rel, before, content) => {
    const hash = hashContent(content);
    if (before !== content) plan.writes.push({ rel, content, baseline: before === undefined ? undefined : hashContent(before),
      reason: before === undefined ? 'new' : 'refresh' });
    else if (index.get(rel)?.hash !== hash) plan.adopted.push({ rel, hash, ownerDir: rel });
  };
  const now = new Date().toISOString();
  const summary = read(SUMMARY);
  const installedAt = /^  installDate: (\S+)/m.exec(summary ?? '')?.[1];
  const updatedAt = /^  lastUpdated: (\S+)/m.exec(summary ?? '')?.[1];
  let setupDate;
  if (roleOf(state) !== SATELLITE) {
    const before = read(SETUP);
    const setup = before === undefined ? renderSetup(state, installedAt ?? now,
      readFileSync(new URL('../../templates/forward/setup.json', import.meta.url), 'utf8')) : JSON.parse(before);
    if (!setup || typeof setup !== 'object' || Array.isArray(setup)) throw new Error(`${SETUP} must contain a JSON object.`);
    setupDate = setup['installed-at'];
    const content = setup['reversa-version'] === state.version && before !== undefined ? before
      : `${JSON.stringify({ ...setup, 'reversa-version': state.version }, null, 2)}\n`;
    add(SETUP, before, content);
  }
  const date = installedAt ?? setupDate ?? now;
  const previousUpdate = renderInstallManifest(state, date, updatedAt ?? now);
  add(SUMMARY, summary, summary === previousUpdate ? summary : renderInstallManifest(state, date, now));
  add(VERSION_FILE, read(VERSION_FILE), state.version);
  return plan;
}
