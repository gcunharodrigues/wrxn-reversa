// `role set satellite|standalone`: changes the repository role of an existing installation (R6).
import { writeFileSync } from 'fs';
import { join, resolve } from 'path';
import { checkExistingInstallation } from '../installer/validator.js';
import { ENGINES, entryTargets } from '../installer/detector.js';
import { Writer } from '../installer/writer.js';
import { indexManifest, loadManifest, saveManifest } from '../installer/manifest.js';
import { pathState } from '../installer/reconcile.js';
import { recordChanges } from '../installer/skill-layout.js';
import { applyWhenIdle, idlePreview } from '../installer/checkout-guard.js';
import { applyOrangeTheme, ORANGE_PREFIX } from '../installer/orange-prompts.js';
import { resolveSkillsLanguage } from '../installer/locale.js';
import { ROLES, SATELLITE, STANDALONE, flowStateReasons, roleOf } from '../installer/role.js';
import { getPackageInfo } from '../utils/package-info.js';

const STATE = '.reversa/state.json';
// Hub files that a repository keeps when it becomes a satellite: project configuration or unused templates.
const HUB_FILES = ['.reversa/plan.md', '.reversa/hooks.yml', '.reversa/setup.json', '.reversa/config.toml',
  '.reversa/config.user.toml', '.reversa/templates'];

export default async function role(args = []) {
  const [verb, target] = args;
  if (args.length !== 2 || verb !== 'set' || !ROLES.includes(target)) {
    throw new Error('Usage: role set satellite|standalone');
  }
  const { default: chalk } = await import('chalk');
  const projectRoot = resolve(process.cwd());
  console.log(chalk.bold('\n  Reversa: Role\n'));

  const existing = checkExistingInstallation(projectRoot);
  if (!existing.installed) {
    console.log(chalk.yellow('  Reversa is not installed in this directory.'));
    console.log(`  Run npx ${getPackageInfo().name} install to install.\n`);
    return;
  }
  const preview = idlePreview(projectRoot, chalk);
  if (!preview) return;
  const { state } = existing;
  const current = roleOf(state);
  if (current === target) {
    console.log(`  This repository is already ${target}.\n`);
    return;
  }

  if (target === SATELLITE) {
    const reasons = flowStateReasons(projectRoot, state);
    if (reasons.length > 0) {
      console.log(chalk.yellow(`  Cannot make this repository a satellite: it has flow state (${reasons.join(', ')}).`));
      console.log('  Move its specs and flow state to the hub first, or keep it standalone.\n');
      process.exitCode = 1;
      return;
    }
  } else {
    const { default: inquirer } = await import('inquirer');
    applyOrangeTheme();
    const { keepRole } = await inquirer.prompt([{
      prefix: ORANGE_PREFIX,
      type: 'list',
      name: 'keepRole',
      message: '\nMake this satellite a standalone installation? It gets the routing card, specs, and flows of its own.\n',
      loop: false,
      default: 'keep',
      choices: [
        { name: 'Keep it as a satellite (recommended)', value: 'keep' },
        { name: 'Make it standalone', value: 'switch' },
      ],
    }]);
    if (keepRole !== 'switch') {
      console.log(chalk.gray('\n  Kept as a satellite.\n'));
      return;
    }
  }

  // The card follows the role: the worker card in a satellite, the routing card otherwise.
  const answers = {
    project_name: state.project ?? '', user_name: state.user_name ?? '',
    chat_language: state.chat_language, doc_language: state.doc_language,
    output_folder: state.output_folder ?? '_reversa_sdd', answer_mode: state.answer_mode ?? 'chat',
    engines: state.engines ?? [], agents: state.agents ?? [],
  };
  const manifest = loadManifest(projectRoot);
  const index = indexManifest(manifest);
  const writer = new Writer(projectRoot, { lang: resolveSkillsLanguage([], state) });
  const engines = ENGINES.filter(engine => state.engines?.includes(engine.id));
  const options = { outputFolder: answers.output_folder, forwardFolder: state.forward_folder, role: target };
  const plan = writer.planEntryTargets(entryTargets(engines), options, index, state.entry_blocks ?? {});
  for (const { rel } of plan.writes) console.log(`  Refresh ${rel}`);
  for (const { rel, reason } of plan.kept) console.log(chalk.yellow(`  Keep ${rel} (${reason})`));

  await applyWhenIdle(projectRoot, preview, chalk, () => {
    const applied = writer.applyPlan(plan, index);
    if (target === STANDALONE) {
      writer.writeStandaloneFiles(answers, state.version);
      state.output_folder = answers.output_folder;
      state.answer_mode = answers.answer_mode;
      delete state.role;
      const { coordinator } = state;
      if (coordinator?.path) {
        console.log(chalk.yellow(`  This repository was registered in the hub ${coordinator.path}: run \`repo remove ${coordinator['repository-id']}\` in the hub.`));
      }
      delete state.coordinator;
    } else {
      state.role = SATELLITE;
      for (const rel of HUB_FILES) {
        if (pathState(projectRoot, rel) !== 'missing') console.log(chalk.gray(`  Kept ${rel} (not used by a satellite)`));
      }
    }
    recordChanges(projectRoot, manifest, writer, applied);
    saveManifest(projectRoot, manifest);
    state.created_files = [...new Set([...(state.created_files ?? []), ...writer.createdFiles])];
    state.entry_blocks = { ...(state.entry_blocks ?? {}), ...writer.entryBlocks };
    writeFileSync(join(projectRoot, STATE), JSON.stringify(state, null, 2), 'utf8');
    const archive = writer.finalizeBackup();
    if (archive) console.log(`  ${writer.replaced} edited Reversa block(s) were replaced. Previous versions: ${archive}`);
    console.log(chalk.hex('#ffa203')(`  This repository is now ${target}.\n`));
  });
}
