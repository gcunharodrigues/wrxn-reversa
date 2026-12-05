import { readFileSync, writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { UPDATE_BACKUPS } from '../installer/backup.js';
import { checkExistingInstallation } from '../installer/validator.js';
import { hashFile, loadManifest, saveManifest, indexManifest, isUnder } from '../installer/manifest.js';
import { isSafeRel, matchesBaseline, pathState } from '../installer/reconcile.js';
import { Writer } from '../installer/writer.js';
import { ENGINES, entryTargets } from '../installer/detector.js';
import { listAllAgents, recoveryHookChoices } from '../installer/prompts.js';
import { renderImpeccableNotice, IMPECCABLE_AGENT_ID, installedImpeccableVersion, resolveImpeccablePolicy } from '../installer/bundled.js';
import { planImpeccableAgents } from '../installer/impeccable-agents.js';
import { applyOrangeTheme, ORANGE_PREFIX } from '../installer/orange-prompts.js';
import { getPackageInfo } from '../utils/package-info.js';
import { applyWhenIdle, idlePreview } from '../installer/checkout-guard.js';
import { planInstallationRecords, RECORD_PATHS } from '../installer/installation-records.js';
import { findBlock } from '../installer/entry-block.js';
import { languageName, resolveSkillsLanguage } from '../installer/locale.js';
import { SATELLITE, planHubAssets, requestedRole, roleOf } from '../installer/role.js';
import { applyMirrors, describeSkillLayout, planMirrors, previewMirrors, recordChanges, resolveSkillLayout, resolveSkillsMode, verifySkillLayout } from '../installer/skill-layout.js';
import { applyRecoveryHooks, hasRecoveryRegistration, planRecoveryHooks, recoveryEngines, recoveryLocalNotice, recoveryRegistrationIssue, recoverySelection, verifyRecoveryHookFiles, verifyRecoveryHookPlan, verifyRecoverySelection } from '../installer/recovery-hooks.js';

async function fetchLatestVersion(packageName) {
  try {
    const res = await fetch(`https://registry.npmjs.org/${encodeURIComponent(packageName)}/latest`, {
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? (await res.json()).version : null;
  } catch {
    return null;
  }
}

const STATE = '.reversa/state.json';
const MANIFEST = '.reversa/_config/files-manifest.json';

async function chooseRecoveryHooks(root, state, engines, inquirer, writes, selection) {
  const choices = recoveryHookChoices(engines.filter(({ id }) => selection[id]?.mode === 'standalone'), state.recovery_hooks);
  const current = choices.filter(choice => choice.checked).map(choice => choice.value);
  const retained = Object.keys(selection).filter(id => {
    const record = state.recovery_hooks?.[id];
    if (!record || selection[id].mode === 'invalid' || recoveryRegistrationIssue(root, id, record)) return false;
    try {
      verifyRecoveryHookFiles(root, [id], writes);
      return true;
    } catch {
      console.log(`  ${id}: keeping local handler; migration pending.`);
      return false;
    }
  });
  const build = (enable, disable) => {
    const retain = retained.filter(id => !enable.includes(id) && !disable.includes(id));
    const plan = planRecoveryHooks(root, state, { enable, disable, retain });
    verifyRecoveryHookFiles(root, plan.verify, writes);
    return { enable, plan };
  };
  if (!choices.length) return build([], []);
  const repairs = new Map();
  for (const choice of choices.slice()) {
    if (!choice.checked) continue;
    const issue = recoveryRegistrationIssue(root, choice.value, state.recovery_hooks[choice.value]);
    if (!issue) continue;
    const repair = `repair:${choice.value}`;
    repairs.set(repair, choice.value);
    choices.push({ name: `Repair ${choice.name} (${issue})`, value: repair });
  }
  let recovery;
  await inquirer.prompt([{
    prefix: ORANGE_PREFIX,
    type: 'checkbox',
    name: 'recovery_hooks',
    message: '\nWhich engines should use Reversa-managed recovery hooks? Keep the current selection to leave hooks unchanged.',
    choices,
    loop: false,
    validate(selected) {
      const enable = selected.filter(id => !current.includes(id) && !repairs.has(id));
      const disable = current.filter(id => !selected.includes(id));
      for (const [repair, id] of repairs) {
        if (!selected.includes(repair)) continue;
        if (disable.includes(id)) return 'Keep the engine selected to repair its hooks, or clear both choices to disable them.';
        enable.push(id);
      }
      try {
        recovery = build(enable, disable);
        return true;
      } catch (err) {
        return `${err.message} Adjust the selection to continue the update.`;
      }
    },
  }]);
  return recovery;
}

function validateUpdateOptions(args) {
  const seen = new Set();
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    const flag = arg.split('=', 1)[0];
    if (seen.has(flag)) throw new Error(`Repeated update option: ${flag}.`);
    seen.add(flag);
    if (arg === '--lang' || arg === '--role') i++;
    else if (!['--copy', '--symlink', '--keep-edits', '--impeccable'].includes(arg)
      && !/^(--lang|--role|--impeccable)=/.test(arg)) throw new Error(`Unknown update option: ${arg}.`);
  }
  requestedRole(args);
}

export default async function update(args = []) {
  let applyingWriter;
  let outcome;
  try {
    outcome = await runUpdate(args, writer => { applyingWriter = writer; });
  } catch (error) {
    if (process.env.REVERSA_DEBUG) console.error(error.stack);
    outcome = { reason: error.message, incomplete: Boolean(applyingWriter),
      backupPath: applyingWriter?.backupArchive ?? applyingWriter?.backupDir };
  }
  if (outcome.reason) {
    process.exitCode = 1;
    const recovery = outcome.incomplete
      ? ` ${outcome.backupPath ? `Backup: ${outcome.backupPath}.` : `No backup was saved in ${UPDATE_BACKUPS}/.`}` : '';
    console.log(`  ${outcome.incomplete ? 'Update incomplete' : 'Update wrote nothing'}: ${outcome.reason}${recovery}`);
  } else if (outcome.policyOnly) {
    console.log(`  Updated Impeccable policy from ${outcome.previousPolicy} to ${outcome.policy} (Reversa stays at ${outcome.to}).`);
  } else if (outcome.from === outcome.to) {
    console.log(`  Refreshed the Reversa ${outcome.to} installation.`);
  } else {
    console.log(`  Updated Reversa from ${outcome.from} to ${outcome.to}.`);
  }
}

async function runUpdate(args, beginApply) {
  const { default: chalk } = await import('chalk');
  const { default: ora } = await import('ora');
  const { default: semver } = await import('semver');
  const { name, version, upstreamName } = getPackageInfo();
  const projectRoot = resolve(process.cwd());
  validateUpdateOptions(args);

  console.log(chalk.bold('\n  Reversa: Update\n'));
  for (const rel of [STATE, MANIFEST, ...RECORD_PATHS]) {
    const type = pathState(projectRoot, rel);
    if (type !== 'file' && type !== 'missing') return { reason: `${rel} is not a regular file.` };
  }
  const preview = idlePreview(projectRoot, chalk);
  if (!preview) return { reason: 'the checkout is not idle or its state is invalid; see above.' };
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) return { reason: `Reversa is not installed here. Run npx ${name} install.` };
  const { state, version: installedVersion } = existing;
  const mode = resolveSkillsMode(args, state);
  const lang = resolveSkillsLanguage(args, state);
  const previousLang = resolveSkillsLanguage([], state);
  const role = roleOf(state);
  if (!semver.valid(installedVersion) || semver.gt(installedVersion, version)) {
    return { reason: `Cannot update v${installedVersion} using ${name}@${version}. Run npx ${name}@latest update.` };
  }
  const installedEngines = ENGINES.filter(engine => state.engines?.includes(engine.id));
  const layout = resolveSkillLayout(projectRoot, installedEngines);
  const choice = resolveImpeccablePolicy(args, state);
  const impeccableBefore = installedImpeccableVersion(projectRoot, layout.canonical);
  const previousPolicy = state.impeccable_policy ?? 'bundled';
  const keepImpeccable = choice !== 'bundled';
  if (keepImpeccable && choice !== 'skip' && choice !== impeccableBefore) {
    return { reason: `Impeccable pin ${choice} does not match the installed version (${impeccableBefore ?? 'not found'}).` };
  }

  const interactive = process.stdin.isTTY;
  let latest;
  if (interactive) {
    const spinner = ora({ text: 'Checking npm for newer releases...', color: 'cyan' }).start();
    latest = await fetchLatestVersion(name);
    spinner.stop();
  }
  console.log(`  Installed: ${state.package_name ?? upstreamName}@${installedVersion}`);
  console.log(`  Update source: ${name}@${version} (running package)`);
  console.log(installedVersion === version
    ? `  Version: ${version} (same version: files that differ from the bundle are brought back in line)`
    : `  Version: ${installedVersion} → ${version}`);
  console.log(lang === previousLang
    ? `  Skills language: ${languageName(lang)}`
    : `  Skills language: ${languageName(previousLang)} → ${languageName(lang)} `);
  if (role === SATELLITE) console.log(`  Role: ${role}`);
  if (semver.valid(latest) && semver.gt(latest, version)) {
    console.log(`  A newer bundle is available: npx ${name}@${latest} update`);
  }

  const manifest = loadManifest(projectRoot);
  const oldManifest = JSON.stringify(manifest);
  const oldState = JSON.stringify(state);
  const manifestBaseline = pathState(projectRoot, MANIFEST) === 'file' ? hashFile(join(projectRoot, MANIFEST)) : undefined;
  const index = indexManifest(manifest);
  const allAgents = listAllAgents().filter(id => !keepImpeccable || id !== IMPECCABLE_AGENT_ID
    || pathState(projectRoot, `${layout.canonical}/${id}/SKILL.md`) === 'file');
  const updateAgents = keepImpeccable ? allAgents.filter(id => id !== IMPECCABLE_AGENT_ID) : allAgents;
  const keepEdits = args.includes('--keep-edits');
  const writer = new Writer(projectRoot, { lang, keepEdits });
  const plan = { writes: [], kept: [], removals: [], adopted: [] };
  const add = part => {
    for (const key of Object.keys(plan)) plan[key].push(...(part[key] ?? []));
  };
  const root = layout.canonical;
  const installed = new Map(updateAgents.map(agent => [agent, new Map()]));
  for (const [rel, entry] of index) {
    if (rel === root || !isUnder(rel, root) || !isSafeRel(rel)) continue;
    const agent = rel.slice(root.length + 1).split('/', 1)[0];
    if (keepImpeccable && agent === IMPECCABLE_AGENT_ID) continue;
    if (!installed.has(agent)) installed.set(agent, new Map());
    installed.get(agent).set(rel, entry);
  }
  for (const [agent, files] of installed) add(writer.planSkill(agent, root, files));
  const mirrors = planMirrors(projectRoot, installedEngines, updateAgents, state, index, mode, layout, { keepEdits });
  add(planImpeccableAgents(projectRoot, installedEngines, updateAgents, state, index, { report: false, keepEdits }));
  // A satellite gets no hub files (R3, R5).
  if (role !== SATELLITE) add(writer.planForwardAssets(index));
  add(planHubAssets(projectRoot, role));
  add(writer.planPolicyAssets(index));
  const options = { outputFolder: state.output_folder, forwardFolder: state.forward_folder, role };
  const targets = entryTargets(installedEngines);
  const configured = new Set(targets.map(target => target.file));
  for (const target of entryTargets(ENGINES)) {
    const rel = target.file;
    if (configured.has(rel) || target.kind !== 'block' || pathState(projectRoot, rel) !== 'file') continue;
    if (findBlock(readFileSync(join(projectRoot, rel), 'utf8')).status !== 'none') targets.push(target);
  }
  add(writer.planEntryTargets(targets, options, index, state.entry_blocks ?? {}));
  add(writer.planGitignore());
  const records = planInstallationRecords(projectRoot, { ...state, version, agents: allAgents }, index);
  const targetPaths = new Set(targets.map(target => target.file));
  const label = choice === 'skip' ? 'skipped' : keepImpeccable ? 'pinned' : 'bundled';
  if (keepImpeccable) console.log(`  Impeccable: ${label} (${impeccableBefore ? `v${impeccableBefore} retained` : 'no recorded version'})`);

  const inquirer = interactive ? (await import('inquirer')).default : null;
  if (interactive) applyOrangeTheme();
  const selection = role === SATELLITE ? {} : recoverySelection(recoveryEngines.filter(id => state.engines?.includes(id)));
  for (const [id, { mode }] of Object.entries(selection)) {
    if (mode === 'invalid') console.log(`  ${id}: invalid selector; migration pending.`);
    if (mode === 'global' && id === 'omp') console.log('  omp: global selected, no global OMP runner proven.');
    if ((mode === 'global' || mode === 'off') && (state.recovery_hooks?.[id] || hasRecoveryRegistration(projectRoot, id))) {
      try { verifyRecoveryHookFiles(projectRoot, [id], plan.writes); }
      catch (err) { return { reason: `${err.message} The existing recovery route may still be active.` }; }
    }
  }
  const recovery = interactive && role !== SATELLITE
    ? await chooseRecoveryHooks(projectRoot, state, installedEngines, inquirer, plan.writes, selection)
    : null;

  const LABELS = { restore: 'Restore', new: 'Add', migrate: 'Migrate', refresh: 'Refresh', replace: 'Replace' };
  for (const { rel, reason } of plan.kept) {
    if (targetPaths.has(rel) && reason === 'already current') continue;
    console.log(chalk.yellow(reason === 'edited block'
      ? `  Keep ${rel} (edited block; proposal in .reversa/_config/entry-blocks/)`
      : `  Keep ${rel} (${reason})`));
  }
  for (const { rel, reason } of [...plan.writes, ...records.writes]) console.log(`  ${LABELS[reason] ?? 'Refresh'} ${rel}${reason === 'replace' ? ' (differs from the bundle; a backup is offered)' : ''}`);
  for (const { rel, legacy } of plan.removals) console.log(`  Remove ${legacy ? '' : 'obsolete '}${rel}`);
  const policyChanges = previousPolicy !== choice;
  if (policyChanges) console.log(`  Change Impeccable policy from ${previousPolicy} to ${choice} in ${STATE}.`);
  console.log(`  ${plan.writes.length + records.writes.length + Number(policyChanges)} file(s) to write; ${plan.removals.length} to remove.`);
  previewMirrors(mirrors);
  if (recovery) {
    for (const warning of recovery.plan.warnings) console.log(chalk.yellow(`  ${warning}`));
    for (const id of recovery.plan.verify) {
      if (state.recovery_hooks?.[id]?.selector_version !== 1 || recovery.enable.includes(id)) {
        console.log(`  Verify ${id} recovery registration and record selector compatibility.`);
      }
    }
    for (const { rel, enabling } of recovery.plan.operations) {
      console.log(`  ${enabling ? 'Enable' : 'Disable'} Reversa recovery hooks in ${rel}`);
    }
  }
  if (!interactive) return { reason: 'confirmation requires an interactive terminal. Run the update again and answer the prompts.' };

  const { confirm } = await inquirer.prompt([{
    prefix: ORANGE_PREFIX,
    type: 'confirm',
    name: 'confirm',
    message: `\nApply ${name}@${version} to this installation?`,
    default: state.package_name === name,
  }]);
  if (!confirm) return { reason: 'confirmation declined.' };
  // Same question as uninstall: every replaced file can be copied first.
  const replacing = plan.writes.some(write => write.backup) || mirrors.operations.some(op => op.verb === 'Refresh');
  if (replacing) {
    const { backup } = await inquirer.prompt([{
      prefix: ORANGE_PREFIX,
      type: 'confirm',
      name: 'backup',
      message: '\nSave a backup copy of the replaced files first?',
      default: true,
    }]);
    writer.backup = backup;
  }
  let outcome;
  if (!await applyWhenIdle(projectRoot, preview, chalk, () => {
    verifySkillLayout(projectRoot, installedEngines, layout);
    if (!matchesBaseline(projectRoot, MANIFEST, manifestBaseline)
      || records.writes.some(({ rel, baseline }) => !matchesBaseline(projectRoot, rel, baseline))) {
      outcome = { reason: 'installation records changed since preview; run the update again.' };
      return;
    }
    if (keepImpeccable && installedImpeccableVersion(projectRoot, root) !== impeccableBefore) {
      outcome = { reason: 'Impeccable changed since preview; run the update again.' };
      return;
    }
    verifyRecoverySelection(selection);
    if (recovery) {
      verifyRecoveryHookFiles(projectRoot, recovery.plan.verify, plan.writes);
      verifyRecoveryHookPlan(projectRoot, recovery.plan);
    }

    beginApply(writer);
    const applied = writer.applyPlan(plan, index);
    for (const [rel, block] of Object.entries(writer.entryBlocks)) {
      if (block.mode === 'skipped' && index.has(rel)) delete manifest[index.get(rel).key];
    }
    if (index.has('.gitignore')) delete manifest[index.get('.gitignore').key];
    recordChanges(projectRoot, manifest, writer, applied);
    const { counts, links, refreshed } = applyMirrors(projectRoot, mirrors, manifest, writer);
    describeSkillLayout(mode, counts);
    let failed = counts.failed > 0 || updateAgents.some(id => pathState(projectRoot, `${root}/${id}/SKILL.md`) !== 'file');
    const written = new Set(applied.written.map(({ rel }) => rel));
    const decisions = new Map(plan.kept.map(item => [item.rel, item]));
    for (const { file } of targets) {
      const decision = decisions.get(file);
      if (written.has(file)) console.log(`  Updated ${file}`);
      else if (decision?.unchanged) console.log(`  Unchanged ${file} (${decision.reason})`);
      else console.log(`  Skipped ${file} (${decision?.reason ?? 'could not apply the preview'})`);
      if (!decision && !written.has(file)) failed = true;
    }

    let recordsWritten = 0;
    if (!failed) {
      const result = writer.applyPlan(records, index);
      recordsWritten = result.written.length;
      failed = recordsWritten !== records.writes.length || result.adopted.length !== records.adopted.length;
      recordChanges(projectRoot, manifest, writer, result);
    }
    state.skill_links = links;
    if (!failed) {
      state.skills_mode = mode;
      state.skills_language = lang;
      state.agents = allAgents;
      state.package_name = name;
      state.version = version;
      if (keepImpeccable) state.impeccable_policy = choice;
      else delete state.impeccable_policy;
    }
    const preserved = (state.created_files ?? []).filter(rel => rel !== '.gitignore' && writer.entryBlocks[rel]?.mode !== 'skipped');
    state.created_files = [...new Set([...preserved, ...writer.createdFiles])];
    state.entry_blocks = { ...(state.entry_blocks ?? {}), ...writer.entryBlocks };
    const manifestChanged = manifestBaseline === undefined || JSON.stringify(manifest) !== oldManifest;
    const previousState = JSON.parse(oldState);
    const stateChanged = JSON.stringify(state) !== oldState;
    if (manifestChanged) saveManifest(projectRoot, manifest);
    if (stateChanged) writeFileSync(join(projectRoot, STATE), JSON.stringify(state, null, 2), 'utf8');
    const archive = writer.finalizeBackup();
    if (archive) console.log(`  ${writer.replaced} replaced file(s) were saved in ${archive}. Use --keep-edits to keep local versions.`);
    else if (writer.backupDir) console.log(`  Backup copies remain in ${writer.backupDir}; no archive was written.`);
    else if (writer.replaced > 0) console.log(`  ${writer.replaced} file(s) replaced without a backup.`);
    let hookChanged = false;
    if (!failed && recovery) {
      verifyRecoverySelection(selection);
      hookChanged = applyRecoveryHooks(projectRoot, recovery.plan, state);
      if (hookChanged) console.log('  Recovery hook settings updated. Restart the affected engines.');
      if (recovery.enable.length) console.log(`  ${recoveryLocalNotice}`);
      if (recovery.enable.includes('codex')) console.log('  Review and trust the exact hook definitions in Codex /hooks.');
    }
    const fileChanges = applied.written.length + applied.removed.length + counts.linked + counts.copied + refreshed
      + recordsWritten + Number(manifestChanged);
    if (failed) outcome = { reason: 'resolve the files that could not be applied above.',
      incomplete: fileChanges > 0 || stateChanged, backupPath: archive ?? writer.backupDir };
    else if (!fileChanges && !stateChanged && !hookChanged) outcome = { reason: 'no changes were needed under the selected update policy.' };
    else {
      const policyOnly = !fileChanges && !hookChanged && previousPolicy !== choice
        && JSON.stringify({ ...previousState, impeccable_policy: undefined }) === JSON.stringify({ ...state, impeccable_policy: undefined });
      outcome = { from: installedVersion, to: version, policyOnly, previousPolicy, policy: choice };
    }
  })) return { reason: 'the checkout changed or is no longer idle; see above and run the update again.' };
  if (outcome.reason) return outcome;

  if (!keepImpeccable && allAgents.includes(IMPECCABLE_AGENT_ID)) {
    const installed = installedImpeccableVersion(projectRoot, root);
    console.log(`  Impeccable: ${installed ? `v${installed} installed` : 'no recorded installed version'}`);
    const hasSlashEngine = installedEngines.some(e => !['codex', 'hermes', 'omp'].includes(e.id));
    renderImpeccableNotice(chalk, { hasSlashEngine }).forEach(line => console.log(line));
  }
  return outcome;
}
