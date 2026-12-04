import { writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { loadManifest, saveManifest, indexManifest, isUnder } from '../installer/manifest.js';
import { isSafeRel, pathState } from '../installer/reconcile.js';
import { Writer } from '../installer/writer.js';
import { ENGINES, entryTargets } from '../installer/detector.js';
import { listAllAgents } from '../installer/prompts.js';
import { renderImpeccableNotice, IMPECCABLE_AGENT_ID } from '../installer/bundled.js';
import { planImpeccableAgents } from '../installer/impeccable-agents.js';
import { applyOrangeTheme, ORANGE_PREFIX } from '../installer/orange-prompts.js';
import { getPackageInfo } from '../utils/package-info.js';
import { applyWhenIdle, idlePreview } from '../installer/checkout-guard.js';
import { languageName, resolveSkillsLanguage } from '../installer/locale.js';
import { SATELLITE, planHubAssets, roleOf } from '../installer/role.js';
import { applyMirrors, describeSkillLayout, planMirrors, previewMirrors, recordChanges, resolveSkillLayout, resolveSkillsMode, verifySkillLayout } from '../installer/skill-layout.js';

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
const VERSION = '.reversa/version';
const MANIFEST = '.reversa/_config/files-manifest.json';

export default async function update(args = []) {
  const { default: chalk } = await import('chalk');
  const { default: ora } = await import('ora');
  const { default: semver } = await import('semver');
  const { name, version, upstreamName } = getPackageInfo();
  const projectRoot = resolve(process.cwd());

  console.log(chalk.bold('\n  Reversa: Update\n'));
  for (const rel of [STATE, VERSION, MANIFEST]) {
    const type = pathState(projectRoot, rel);
    if (type !== 'file' && type !== 'missing') {
      console.log(chalk.red(`  Cannot update: ${rel} is not a regular file.`));
      return;
    }
  }
  const preview = idlePreview(projectRoot, chalk);
  if (!preview) return;
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.yellow('  Reversa is not installed in this directory.'));
    console.log(`  Run npx ${name} install to install.\n`);
    return;
  }
  const { state, version: installedVersion } = existing;
  const mode = resolveSkillsMode(args, state);
  const lang = resolveSkillsLanguage(args, state);
  const previousLang = resolveSkillsLanguage([], state);
  const role = roleOf(state);
  if (!semver.valid(installedVersion) || semver.gt(installedVersion, version)) {
    console.log(chalk.yellow(`  Cannot update v${installedVersion} using ${name}@${version}.`));
    console.log(`  Run npx ${name}@latest update, or uninstall and then install.\n`);
    process.exitCode = 1;
    return;
  }
  const installedEngines = ENGINES.filter(engine => state.engines?.includes(engine.id));
  const layout = resolveSkillLayout(projectRoot, installedEngines);

  const spinner = ora({ text: 'Checking npm for newer releases...', color: 'cyan' }).start();
  const latest = await fetchLatestVersion(name);
  spinner.stop();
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
  const index = indexManifest(manifest);
  const allAgents = listAllAgents();
  const keepEdits = args.includes('--keep-edits');
  const writer = new Writer(projectRoot, { lang, keepEdits });
  const plan = { writes: [], kept: [], removals: [], adopted: [] };
  const add = part => {
    for (const key of Object.keys(plan)) plan[key].push(...(part[key] ?? []));
  };
  const root = layout.canonical;
  const installed = new Map(allAgents.map(agent => [agent, new Map()]));
  for (const [rel, entry] of index) {
    if (rel === root || !isUnder(rel, root) || !isSafeRel(rel)) continue;
    const agent = rel.slice(root.length + 1).split('/', 1)[0];
    if (!installed.has(agent)) installed.set(agent, new Map());
    installed.get(agent).set(rel, entry);
  }
  for (const [agent, files] of installed) add(writer.planSkill(agent, root, files));
  const mirrors = planMirrors(projectRoot, installedEngines, allAgents, state, index, mode, layout, { keepEdits });
  add(planImpeccableAgents(projectRoot, installedEngines, allAgents, state, index, { report: false, keepEdits }));
  // A satellite gets no hub files (R3, R5).
  if (role !== SATELLITE) add(writer.planForwardAssets(index));
  add(planHubAssets(projectRoot, role));
  add(writer.planPolicyAssets(index));
  const options = { outputFolder: state.output_folder, forwardFolder: state.forward_folder, role };
  add(writer.planEntryTargets(entryTargets(installedEngines), options, index, state.entry_blocks ?? {}));

  const LABELS = { restore: 'Restore', new: 'Add', migrate: 'Migrate', refresh: 'Refresh', replace: 'Replace' };
  for (const { rel, reason } of plan.kept) {
    console.log(chalk.yellow(reason === 'edited block'
      ? `  Keep ${rel} (edited block; proposal in .reversa/_config/entry-blocks/)`
      : `  Keep ${rel} (${reason})`));
  }
  for (const { rel, reason } of plan.writes) console.log(`  ${LABELS[reason] ?? 'Refresh'} ${rel}${reason === 'replace' ? ' (differs from the bundle; a backup is offered)' : ''}`);
  for (const { rel, legacy } of plan.removals) console.log(`  Remove ${legacy ? '' : 'obsolete '}${rel}`);
  console.log(`  ${plan.writes.length} file(s) to write; ${plan.removals.length} to remove.`);
  previewMirrors(mirrors);

  const { default: inquirer } = await import('inquirer');
  applyOrangeTheme();
  const { confirm } = await inquirer.prompt([{
    prefix: ORANGE_PREFIX,
    type: 'confirm',
    name: 'confirm',
    message: `\nApply ${name}@${version} to this installation?`,
    default: state.package_name === name,
  }]);
  if (!confirm) {
    console.log(chalk.gray('\n  Update cancelled.\n'));
    return;
  }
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
  let failed = false;
  if (!await applyWhenIdle(projectRoot, preview, chalk, () => {
    verifySkillLayout(projectRoot, installedEngines, layout);
    for (const rel of [STATE, VERSION, MANIFEST]) {
      const type = pathState(projectRoot, rel);
      if (type !== 'file' && type !== 'missing') {
        console.log(chalk.red(`  Cannot update: ${rel} changed type since preview.`));
        failed = true;
        return;
      }
    }

    const applied = writer.applyPlan(plan, index);
    recordChanges(projectRoot, manifest, writer, applied);
    const { counts, links } = applyMirrors(projectRoot, mirrors, manifest, writer);
    describeSkillLayout(mode, counts);
    failed = counts.failed > 0 || allAgents.some(id => pathState(projectRoot, `${root}/${id}/SKILL.md`) !== 'file');
    state.skill_links = links;
    if (!failed) state.skills_mode = mode;
    state.skills_language = lang;
    saveManifest(projectRoot, manifest);
    state.agents = allAgents;
    state.package_name = name;
    state.version = version;
    state.created_files = [...new Set([...(state.created_files ?? []), ...writer.createdFiles])];
    state.entry_blocks = { ...(state.entry_blocks ?? {}), ...writer.entryBlocks };
    writeFileSync(join(projectRoot, VERSION), version, 'utf8');
    writeFileSync(join(projectRoot, STATE), JSON.stringify(state, null, 2), 'utf8');
    const { written, removed } = applied;
    const archive = writer.finalizeBackup();
    if (archive) console.log(`  ${writer.replaced} replaced file(s) were saved in ${archive}. Use --keep-edits to keep local versions.`);
    else if (writer.replaced > 0) console.log(`  ${writer.replaced} file(s) replaced without a backup.`);
    const status = failed ? 'Update incomplete. Resolve the skill errors above' : 'Update complete';
    console.log(chalk.hex('#ffa203')(`  ${status} (${written.length} written, ${removed.length} removed).\n`));
  })) return;
  if (failed) {
    process.exitCode = 1;
    return;
  }

  if (allAgents.includes(IMPECCABLE_AGENT_ID)) {
    const hasSlashEngine = installedEngines.some(e => !['codex', 'hermes', 'omp'].includes(e.id));
    renderImpeccableNotice(chalk, { hasSlashEngine }).forEach(line => console.log(line));
  }
}
