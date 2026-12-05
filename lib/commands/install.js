import { resolve } from 'path';
import { detectEngines, ENGINES, entryTargets } from '../installer/detector.js';
import { checkExistingInstallation } from '../installer/validator.js';
import { runInstallPrompts, MIGRATION_AGENT_IDS, TRANSLATOR_AGENT_IDS, FORWARD_AGENT_IDS, PRICING_AGENT_IDS, DOCS_AGENT_IDS, IDEATION_AGENT_IDS, NEW_PROJECT_AGENT_IDS, BUGS_AGENT_IDS, REFACTOR_AGENT_IDS, FRONTEND_AGENT_IDS } from '../installer/prompts.js';
import { Writer } from '../installer/writer.js';
import { renderImpeccableNotice } from '../installer/bundled.js';
import { planImpeccableAgents } from '../installer/impeccable-agents.js';
import { indexManifest, saveManifest } from '../installer/manifest.js';
import { clearTerminalForLogo, renderReversaLogo } from '../utils/banner.js';

import { getPackageInfo } from '../utils/package-info.js';
import { applyWhenIdle, idlePreview } from '../installer/checkout-guard.js';
import { UNINSTALL_BACKUPS, listBackups, readBackup, restoreBackup } from '../installer/backup.js';
import { languageName, requestedSkillsLanguage } from '../installer/locale.js';
import { SATELLITE, requestedRole, roleOf } from '../installer/role.js';
import { applyRecoveryHooks, planRecoveryHooks, recoveryEngines, recoveryLocalNotice, recoverySelection, verifyRecoveryHookPlan, verifyRecoverySelection } from '../installer/recovery-hooks.js';
import { applyMirrors, describeSkillLayout, planMirrors, previewMirrors, recordChanges, resolveSkillLayout, resolveSkillsMode, verifySkillLayout } from '../installer/skill-layout.js';

