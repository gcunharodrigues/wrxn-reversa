// Componentes de terceiros entregues junto com o Reversa.
//
// Hoje: Impeccable (Paul Bakaus, Apache License 2.0), vendorizado em
// agents/impeccable/ por scripts/sync-impeccable.mjs, que também grava a
// proveniência em agents/impeccable/reversa-bundle.json. O install e o update
// leem esse arquivo para avisar o usuário de que o Impeccable vem junto, com
// qual versão e sob qual licença, citando a ferramenta.
import { existsSync } from 'fs';
import { join, resolve, dirname } from 'path';
import { fileURLToPath } from 'url';
import { readJsonSafe } from '../utils/json-safe.js';
import { pathState } from './reconcile.js';

const __dirname = dirname(fileURLToPath(import.meta.url));
const AGENTS_DIR = resolve(__dirname, '..', '..', 'agents');

export const IMPECCABLE_AGENT_ID = 'impeccable';

export function getImpeccableBundle() {
  const file = join(AGENTS_DIR, IMPECCABLE_AGENT_ID, 'reversa-bundle.json');
  if (!existsSync(file)) return null;
  try {
    return readJsonSafe(file);
  } catch {
    return null;
  }
}

export function installedImpeccableVersion(root, skillRoot) {
  const rel = `${skillRoot}/${IMPECCABLE_AGENT_ID}/reversa-bundle.json`;
  if (pathState(root, rel) !== 'file') return null;
  try {
    const { version } = readJsonSafe(join(root, rel));
    return typeof version === 'string' ? version : null;
  } catch {
    return null;
  }
}

export function resolveImpeccablePolicy(args, state) {
  const options = args.filter(arg => arg === '--impeccable' || arg.startsWith('--impeccable='));
  const policy = options.length ? options[0].slice('--impeccable='.length) : state.impeccable_policy ?? 'bundled';
  if (options.length > 1 || typeof policy !== 'string' || !/^(bundled|skip|\d+\.\d+\.\d+)$/.test(policy)) {
    throw new Error('Use one --impeccable=skip, --impeccable=<installed-version>, or --impeccable=bundled.');
  }
  return policy;
}

// Linhas do aviso exibido ao final do install e do update.
// hasSlashEngine: true quando alguma engine instalada aceita comandos /nome.
export function renderImpeccableNotice(chalk, { hasSlashEngine = true } = {}) {
  const bundle = getImpeccableBundle();
  if (!bundle) return [];
  const cmd = hasSlashEngine ? '/impeccable' : 'impeccable';
  return [
    chalk.bold('  Front-end Team: Impeccable'),
    `  Reversa ships ${chalk.bold(bundle.displayName)} v${bundle.version} by ${bundle.author} as its Front-end Team,`,
    `  under the ${chalk.bold('Apache License 2.0')} (LICENSE and NOTICE.md travel inside the ${IMPECCABLE_AGENT_ID} skill folder).`,
    `  ${bundle.homepage}  ·  ${bundle.repository}`,
    chalk.cyan(`  → For frontend design (critique, audit, polish, animate...), run ${cmd} init once, then ${cmd} <command> <target>`),
    chalk.gray('    The first run downloads the Impeccable engine binary into ~/.impeccable/bin (needs network).'),
    chalk.gray('  Reversa installs native Impeccable subagents for selected Claude Code, Codex, and OMP projects.'),
    chalk.gray('  Codex requires project trust for local agents. Reversa does not change trust, settings, or hooks.'),
  ];
}
