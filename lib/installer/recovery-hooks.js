import { readFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import { isDeepStrictEqual } from 'util';
import { hashContent } from './manifest.js';
import { matchesBaseline, pathState } from './reconcile.js';
import { json, object, replace, safePath } from '../../agents/reversa/scripts/lib/safe-fs.mjs';
import { readRecoverySelector } from '../../templates/hooks/reanchor.mjs';
import { getPackageInfo } from '../utils/package-info.js';

const targets = { 'claude-code': '.claude/settings.local.json', codex: '.codex/hooks.json', omp: '.omp/extensions/reversa-recovery.js' };
const alternate = { 'claude-code': '.claude/settings.json', codex: '.codex/config.toml' };
export const recoveryEngines = Object.keys(targets);
const hooksDir = '.reversa/hooks';
const ompSource = `export { default } from '../../${hooksDir}/reanchor-omp.mjs';\n`;
const statePath = '.reversa/state.json';
const fingerprint = value => hashContent(json(value));
const mentionsRecovery = text => /\.reversa[\\/]+hooks[\\/]+reanchor(?:-omp)?\.mjs/.test(text);

export function recoverySelection(engines) {
  return Object.fromEntries(engines.map(engine => [engine, readRecoverySelector(engine)]));
}

export function verifyRecoverySelection(selection) {
  if (!isDeepStrictEqual(selection, recoverySelection(Object.keys(selection)))) {
    throw new Error('Recovery selector changed since preview. Run the command again.');
  }
}

export function verifyRecoveryEnable(selection) {
  for (const [engine, { mode }] of Object.entries(selection)) {
    if (mode === 'global' || mode === 'invalid') {
      const runner = engine === 'omp' && mode === 'global' ? '; no global OMP runner proven' : '';
      throw new Error(`Cannot enable ${engine} recovery: ${mode} selected${runner}.`);
    }
  }
}

function registration(root, engine) {
  const script = join(root, hooksDir, 'reanchor.mjs');
  if (process.platform === 'win32' && /["%!$`\r\n]/.test(script)) throw new Error('Cannot quote the recovery handler in this Windows path.');
  const quoted = process.platform === 'win32' ? `"${script}"` : `'${script.replaceAll("'", "'\\''")}'`;
  const handler = { type: 'command', command: `node ${quoted} ${engine}`, timeout: 2, statusMessage: 'Reversa recovery' };
  return { SessionStart: { matcher: 'compact|resume', hooks: [handler] },
    UserPromptSubmit: { hooks: [handler] }, Stop: { hooks: [handler] } };
}

function snapshot(root, rel) {
  const kind = pathState(root, rel);
  if (kind === 'missing') return {};
  if (kind !== 'file') throw new Error(`${rel} is not a regular file.`);
  const text = readFileSync(join(root, rel), 'utf8');
  return { text, baseline: hashContent(text) };
}

export function hasRecoveryRegistration(root, engine) {
  for (const rel of [targets[engine], alternate[engine]].filter(Boolean)) {
    try {
      const { text } = snapshot(root, rel);
      if (mentionsRecovery(text ?? '') || text?.includes('Reversa recovery')) return true;
    } catch {
      return true;
    }
  }
  return false;
}

function config(text, rel) {
  const data = text === undefined ? {} : JSON.parse(text.replace(/^\uFEFF/, ''));
  if (!object(data) || ('hooks' in data && !object(data.hooks))) throw new Error(`${rel} has an invalid hooks object.`);
  return data;
}

function cleanup(warnings, rel, event) {
  warnings.push(`Keep ${rel}${event ? ` (${event})` : ''}. Review and remove any Reversa recovery entries manually.`);
}

function matchesRecovery(group) {
  return Array.isArray(group?.hooks) && group.hooks.some(item => item?.statusMessage === 'Reversa recovery'
    || (typeof item?.command === 'string' && mentionsRecovery(item.command)));
}

function planTarget(root, engine, enable, prior, warnings) {
  const rel = targets[engine];
  const { text, baseline } = snapshot(root, rel);
  const op = { rel, baseline, next: text, changed: false, record: prior };
  if (engine === 'omp') {
    if (text !== undefined && text !== ompSource) {
      if (enable) throw new Error(`${rel} is not an unmodified Reversa extension.`);
      if (prior || mentionsRecovery(text)) cleanup(warnings, rel);
      return op;
    }
    if (text !== undefined && !prior) {
      if (enable) throw new Error(`${rel} is already registered outside Reversa management.`);
      cleanup(warnings, rel);
      return op;
    }
    return { ...op, changed: enable !== (text !== undefined), next: enable ? ompSource : undefined, record: enable ? { created: true } : undefined };
  }
  if (!enable && text === undefined) return { ...op, record: undefined };
  const data = config(text, rel);
  const hadHooks = Object.hasOwn(data, 'hooks');
  const hooks = data.hooks ??= {};
  const owned = { ...prior?.pending, ...prior?.groups };
  const desired = enable ? registration(root, engine) : {};
  for (const event of new Set([...Object.keys(hooks), ...Object.keys(owned), ...Object.keys(desired)])) {
    const list = hooks[event] ?? [];
    const group = desired[event];
    const previous = owned[event];
    if (!Array.isArray(list)) {
      if (group) throw new Error(`${rel} has an invalid ${event} list.`);
      if (previous || mentionsRecovery(json(list))) cleanup(warnings, rel, event);
      continue;
    }
    const digest = group && fingerprint(group);
    const index = list.findIndex(item => {
      const candidate = fingerprint(item);
      return candidate === previous || candidate === prior?.pending?.[event];
    });
    const other = list.some((item, i) => i !== index && matchesRecovery(item));
    if (other) {
      if (enable) throw new Error(`${rel} already has another Reversa recovery hook for ${event}. Remove the duplicate manually first.`);
      cleanup(warnings, rel, event);
    }
    if (enable) {
      if (!group) continue;
      if (index < 0) { hooks[event] = [...list, group]; op.changed = true; }
      else if (!isDeepStrictEqual(list[index], group)) {
        hooks[event] = list.map((item, i) => i === index ? group : item);
        op.changed = true;
      }
      owned[event] = digest;
    } else {
      if (index >= 0) {
        hooks[event] = list.filter((_, i) => index !== i);
        if (!hooks[event].length) delete hooks[event];
        op.changed = true;
      }
      if (!other) delete owned[event];
    }
  }
  if (!Object.keys(hooks).length && !prior?.hadHooks) delete data.hooks;
  op.record = enable || Object.keys(owned).length ? { created: prior?.created ?? text === undefined, hadHooks: prior?.hadHooks ?? hadHooks, groups: owned } : undefined;
  if (op.changed) op.next = !enable && prior?.created && Object.keys(data).length === 0 ? undefined : json(data);
  return op;
}

export function planRecoveryHooks(root, state, { enable = [], disable = [], retain = [] }) {
  const records = { ...state.recovery_hooks };
  const intent = { ...records };
  const operations = [];
  const baselines = [];
  const warnings = [];
  const verify = [...new Set([...enable, ...retain])];
  for (const engine of retain) {
    for (const rel of [targets[engine], alternate[engine]].filter(Boolean)) {
      baselines.push({ rel, baseline: snapshot(root, rel).baseline });
    }
  }
  for (const [engines, enabling] of [[enable, true], [disable, false]]) {
    for (const engine of engines) {
      if (!Object.hasOwn(targets, engine)) throw new Error(`Unsupported recovery hook engine: ${engine}`);
      const extra = alternate[engine];
      if (extra) {
        try {
          const info = snapshot(root, extra);
          if (mentionsRecovery(info.text ?? '')) throw new Error('Existing Reversa recovery hook.');
          if (enabling) baselines.push({ rel: extra, baseline: info.baseline });
        } catch (err) {
          if (enabling) throw new Error(`Cannot verify ${extra}: ${err.message} Check for a duplicate Reversa recovery registration.`);
          cleanup(warnings, extra);
        }
      }
      try {
        const previous = records[engine];
        const op = planTarget(root, engine, enabling, previous, warnings);
        baselines.push(op);
        if (op.changed) {
          operations.push({ ...op, enabling });
          if (!enabling && engine === 'omp') warnings.push('Removing the OMP extension removes reversa_session_identity.');
        }
        if (op.record) {
          if (enabling && op.changed) {
            const { selector_version: _old, ...record } = previous ?? op.record;
            intent[engine] = { ...record, pending: op.record.groups ?? {} };
          }
          records[engine] = op.record;
        } else delete records[engine];
      } catch (err) {
        if (enabling) throw err;
        cleanup(warnings, targets[engine]);
      }
    }
  }
  return { operations, baselines, records, intent, warnings, verify };
}

function save(root, state, records) {
  const updated = { ...state };
  if (Object.keys(records).length) updated.recovery_hooks = records;
  else delete updated.recovery_hooks;
  replace(safePath(root, statePath), json(updated));
}

export function verifyRecoveryHookPlan(root, plan) {
  for (const { rel, baseline } of plan.baselines) {
    if (!matchesBaseline(root, rel, baseline)) throw new Error(`Cannot manage ${rel}: changed since preview.`);
  }
}

export function applyRecoveryHooks(root, plan, state) {
  verifyRecoveryHookPlan(root, plan);
  verifyRecoveryHookFiles(root, plan.verify);
  const intentChanged = state && !isDeepStrictEqual(state.recovery_hooks ?? {}, plan.intent);
  const previous = state?.recovery_hooks ?? {};
  // Save new receipts before enabling. Keep the old receipts until removal completes.
  if (intentChanged) save(root, state, plan.intent);
  for (const { rel, next, baseline } of plan.operations) {
    if (!matchesBaseline(root, rel, baseline)) throw new Error(`Cannot manage ${rel}: changed since preview.`);
    const path = safePath(root, rel, { createParents: next !== undefined });
    if (next === undefined) unlinkSync(path);
    else replace(path, next);
  }
  for (const engine of plan.verify) {
    const issue = recoveryRegistrationIssue(root, engine, plan.records[engine]);
    if (issue) throw new Error(`Cannot certify ${engine} recovery: ${issue}.`);
    const { pending: _pending, ...record } = plan.records[engine];
    plan.records[engine] = { ...record, selector_version: 1 };
  }
  const recordsChanged = state && !isDeepStrictEqual(plan.intent, plan.records);
  if (recordsChanged) save(root, state, plan.records);
  return Boolean(plan.operations.length || intentChanged || recordsChanged || !isDeepStrictEqual(previous, plan.records));
}

const handlerFiles = engines => engines.includes('omp') ? ['reanchor.mjs', 'reanchor-omp.mjs'] : ['reanchor.mjs'];

function expectedHandler(file) {
  const content = readFileSync(new URL(`../../templates/hooks/${file}`, import.meta.url), 'utf8');
  return file === 'reanchor.mjs' ? content.replace('{{REVERSA_VERSION}}', getPackageInfo().version) : content;
}

export function verifyRecoveryHookFiles(root, engines, writes = []) {
  if (!engines.length) return;
  for (const file of handlerFiles(engines)) {
    const rel = `${hooksDir}/${file}`;
    const expected = expectedHandler(file);
    const kind = pathState(root, rel);
    if (kind === 'file' && readFileSync(join(root, rel), 'utf8') === expected) continue;
    if (!writes.some(write => write.rel === rel && write.content === expected && matchesBaseline(root, rel, write.baseline))) {
      throw new Error(`Required recovery handler is unavailable: ${rel}.`);
    }
  }
}

export function recoveryRegistrationIssue(root, engine, record) {
  try {
    const extra = alternate[engine];
    if (extra && mentionsRecovery(snapshot(root, extra).text ?? '')) return 'alternate recovery registration';
    const { text } = snapshot(root, targets[engine]);
    if (text === undefined) return 'registration missing';
    if (engine === 'omp') return text === ompSource ? null : 'registration changed';
    const data = config(text, targets[engine]);
    const desired = registration(root, engine);
    const configured = Object.entries(desired).every(([event, group]) => record?.groups?.[event] === fingerprint(group)
      && Array.isArray(data.hooks?.[event]) && data.hooks[event].filter(matchesRecovery).length === 1
      && data.hooks[event].some(item => isDeepStrictEqual(item, group)))
      && !Object.entries(data.hooks ?? {}).some(([event, list]) =>
        !Object.hasOwn(desired, event) && (Array.isArray(list) ? list.some(matchesRecovery) : mentionsRecovery(json(list))));
    return configured ? null : 'registration changed';
  } catch (err) {
    return `registration unreadable (${err.message})`;
  }
}

export function recoveryStatus(root, state, engine) {
  const { mode } = readRecoverySelector(engine);
  const suffix = engine === 'omp' && mode === 'global' ? 'global selected, no global OMP runner proven'
    : mode === 'invalid' ? 'invalid selector; migration pending' : `mode ${mode}`;
  const record = state.recovery_hooks?.[engine];
  if (!record) {
    const known = [targets[engine], alternate[engine]].filter(Boolean);
    try {
      if (known.some(rel => mentionsRecovery(snapshot(root, rel).text ?? ''))) return `manual registration; ${suffix}`;
    } catch {
      return `unreadable registration; ${suffix}`;
    }
    return `off; ${suffix}`;
  }
  const issue = recoveryRegistrationIssue(root, engine, record);
  if (issue) return `${issue}; ${suffix}`;
  try { verifyRecoveryHookFiles(root, [engine]); }
  catch { return `handler missing or changed (run update); migration pending; ${suffix}`; }
  const trust = engine === 'codex' ? ' (review trust in Codex /hooks)' : '';
  const proof = record.pending ? 'repair pending' : record.selector_version === 1 ? 'selector compatible' : 'migration pending';
  return `configured${trust}; ${proof}; ${suffix}`;
}

export const recoveryLocalNotice = 'Recovery registrations are local. Do not commit generated hook entries or the OMP recovery extension.';