export default async function install(args = []) {
  const { default: chalk } = await import('chalk');
  const { default: ora } = await import('ora');

  const projectRoot = resolve(process.cwd());
  const { version } = getPackageInfo();

  clearTerminalForLogo();
  console.log(renderReversaLogo(chalk));
  console.log('');
  console.log(chalk.gray('AI-Powered Reverse Engineering Framework'));
  console.log('');
  console.log(chalk.bold('Installation'));
  console.log('');

  // Check existing installation
  const existing = checkExistingInstallation(projectRoot);
  // An existing installation is updated in place: same plan, same questions, whatever version it has.
  if (existing.installed) {
    const role = requestedRole(args);
    console.log(chalk.yellow(`  Reversa v${existing.version} is already installed in this project. Updating it to v${version}.`));
    console.log(chalk.gray(`  To add an engine, run npx ${getPackageInfo().name} add-engine.`));
    if (role && role !== roleOf(existing.state)) {
      console.log(chalk.yellow(`  This installation is ${roleOf(existing.state)}. To change it, run npx ${getPackageInfo().name} role set ${role}.`));
    }
    const { default: update } = await import('./update.js');
    return update(args);
  }
  const preview = idlePreview(projectRoot, chalk);
  if (!preview) return;
  const mode = resolveSkillsMode(args, preview.state);
  const requestedLanguage = requestedSkillsLanguage(args);
  const role = requestedRole(args);
  const keepEdits = args.includes('--keep-edits');

  // Detect engines
  const detectedEngines = detectEngines(projectRoot);
  const detected = detectedEngines.filter(e => e.detected).map(e => e.name).join(', ');
  if (detected) {
    console.log(chalk.gray(`Detected: ${detected}`));
    console.log('');
  }

  // Collect answers
  const selection = recoverySelection(recoveryEngines);
  const eligible = recoveryEngines.filter(engine => selection[engine].mode === 'standalone');
  let answers;
  try {
    answers = await runInstallPrompts(detectedEngines, { skillsLanguage: requestedLanguage, role, recoveryEligible: eligible });
  } catch (err) {
    if (err.isTtyError || err.message?.includes('cancel')) {
      console.log(chalk.gray('\n  Installation cancelled.\n'));
      return;
    }
    throw err;
  }

  const selectedEngines = ENGINES.filter(e => answers.engines.includes(e.id));
  const selectedRecovery = Object.fromEntries(selectedEngines.filter(e => selection[e.id]).map(e => [e.id, selection[e.id]]));
  const recovery = answers.role === SATELLITE ? [] : (answers.recovery_hooks ?? []).filter(engine => eligible.includes(engine));
  const hookPlan = recovery.length ? planRecoveryHooks(projectRoot, preview.state, { enable: recovery }) : null;
  if (answers.role !== SATELLITE) {
    for (const [engine, { mode }] of Object.entries(selectedRecovery)) {
      if (mode !== 'standalone') console.log(`  ${engine}: ${mode} selector; no project recovery activation.`);
      if (mode === 'invalid') console.log('  Check the selector path and permissions, including symlinked parent directories.');
    }
  }
  const manifest = {};
  const index = indexManifest(manifest);
  const layout = resolveSkillLayout(projectRoot, selectedEngines);
  const mirrors = planMirrors(projectRoot, selectedEngines, answers.agents, preview.state, index, mode, layout, { keepEdits });
  const native = planImpeccableAgents(projectRoot, selectedEngines, answers.agents, preview.state, index);
  previewMirrors(mirrors);
  let failed = false;
  if (!await applyWhenIdle(projectRoot, preview, chalk, async () => {
    if (hookPlan) verifyRecoverySelection(Object.fromEntries(recovery.map(id => [id, selection[id]])));
    if (hookPlan) verifyRecoveryHookPlan(projectRoot, hookPlan);
    verifySkillLayout(projectRoot, selectedEngines, layout);
    const writer = new Writer(projectRoot, { lang: answers.skills_language, keepEdits });

    const spinner = ora({ text: 'Installing agents...', color: 'cyan' }).start();

    try {
      // Skill folders that already existed are brought up to the bundle, never left half old.
      const present = writer.installSkills(answers.agents, layout.canonical);
      const refreshed = writer.refreshSkills(present, layout.canonical, index);
      writer.applyPlan(native, index);

      // Stop spinner before possible interactive conflict prompts
      spinner.stop();

      // Cartão de roteamento em cada destino (deduplica arquivos compartilhados)
      const records = {};
      for (const target of entryTargets(selectedEngines)) {
        await writer.installEntryTarget(target, {
          outputFolder: answers.output_folder,
          forwardFolder: answers.forward_folder,
          role: answers.role,
        }, records);
      }
      if (answers.engines.includes('aider')) {
        console.log('  Aider: add "read: CONVENTIONS.md" to .aider.conf.yml so Aider loads the Reversa card.');
      }

      spinner.start('Creating .reversa/ structure...');

      // Criar estrutura .reversa/
      writer.createReversaDir(answers, version);


      writer.applyPlan(writer.planGitignore(answers.git_strategy === 'gitignore' ? answers.output_folder : undefined), index);

      recordChanges(projectRoot, manifest, writer, { written: refreshed.written, removed: refreshed.removed });
      const { counts, links } = applyMirrors(projectRoot, mirrors, manifest, writer);
      failed = counts.failed > 0;
      describeSkillLayout(mode, counts);
      writer.saveCreatedFiles({ skill_links: links, ...(!failed && { skills_mode: mode }) });

      spinner.text = 'Generating manifest...';

      // Manifest com caminhos relativos, apenas arquivos (não diretórios)
      saveManifest(projectRoot, manifest);

      const archive = writer.finalizeBackup();
      if (archive) console.log(`  ${writer.replaced} existing skill file(s) differed from the bundle and were replaced. Previous versions: ${archive}`);
      if (failed) spinner.fail(chalk.red('Installation incomplete. Resolve the skill errors above.'));
      else spinner.succeed(chalk.hex('#ffa203')('Installation complete!'));
    } catch (err) {
      spinner.fail(chalk.red('Error during installation.'));
      throw err;
    }
  }, { create: true })) return;
  if (failed) {
    process.exitCode = 1;
    return;
  }

  // A backup left by an earlier uninstall can bring the user's files back.
  const latest = listBackups(projectRoot, UNINSTALL_BACKUPS).at(-1);
  if (latest) {
    const { default: inquirer } = await import('inquirer');
    const count = readBackup(projectRoot, latest).length;
    const { restore } = await inquirer.prompt([{
      prefix: '',
      type: 'list',
      name: 'restore',
      message: `\nA backup from an earlier uninstall exists: ${latest} (${count} file(s)). Restore from it?\n`,
      loop: false,
      default: 'none',
      choices: [
        { name: 'No: keep the new installation as it is', value: 'none' },
        { name: 'Yes: bring back only the files this installation does not have (your own files; nothing is overwritten)', value: 'missing' },
        { name: 'Yes: bring back everything, including files you had edited (they replace the new ones until the next update)', value: 'all' },
      ],
    }]);
    if (restore !== 'none') {
      const { restored, skipped } = restoreBackup(projectRoot, latest, restore);
      for (const rel of restored) console.log(`  Restore ${rel}`);
      console.log(`  ${restored.length} file(s) restored from ${latest}; ${skipped.length} left out.`);
    }
  }

  // Activate only after an optional restore, with a fresh idle checkout snapshot.
  if (recovery.length) {
    const hookPreview = idlePreview(projectRoot, chalk);
    if (!hookPreview || !await applyWhenIdle(projectRoot, hookPreview, chalk, () => {
      verifyRecoverySelection(Object.fromEntries(recovery.map(id => [id, selection[id]])));
      const restoredPlan = planRecoveryHooks(projectRoot, hookPreview.state, { enable: recovery });
      applyRecoveryHooks(projectRoot, restoredPlan, hookPreview.state);
    })) {
      process.exitCode = 1;
      return;
    }
    console.log('  Recovery hooks configured. Restart the selected engines.');
    console.log(`  ${recoveryLocalNotice}`);
    console.log('  Keep these project-local files out of Git, or stage unrelated edits separately.');
    if (recovery.includes('codex')) console.log('  Review and trust the exact hook definitions in Codex /hooks.');
  } else if (answers.role !== SATELLITE && (!Object.keys(selectedRecovery).length
    || Object.values(selectedRecovery).some(({ mode }) => mode === 'standalone'))) {
    console.log(`  Recovery hooks are off. To enable them later, run npx ${getPackageInfo().name} hooks enable.`);
  }

  // Resumo
  const engineNames = selectedEngines.map(e => e.name).join(', ');
  const migrationInstalled = answers.agents.filter(a => MIGRATION_AGENT_IDS.includes(a));
  const translatorsInstalled = answers.agents.filter(a => TRANSLATOR_AGENT_IDS.includes(a));
  const forwardInstalled = answers.agents.filter(a => FORWARD_AGENT_IDS.includes(a));
  const pricingInstalled = answers.agents.filter(a => PRICING_AGENT_IDS.includes(a));
  const docsInstalled = answers.agents.filter(a => DOCS_AGENT_IDS.includes(a));
  const ideationInstalled = answers.agents.filter(a => IDEATION_AGENT_IDS.includes(a));
  const newProjectInstalled = answers.agents.filter(a => NEW_PROJECT_AGENT_IDS.includes(a));
  const bugsInstalled = answers.agents.filter(a => BUGS_AGENT_IDS.includes(a));
  const refactorInstalled = answers.agents.filter(a => REFACTOR_AGENT_IDS.includes(a));
  const frontendInstalled = answers.agents.filter(a => FRONTEND_AGENT_IDS.includes(a));
  const discoveryInstalled = answers.agents.filter(a =>
    !MIGRATION_AGENT_IDS.includes(a) &&
    !TRANSLATOR_AGENT_IDS.includes(a) &&
    !FORWARD_AGENT_IDS.includes(a) &&
    !PRICING_AGENT_IDS.includes(a) &&
    !DOCS_AGENT_IDS.includes(a) &&
    !IDEATION_AGENT_IDS.includes(a) &&
    !NEW_PROJECT_AGENT_IDS.includes(a) &&
    !BUGS_AGENT_IDS.includes(a) &&
    !REFACTOR_AGENT_IDS.includes(a) &&
    !FRONTEND_AGENT_IDS.includes(a)
  );

  console.log('');
  console.log(chalk.bold('  Summary:'));
  console.log(`  ${chalk.cyan('Project:')}   ${answers.project_name}`);
  console.log(`  ${chalk.cyan('Engines:')}   ${engineNames}`);
  console.log(`  ${chalk.cyan('Version:')}   ${version}`);
  console.log(`  ${chalk.cyan('Skills:')}    ${languageName(answers.skills_language)}`);
  console.log(`  ${chalk.cyan('Role:')}      ${answers.role}`);
  console.log(chalk.gray('  The flows call a small helper to save progress. If your agent asks permission for commands, allow:'));
  console.log(chalk.gray(`    node ${layout.canonical}/reversa/scripts/session-state.mjs`));
  console.log('');
  console.log(chalk.bold('  Agents installed:'));
  console.log(`  ${chalk.cyan('Discovery Team:')}      ${discoveryInstalled.length} agent(s)`);
  if (migrationInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Migration Team:')}      ${migrationInstalled.length} agent(s)`);
  }
  if (forwardInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Code Forward Cycle:')}  ${forwardInstalled.length} agent(s)`);
  }
  if (ideationInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Ideation Team:')}       ${ideationInstalled.length} agent(s)`);
  }
  if (newProjectInstalled.length > 0) {
    console.log(`  ${chalk.cyan('New Project Team:')}    ${newProjectInstalled.length} agent(s)`);
  }
  if (docsInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Documentation Team:')}  ${docsInstalled.length} agent(s)`);
  }
  if (bugsInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Bug Team:')}            ${bugsInstalled.length} agent(s)`);
  }
  if (refactorInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Code Quality Team:')}   ${refactorInstalled.length} agent(s)`);
  }
  if (translatorsInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Translators:')}         ${translatorsInstalled.length} agent(s)`);
  }
  if (pricingInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Pricing:')}             ${pricingInstalled.length} agent(s)`);
  }
  if (frontendInstalled.length > 0) {
    console.log(`  ${chalk.cyan('Front-end Team:')}      ${frontendInstalled.length} agent(s) (Impeccable, Apache 2.0)`);
  }
  console.log('');

  if (answers.role === SATELLITE) {
    console.log(chalk.cyan('  → This repository is a satellite: no Reversa flow starts here.'));
    console.log(chalk.cyan(`  → In the hub, register it with: npx ${getPackageInfo().name} repo add <id> <path to this repository>`));
  } else if (selectedEngines.length > 0) {
    const names = selectedEngines.map(e => e.name);
    const namesStr = names.length > 1
      ? names.slice(0, -1).join(', ') + ' or ' + names.slice(-1)[0]
      : names[0];
    const hasSlashEngine = selectedEngines.some(e => !['codex', 'hermes', 'omp'].includes(e.id));
    const startCommand = hasSlashEngine ? '/reversa' : 'reversa';
    console.log(chalk.cyan(`  → Open ${namesStr} and type: ${startCommand} in the chat to start the discovery`));
    if (migrationInstalled.length > 0) {
      const migrateCommand = hasSlashEngine ? '/reversa-migrate' : 'reversa-migrate';
      console.log(chalk.cyan(`  → After discovery completes, run ${migrateCommand} to plan the rebuild`));
    }
    if (docsInstalled.length > 0) {
      const docsCommand = hasSlashEngine ? '/reversa-docs' : 'reversa-docs';
      console.log(chalk.cyan(`  → For a visual HTML mini-site of the project, run ${docsCommand} after discovery`));
    }
    if (newProjectInstalled.length > 0) {
      const newCommand = hasSlashEngine ? '/reversa-new' : 'reversa-new';
      console.log(chalk.cyan(`  → For a brand-new project from idea to specs, run ${newCommand}`));
    }
    if (bugsInstalled.length > 0) {
      const bugCommand = hasSlashEngine ? '/reversa-debugger' : 'reversa-debugger';
      const bugFixCommand = hasSlashEngine ? '/reversa-debugger-fix' : 'reversa-debugger-fix';
      console.log(chalk.cyan(`  → To track a defect, run ${bugCommand}; to fix a registered one, run ${bugFixCommand}`));
    }
    if (refactorInstalled.length > 0) {
      const refactorCommand = hasSlashEngine ? '/reversa-refactor' : 'reversa-refactor';
      console.log(chalk.cyan(`  → To improve existing code (refactor, optimize, prune dead code), run ${refactorCommand} after discovery`));
    }
    if (translatorsInstalled.includes('reversa-n8n')) {
      const n8nCommand = hasSlashEngine ? '/reversa-n8n' : 'reversa-n8n';
      console.log(chalk.cyan(`  → To analyze N8N workflows, drop the JSONs in n8n_json_workflows/ and run ${n8nCommand}`));
    }
    if (pricingInstalled.length > 0) {
      const pricingCommand = hasSlashEngine ? '/reversa-pricing' : 'reversa-pricing';
      console.log(chalk.cyan(`  → To price your software or a feature, run ${pricingCommand} (advisor → profile → product, or size → estimate per feature)`));
    }
    if (frontendInstalled.length > 0) {
      console.log('');
      renderImpeccableNotice(chalk, { hasSlashEngine }).forEach(line => console.log(line));
    }
  }
  console.log('');
}
