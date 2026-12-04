#!/usr/bin/env node
// Hook PreToolUse (Claude Code) do Reversa: enforcement duro e opcional da
// política de edição do legado definida em .reversa/reversa-config.json.
// Vale a política do repositório onde o arquivo está: a instalação mais
// próxima acima do arquivo, não a pasta da sessão (um hub escreve num satélite).
//
// Bloqueia a alteração de arquivo pré-existente fora das pastas próprias do
// Reversa quando a política proíbe (allowLegacyEdits=false, config
// ausente/inválida, ou caminho fora de allowedPaths). Criar arquivo novo não
// depende da política. Falha segura: erro de leitura ou parse = bloqueado.
//
// Instalação: ver README.md nesta pasta.

import { readFileSync, existsSync, realpathSync } from 'node:fs';
import { join, resolve, relative, isAbsolute, dirname, basename } from 'node:path';

const CONFIG_REL = '.reversa/reversa-config.json';
// A config e o registro de repositórios do hub (`.reversa/repositories.json`, alterado pelo comando `repo`) são do dono.
// Valem em qualquer profundidade e grafia: um sistema de arquivos sem distinção de caixa os alcança por outra grafia.
const OWNER_ONLY = /(^|\/)\.reversa\/(reversa-config|repositories)\.json$/;

function deny(reason) {
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: {
      hookEventName: 'PreToolUse',
      permissionDecision: 'deny',
      permissionDecisionReason: reason,
    },
  }));
  process.exit(0);
}

// Pastas sempre graváveis do Reversa (output_folder e forward_folder vêm do state.json).
// Num satélite, `.reversa/` é a única pasta do Reversa.
function reversaFolders(projectRoot) {
  let output = '_reversa_sdd';
  let forward = '_reversa_forward';
  try {
    const state = JSON.parse(readFileSync(join(projectRoot, '.reversa', 'state.json'), 'utf8'));
    if (state.role === 'satellite') return ['.reversa'];
    if (typeof state.output_folder === 'string' && state.output_folder) output = state.output_folder;
    if (typeof state.forward_folder === 'string' && state.forward_folder) forward = state.forward_folder;
  } catch { /* defaults */ }
  return ['.reversa', output, '_reversa_docs', forward, '_reversa_bugs', '_reversa_refactor'];
}

// Raiz da instalação mais próxima acima do arquivo: a primeira pasta com `.reversa/state.json`.
// Uma pasta `.reversa` sem `state.json` não é instalação, e a busca continua acima.
function nearestInstallation(abs) {
  for (let dir = dirname(abs); ; dir = dirname(dir)) {
    if (existsSync(join(dir, '.reversa', 'state.json'))) return dir;
    if (dirname(dir) === dir) return null;
  }
}

// Caminho físico: resolve os links simbólicos da pasta existente mais próxima acima do arquivo.
// Assim um link não leva o arquivo para a política de outra instalação.
function physical(abs) {
  const rest = [basename(abs)];
  let dir = dirname(abs);
  while (!existsSync(dir) && dirname(dir) !== dir) {
    rest.unshift(basename(dir));
    dir = dirname(dir);
  }
  try { return join(realpathSync(dir), ...rest); }
  catch { return abs; }
}

