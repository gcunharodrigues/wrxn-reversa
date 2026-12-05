#!/usr/bin/env node

import chalk from 'chalk';
import { clearTerminalForLogo, renderReversaLogo } from '../lib/utils/banner.js';

import { getPackageInfo } from '../lib/utils/package-info.js';

const pkg = getPackageInfo();

const [,, command, ...args] = process.argv;

const commands = {
  install:            () => import('../lib/commands/install.js'),
  update:             () => import('../lib/commands/update.js'),
  status:             () => import('../lib/commands/status.js'),
  uninstall:          () => import('../lib/commands/uninstall.js'),
  'add-engine':       () => import('../lib/commands/add-engine.js'),
  'export-diagrams':  () => import('../lib/commands/export-diagrams.js'),
  role:               () => import('../lib/commands/role.js'),
  repo:               () => import('../lib/commands/repo.js'),
  hooks:               () => import('../lib/commands/hooks.js'),
};

if (!command || command === '--help' || command === '-h') {
  clearTerminalForLogo();
  console.log(renderReversaLogo(chalk) + `

  ${pkg.name} v${pkg.version}

  Uso: npx ${pkg.name} <comando>

  Comandos:
    install            Instala o Reversa no projeto atual (todos os agentes)
                       Opções: --lang=pt|en  idioma das skills e das regras (padrão: pt)
                               --keep-edits  mantém arquivos de skill alterados localmente
                               --role=standalone|satellite  papel do repositório (padrão: standalone)
    update             Atualiza a instalação do Reversa após confirmar a prévia
                       Opções: --lang=pt|en  converte a instalação para outro idioma
                               --keep-edits  mantém arquivos de skill alterados localmente
                               --impeccable=skip|<version>|bundled
                                 mantém, fixa na versão já instalada ou usa a versão do pacote
    status             Mostra o estado atual da análise
    hooks              Ativa, desativa ou consulta os hooks de retomada do projeto
                       hooks <enable|disable|status> [--engine=claude-code|codex|omp]
    uninstall          Remove o Reversa do projeto
    add-engine         Adiciona suporte a uma engine
                       Opções: --keep-edits  mantém arquivos de skill alterados localmente
    export-diagrams    Exporta diagramas Mermaid como imagens SVG/PNG
                       Opções: --format=svg|png  --output=<pasta>
                       Requer: npm install -g @mermaid-js/mermaid-cli
    role set <papel>   Muda o papel do repositório: satellite ou standalone
    repo add <id> <caminho>
                       No hub: registra um repositório satélite
    repo remove <id>   No hub: remove o registro de um satélite
    repo list          No hub: lista os satélites e o que precisa de atenção

  Fluxos principais no chat (após a instalação):
    /reversa          Descobre e documenta um sistema existente
    /reversa-new      Cria PRD e specs para um projeto novo
    /reversa-forward  Implementa ou evolui código a partir das specs
    /reversa-migrate  Planeja a migração de um sistema legado
    /reversa-docs     Gera o mini-site visual da documentação

  Documentação: ${pkg.homepage}
  `);
  process.exit(0);
}

if (command === '--version' || command === '-v') {
  console.log(pkg.version);
  process.exit(0);
}

if (!commands[command]) {
  console.error(`\n  Comando desconhecido: "${command}"`);
  console.error(`  Execute "npx ${pkg.name} --help" para ver os comandos disponíveis.\n`);
  process.exit(1);
}

try {
  const mod = await commands[command]();
  await mod.default(args);
} catch (error) {
  console.error(`\n  ${error?.message ?? error}\n`);
  if (process.env.REVERSA_DEBUG) console.error(error.stack);
  process.exit(1);
}
