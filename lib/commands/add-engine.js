import { resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { detectEngines, ENGINES, entryTargets } from '../installer/detector.js';
import { Writer } from '../installer/writer.js';
import { planImpeccableAgents } from '../installer/impeccable-agents.js';
import { IMPECCABLE_AGENT_ID, resolveImpeccablePolicy } from '../installer/bundled.js';
import { planInstallationRecords } from '../installer/installation-records.js';
import { loadManifest, saveManifest, indexManifest } from '../installer/manifest.js';
import { applyOrangeTheme, ORANGE_PREFIX } from '../installer/orange-prompts.js';
import { getPackageInfo } from '../utils/package-info.js';
import { applyWhenIdle, idlePreview } from '../installer/checkout-guard.js';
import { resolveSkillsLanguage } from '../installer/locale.js';
import { roleOf } from '../installer/role.js';
import { applyMirrors, describeSkillLayout, planMirrors, previewMirrors, recordChanges, resolveSkillLayout, resolveSkillsMode, verifySkillLayout } from '../installer/skill-layout.js';

export default async function addEngine(args = []) {
  const { default: chalk } = await import('chalk');
  const { default: inquirer } = await import('inquirer');
  applyOrangeTheme();

  const projectRoot = resolve(process.cwd());

  console.log(chalk.bold('\n  Reversa: Add Engine\n'));

  const preview = idlePreview(projectRoot, chalk);
  if (!preview) return;
  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.yellow('  Reversa is not installed in this directory.'));
    console.log(`  Run npx ${getPackageInfo().name} install to install.\n`);
    return;
  }

  const state = existing.state;

  // Validate required fields
  if (!Array.isArray(state.agents) || state.agents.length === 0) {
    console.log(chalk.red('  state.json has no registered agents.'));
    console.log(`  Run npx ${getPackageInfo().name} install first.\n`);
    return;
  }

  // An invalid role stops the command before any change.
  roleOf(state);
  const installedEngineIds = new Set(state.engines ?? []);
  const installedAgents = resolveImpeccablePolicy([], state) === 'bundled' ? state.agents
    : state.agents.filter(id => id !== IMPECCABLE_AGENT_ID);

  const allEngines = detectEngines(projectRoot);
  const notInstalled = allEngines.filter(e => !installedEngineIds.has(e.id));

  if (notInstalled.length === 0) {
    console.log(chalk.hex('#ffa203')('  All detected engines are already configured.\n'));
    return;
  }

  const choices = notInstalled.map(e => ({
    name: `${e.name}${e.star ? ' ⭐' : ''}${e.detected ? chalk.gray(' (detected)') : ''}`,
    value: e.id,
    checked: e.detected,
  }));

  const { selected } = await inquirer.prompt([{
    prefix: ORANGE_PREFIX,
    type: 'checkbox',
    name: 'selected',
    message: '\nSelect engines to add:\n\n',
    choices,
    validate: (v) => v.length > 0 || 'Select at least one engine.',
  }]);

  const selectedEngines = ENGINES.filter(e => selected.includes(e.id));
  const mode = resolveSkillsMode([], state);
  const keepEdits = args.includes('--keep-edits');
  const manifest = loadManifest(projectRoot);
  const index = indexManifest(manifest);
  const layout = resolveSkillLayout(projectRoot, selectedEngines);
  const mirrors = planMirrors(projectRoot, selectedEngines, installedAgents, state, index, mode, layout, { keepEdits });
  const native = planImpeccableAgents(projectRoot, selectedEngines, installedAgents, state, index);
  previewMirrors(mirrors);
  await applyWhenIdle(projectRoot, preview, chalk, async () => {
    verifySkillLayout(projectRoot, selectedEngines, layout);
    const writer = new Writer(projectRoot, { lang: resolveSkillsLanguage([], state), keepEdits });
    const refreshed = writer.refreshSkills(writer.installSkills(installedAgents, layout.canonical), layout.canonical, index);
    writer.applyPlan(native, index);

    for (const target of entryTargets(selectedEngines)) {
      await writer.installEntryTarget(target, {
        outputFolder: state.output_folder,
        forwardFolder: state.forward_folder,
        role: roleOf(state),
      }, state.entry_blocks ?? {});
    }
    recordChanges(projectRoot, manifest, writer, { written: refreshed.written, removed: refreshed.removed });
    const { counts, links } = applyMirrors(projectRoot, mirrors, manifest, writer);
    const failed = counts.failed > 0;
    const fields = { skill_links: links };
    if (!failed) {
      fields.engines = [...new Set([...(state.engines ?? []), ...selected])];
      fields.skills_mode = mode;
      const records = planInstallationRecords(projectRoot, { ...state, ...fields }, index);
      writer.applyPlan(records, index);
      recordChanges(projectRoot, manifest, writer);
    }
    writer.saveCreatedFiles(fields);
    saveManifest(projectRoot, manifest);
    describeSkillLayout(mode, counts);
    const archive = writer.finalizeBackup();
    if (archive) console.log(`  ${writer.replaced} existing skill file(s) differed from the bundle and were replaced. Previous versions: ${archive}`);
    if (failed) {
      console.log(chalk.yellow('  Not all engines were added. Resolve the skill errors above.'));
      process.exitCode = 1;
      return;
    }

    console.log(chalk.bold(`\n  ${selected.length} engine(s) added successfully.\n`));
  });
}