// Glob simples relativo à raiz: `*` (sem `/`), `?` (um char sem `/`), `**` (qualquer coisa).
// `**/` também casa zero pastas: `src/**/*.js` cobre `src/a.js`.
function globToRegex(pattern) {
  const escaped = pattern
    .replace(/[.+^${}()|[\]\\]/g, '\\$&')
    .replace(/\*\*\//g, '\u0001')
    .replace(/\*\*/g, '\u0000')
    .replace(/\*/g, '[^/]*')
    .replace(/\?/g, '[^/]')
    .replace(/\u0001/g, '(?:.*/)?')
    .replace(/\u0000/g, '.*');
  return new RegExp(`^${escaped}$`);
}

// Padrões que escapam da raiz são ignorados (EC-03)
function isValidPattern(p) {
  if (typeof p !== 'string' || p.length === 0) return false;
  if (isAbsolute(p) || /^[A-Za-z]:/.test(p)) return false;
  if (p.split('/').includes('..')) return false;
  return true;
}

function main() {
  let payload;
  try {
    payload = JSON.parse(readFileSync(0, 'utf8'));
  } catch {
    process.exit(0); // payload ilegível: não é uma escrita que sabemos julgar
  }

  const toolName = payload.tool_name ?? '';
  if (!['Write', 'Edit', 'MultiEdit', 'NotebookEdit'].includes(toolName)) process.exit(0);

  const target = payload.tool_input?.file_path ?? payload.tool_input?.notebook_path;
  if (!target || typeof target !== 'string') process.exit(0);

  const sessionRoot = physical(resolve(payload.cwd ?? process.cwd()));
  const abs = physical(isAbsolute(target) ? resolve(target) : resolve(sessionRoot, target));

  // A config e o registro só mudam pela mão do usuário (EC-07): agente nunca escreve neles, em nenhuma pasta
  if (OWNER_ONLY.test(abs.replace(/\\/g, '/').toLowerCase())) {
    deny(`A política do Reversa proíbe o agente de criar ou editar \`${target}\`. Alterações nesse arquivo são ato exclusivo do usuário.`);
  }
  // Sem instalação acima do arquivo, vale a pasta da sessão, como antes.
  const projectRoot = nearestInstallation(abs) ?? sessionRoot;
  const rel = relative(projectRoot, abs).replace(/\\/g, '/');

  // Fora da raiz do projeto: fora da jurisdição desta política
  if (rel.startsWith('..') || isAbsolute(rel)) process.exit(0);

  // Pastas próprias do Reversa: sempre graváveis (RF-07), também quando ficam
  // abaixo da raiz (por exemplo `rebuild/_reversa_sdd/` numa reconstrução).
  const segments = rel.split('/');
  for (const folder of reversaFolders(projectRoot)) {
    if (rel === folder || rel.startsWith(`${folder}/`) || segments.slice(0, -1).includes(folder)) process.exit(0);
  }

  // Arquivo que ainda não existe não é legado: criar é sempre permitido.
  // Depois de criado, o arquivo passa a existir; para o hook, editá-lo de novo
  // exige o caminho em allowedPaths (o hook não sabe quem o criou).
  if (!existsSync(abs)) process.exit(0);

  const configPath = join(projectRoot, '.reversa', 'reversa-config.json');
  const howToFree = `Para liberar, edite \`${CONFIG_REL}\` com {"version": 1, "allowLegacyEdits": true, "allowedPaths": ["<globs desejados>"]}.`;

  if (!existsSync(configPath)) {
    deny(`A política do Reversa proíbe alterar \`${rel}\`. Estado atual: \`${CONFIG_REL}\` ausente (equivale a allowLegacyEdits=false). ${howToFree}`);
  }

  let config;
  try {
    config = JSON.parse(readFileSync(configPath, 'utf8'));
  } catch (err) {
    deny(`A política do Reversa proíbe alterar \`${rel}\`. Estado atual: \`${CONFIG_REL}\` inválido (${err.message}); falha segura = bloqueado. Peça ao usuário para corrigir o JSON.`);
  }

  if (config.allowLegacyEdits !== true) {
    const shown = typeof config.allowLegacyEdits === 'boolean' ? config.allowLegacyEdits : `${JSON.stringify(config.allowLegacyEdits)} (tipo inválido, tratado como false)`;
    deny(`A política do Reversa proíbe alterar \`${rel}\`. Estado atual: allowLegacyEdits=${shown}. ${howToFree}`);
  }

  const rawList = Array.isArray(config.allowedPaths) ? config.allowedPaths : [];
  const patterns = rawList.filter(isValidPattern);

  // allowLegacyEdits=true sem allowedPaths: liberação irrestrita
  if (rawList.length === 0) process.exit(0);

  // Lista preenchida mas 100% inválida (padrões que escapam da raiz): falha segura
  if (patterns.length === 0) {
    deny(`A política do Reversa proíbe alterar \`${rel}\`. Estado atual: allowLegacyEdits=true, mas todos os padrões de allowedPaths são inválidos (caminho absoluto ou \`..\`) e foram ignorados. Corrija os globs em \`${CONFIG_REL}\` (relativos à raiz, com /).`);
  }

  for (const pattern of patterns) {
    if (globToRegex(pattern).test(rel)) process.exit(0);
  }

  deny(`A política do Reversa proíbe alterar \`${rel}\`. Estado atual: allowLegacyEdits=true, allowedPaths=${JSON.stringify(patterns)}, e o caminho não casa com nenhum padrão. Para liberar, adicione o glob correspondente em allowedPaths de \`${CONFIG_REL}\`.`);
}

main();
