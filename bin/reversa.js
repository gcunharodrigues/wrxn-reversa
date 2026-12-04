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
};

if (!command || command === '--help' || command === '-h') {
  clearTerminalForLogo();
  console.log(renderReversaLogo(chalk) + `

  ${pkg.name} v${pkg.version}

  Uso: npx ${pkg.name} <comando>

  Comandos:
    install            Instala o Reversa no projeto atual (todos os agentes)
                       Opções: --lang=pt|en  idioma das skills e das regras (padrão: pt)
    update             Atualiza as skills usando este pacote, sem sobrescrever edições
                       Opções: --lang=pt|en  converte a instalação para outro idioma
    status             Mostra o estado atual da análise
    uninstall          Remove o Reversa do projeto
    add-engine         Adiciona suporte a uma engine
    export-diagrams    Exporta diagramas Mermaid como imagens SVG/PNG
                       Opções: --format=svg|png  --output=<pasta>
                       Requer: npm install -g @mermaid-js/mermaid-cli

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

const mod = await commands[command]();
await mod.default(args);
