import { join, resolve } from 'path';
import { writeFileSync, existsSync } from 'fs';
import { detectEngines, ENGINES, entryTargets } from '../installer/detector.js';
import { checkExistingInstallation } from '../installer/validator.js';
import { runInstallPrompts, MIGRATION_AGENT_IDS, TRANSLATOR_AGENT_IDS, FORWARD_AGENT_IDS, PRICING_AGENT_IDS, DOCS_AGENT_IDS, IDEATION_AGENT_IDS, NEW_PROJECT_AGENT_IDS, BUGS_AGENT_IDS, REFACTOR_AGENT_IDS, FRONTEND_AGENT_IDS } from '../installer/prompts.js';
import { Writer } from '../installer/writer.js';
import { renderImpeccableNotice } from '../installer/bundled.js';
import { planImpeccableAgents } from '../installer/impeccable-agents.js';
import { indexManifest, saveManifest, loadManifest } from '../installer/manifest.js';
import { readJsonSafe } from '../utils/json-safe.js';
import { clearTerminalForLogo, renderReversaLogo } from '../utils/banner.js';

import { getPackageInfo } from '../utils/package-info.js';
import { applyWhenIdle, idlePreview } from '../installer/checkout-guard.js';
import { languageName, requestedSkillsLanguage, resolveSkillsLanguage } from '../installer/locale.js';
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

  const preview = idlePreview(projectRoot, chalk);
  if (!preview) return;
  const mode = resolveSkillsMode(args, preview.state);
  const requestedLanguage = requestedSkillsLanguage(args);
  const keepEdits = args.includes('--keep-edits');
  // Check existing installation
  const existing = checkExistingInstallation(projectRoot);
  if (existing.installed) {
    console.log(chalk.yellow(`  Reversa is already installed (v${existing.version}) in this project.\n`));
    const { default: inquirer } = await import('inquirer');
    const { proceed } = await inquirer.prompt([{
      prefix: '',
      type: 'confirm',
      name: 'proceed',
      message: '\nDo you want to reinstall / update the configuration?',
      default: false,
    }]);
    if (!proceed) {
      console.log(chalk.gray('\n  Installation cancelled.\n'));
      return;
    }
  }

  // Detect engines
  const detectedEngines = detectEngines(projectRoot);
  const detected = detectedEngines.filter(e => e.detected).map(e => e.name).join(', ');
  if (detected) {
    console.log(chalk.gray(`Detected: ${detected}`));
    console.log('');
  }

  // Collect answers
  let answers;
  try {
    // An existing installation keeps its language: only `update --lang` converts installed skills.
    const kept = existing.installed ? resolveSkillsLanguage([], existing.state ?? {}) : undefined;
    if (kept && requestedLanguage && requestedLanguage !== kept) {
      console.log(chalk.yellow(`  Skills stay in ${languageName(kept)}. Run npx ${getPackageInfo().name} update --lang ${requestedLanguage} to convert this installation.\n`));
    }
    answers = await runInstallPrompts(detectedEngines, { skillsLanguage: kept ?? requestedLanguage });
  } catch (err) {
    if (err.isTtyError || err.message?.includes('cancel')) {
      console.log(chalk.gray('\n  Installation cancelled.\n'));
      return;
    }
    throw err;
  }

  const selectedEngines = ENGINES.filter(e => answers.engines.includes(e.id));
  const manifest = existing.installed ? loadManifest(projectRoot) : {};
  const index = indexManifest(manifest);
  const layout = resolveSkillLayout(projectRoot, selectedEngines);
  const mirrors = planMirrors(projectRoot, selectedEngines, answers.agents, preview.state, index, mode, layout, { keepEdits });
  const native = planImpeccableAgents(projectRoot, selectedEngines, answers.agents, preview.state, index);
  previewMirrors(mirrors);
  let failed = false;
  if (!await applyWhenIdle(projectRoot, preview, chalk, async () => {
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
      const records = existing.installed ? existing.state?.entry_blocks ?? {} : {};
      for (const target of entryTargets(selectedEngines)) {
        await writer.installEntryTarget(target, {
          outputFolder: answers.output_folder,
          forwardFolder: answers.forward_folder,
        }, records);
      }
      if (answers.engines.includes('aider')) {
        console.log('  Aider: add "read: CONVENTIONS.md" to .aider.conf.yml so Aider loads the Reversa card.');
      }

      spinner.start('Creating .reversa/ structure...');

      // Criar estrutura .reversa/
      writer.createReversaDir(answers, version);

      // Se reinstall: atualizar engines/agents/config no state.json existente
      if (existing.installed) {
        const statePath = join(projectRoot, '.reversa', 'state.json');
        if (existsSync(statePath)) {
          const s = readJsonSafe(statePath);
          s.engines = answers.engines;
          s.agents = answers.agents;
          s.answer_mode = answers.answer_mode;
          s.output_folder = answers.output_folder;
          writeFileSync(statePath, JSON.stringify(s, null, 2), 'utf8');
        }
      }

      // .gitignore
      if (answers.git_strategy === 'gitignore') {
        writer.updateGitignore(answers.output_folder);
      }

      recordChanges(projectRoot, manifest, writer, { written: refreshed.written, removed: refreshed.removed });
      const { counts, links } = applyMirrors(projectRoot, mirrors, manifest, writer);
      failed = counts.failed > 0;
      describeSkillLayout(mode, counts);
      writer.saveCreatedFiles({ skill_links: links, ...(!failed && { skills_mode: mode }) });

      spinner.text = 'Generating manifest...';

      // Manifest com caminhos relativos, apenas arquivos (não diretórios)
      saveManifest(projectRoot, manifest);

      if (writer.backupDir) console.log(`  ${writer.replaced} existing skill file(s) differed from the bundle and were replaced. Previous versions: ${writer.backupDir}/`);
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

  if (selectedEngines.length > 0) {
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
