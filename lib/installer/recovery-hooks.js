import { readFileSync, unlinkSync } from 'fs';
import { join } from 'path';
import { isDeepStrictEqual } from 'util';
import { hashContent } from './manifest.js';
import { matchesBaseline, pathState } from './reconcile.js';
import { json, object, replace, safePath } from '../../agents/reversa/scripts/lib/safe-fs.mjs';

const targets = { 'claude-code': '.claude/settings.local.json', codex: '.codex/hooks.json', omp: '.omp/extensions/reversa-recovery.js' };
const alternate = { 'claude-code': '.claude/settings.json', codex: '.codex/config.toml' };
export const recoveryEngines = Object.keys(targets);
const hooksDir = '.reversa/hooks';
const ompSource = `export { default } from '../../${hooksDir}/reanchor-omp.mjs';\n`;
const statePath = '.reversa/state.json';
const fingerprint = value => hashContent(json(value));
const mentionsRecovery = text => /\.reversa[\\/]+hooks[\\/]+reanchor(?:-omp)?\.mjs/.test(text);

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
      return candidate === (previous ?? digest) || candidate === prior?.pending?.[event] || (enable && candidate === digest);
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

export function planRecoveryHooks(root, state, engines, enable) {
  const records = { ...state.recovery_hooks };
  const intent = { ...records };
  const operations = [];
  const warnings = [];
  for (const engine of engines) {
    if (!Object.hasOwn(targets, engine)) throw new Error(`Unsupported recovery hook engine: ${engine}`);
    const extra = alternate[engine];
    if (extra) {
      try {
        if (mentionsRecovery(snapshot(root, extra).text ?? '')) throw new Error('Existing Reversa recovery hook.');
      } catch (err) {
        if (enable) throw new Error(`Cannot verify ${extra}: ${err.message} Check for a duplicate Reversa recovery registration.`);
        cleanup(warnings, extra);
      }
    }
    try {
      const op = planTarget(root, engine, enable, records[engine], warnings);
      if (op.changed) operations.push(op);
      if (op.record) {
        const previous = records[engine];
        if (enable) intent[engine] = previous
          ? { ...op.record, groups: previous.groups, pending: op.record.groups }
          : op.record;
        records[engine] = op.record;
      } else delete records[engine];
    } catch (err) {
      if (enable) throw err;
      cleanup(warnings, targets[engine]);
    }
  }
  return { operations, records, intent, warnings, enable };
}

function save(root, state, records) {
  const updated = { ...state };
  if (Object.keys(records).length) updated.recovery_hooks = records;
  else delete updated.recovery_hooks;
  replace(safePath(root, statePath), json(updated));
}

export function applyRecoveryHooks(root, plan, state) {
  for (const { rel, baseline } of plan.operations) {
    if (!matchesBaseline(root, rel, baseline)) throw new Error(`Cannot manage ${rel}: changed since preview.`);
  }
  const recordChanged = state && !isDeepStrictEqual(state.recovery_hooks ?? {}, plan.records);
  // Publish the enable receipt first; disable keeps the receipt until removal completes.
  // If part of enable fails, an exact generated group can be re-adopted on retry.
  if (recordChanged && plan.enable) save(root, state, plan.intent);
  for (const { rel, next, baseline } of plan.operations) {
    if (!matchesBaseline(root, rel, baseline)) throw new Error(`Cannot manage ${rel}: changed since preview.`);
    const path = safePath(root, rel, { createParents: next !== undefined });
    if (next === undefined) unlinkSync(path);
    else replace(path, next);
  }
  if (recordChanged) save(root, state, plan.records);
}

export function recoveryStatus(root, state, engine) {
  const record = state.recovery_hooks?.[engine];
  if (!record) return 'off';
  try {
    const { text } = snapshot(root, targets[engine]);
    if (text === undefined) return 'registration missing';
    const names = engine === 'omp' ? ['reanchor.mjs', 'reanchor-omp.mjs'] : ['reanchor.mjs'];
    if (names.some(name => pathState(root, `${hooksDir}/${name}`) !== 'file')) return 'handler missing (run update)';
    if (engine === 'omp') return text === ompSource ? 'configured' : 'registration changed';
    const data = config(text, targets[engine]);
    const desired = registration(root, engine);
    return Object.entries(desired).every(([event, group]) => record.groups?.[event] === fingerprint(group)
      && Array.isArray(data.hooks?.[event]) && data.hooks[event].some(item => isDeepStrictEqual(item, group)))
      ? (engine === 'codex' ? 'configured (review trust in Codex /hooks)' : 'configured') : 'registration changed (run hooks enable)';
  } catch (err) {
    return `registration unreadable (${err.message})`;
  }
}

export const recoveryLocalNotice = 'Recovery registrations are local. Do not commit generated hook entries or the OMP recovery extension.';
