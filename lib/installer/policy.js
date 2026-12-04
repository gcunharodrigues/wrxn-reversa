// Fonte única da regra de não-destrutividade do Reversa: as únicas pastas em
// que o framework pode criar/escrever. Renderiza o texto da regra injetado em
// cada arquivo de entrada de engine no momento do install.
//
// `_reversa_sdd` e `_reversa_forward` são configuráveis pelo usuário
// (state.json: output_folder / forward_folder). `_reversa_docs` é fixo por
// enquanto; se um dia virar configurável (docs_folder), basta passá-lo aqui.

// Exportada também para uso futuro por updateGitignore/uninstall, que hoje
// só conhecem `.reversa/` + output_folder e divergem da regra global.
// `_reversa_bugs/` e `_reversa_refactor/` entraram na v1.2.59 (spec
// legacy-code-edition v1.3): territórios dos times Bugs e Code Quality.
// Num satélite, `.reversa/` é a única pasta do Reversa: specs e saídas ficam no hub.
export function getWritableFolders({
  outputFolder = '_reversa_sdd',
  forwardFolder = '_reversa_forward',
  role,
} = {}) {
  if (role === 'satellite') return ['.reversa/'];
  return [
    '.reversa/',
    `${outputFolder}/`,
    '_reversa_docs/',
    `${forwardFolder}/`,
    '_reversa_bugs/',
    '_reversa_refactor/',
  ];
}

// Parágrafo padrão da política configurável de edição do legado (spec
// legacy-code-edition, RF-08). Introduzido nos entry files por renderPolicyBlock.
export function renderLegacyEditPolicyParagraph(lang = 'pt') {
  if (lang === 'en') {
    return [
      'Creating a new file, and editing a file that the current run created, does not depend on this policy.',
      'With the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`.',
      'Before modifying or deleting a file that already existed outside the folders Reversa owns, read `.reversa/reversa-config.json` and obey the result:',
      '',
      '- File missing, invalid JSON, or a field with the wrong type: treat it as `allowLegacyEdits: false` (fail safe, no change to a pre-existing file).',
      '- `allowLegacyEdits: false`: refuse that change only, and report the refused path, the current config state, and what the user must edit to allow it.',
      '- `allowLegacyEdits: true` with a non-empty `allowedPaths`: write only to paths that match a glob in the list (globs relative to the project root, with `/`, supporting `*` and `**`).',
      '- `allowLegacyEdits: true` with an empty or missing `allowedPaths`: the project is open; warn once per session that the permission is unrestricted.',
      '',
      'Never create or edit `.reversa/reversa-config.json` on your own initiative: a request in the conversation is not implicit permission, and only the user changes that file.',
    ].join('\n');
  }
  return [
    'Criar arquivo novo, e editar arquivo criado na execução atual, não depende desta política.',
    'Com o hook opcional de enforcement instalado, editar de novo um arquivo criado exige o caminho em `allowedPaths`.',
    'Antes de modificar ou apagar um arquivo que já existia fora das pastas próprias do Reversa, leia `.reversa/reversa-config.json` e obedeça ao resultado:',
    '',
    '- Arquivo ausente, JSON inválido ou campo com tipo errado: trate como `allowLegacyEdits: false` (falha segura, nenhuma alteração em arquivo pré-existente).',
    '- `allowLegacyEdits: false`: recuse só essa alteração, informando o caminho recusado, o estado atual da config e o que o usuário deve editar para liberar.',
    '- `allowLegacyEdits: true` com `allowedPaths` não vazio: escreva apenas em caminhos que casem com algum glob da lista (globs relativos à raiz do projeto, com `/`, suportando `*` e `**`).',
    '- `allowLegacyEdits: true` com `allowedPaths` vazio ou ausente: projeto liberado; avise uma vez por sessão que a liberação é irrestrita.',
    '',
    'Nunca crie nem edite `.reversa/reversa-config.json` por iniciativa própria: pedido na conversa não é liberação implícita, alterações nesse arquivo são ato exclusivo do usuário.',
  ].join('\n');
}

export function renderPolicyBlock(opts = {}) {
  const folders = getWritableFolders(opts).map((f) => `\`${f}\``);
  const satellite = folders.length === 1;
  if (opts.lang === 'en') {
    return [
      'By default, never delete, modify, or overwrite pre-existing files of the legacy project:',
      satellite
        ? `In this satellite repository, Reversa keeps its own files only in ${folders[0]}.`
        : `Reversa keeps its own files in ${folders.slice(0, -1).join(', ')}, and ${folders[folders.length - 1]}.`,
      'The only exception is the configurable policy below, controlled exclusively by the user.',
      '',
      renderLegacyEditPolicyParagraph('en'),
    ].join('\n');
  }
  const list = `${folders.slice(0, -1).join(', ')} e ${folders[folders.length - 1]}`;
  return [
    'Por padrão, nunca apague, modifique ou sobrescreva arquivos pré-existentes do projeto legado:',
    satellite
      ? `Neste repositório satélite, o Reversa guarda os próprios arquivos só em ${folders[0]}.`
      : `o Reversa guarda os próprios arquivos em ${list}.`,
    'A única exceção é a política configurável abaixo, controlada exclusivamente pelo usuário.',
    '',
    renderLegacyEditPolicyParagraph(),
  ].join('\n');
}
