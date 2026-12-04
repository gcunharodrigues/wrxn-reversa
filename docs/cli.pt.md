# CLI

O Reversa tem um CLI simples para gerenciar a instalação e o ciclo de vida dos agentes no seu projeto. Todos os comandos rodam com `npx wrxn-reversa` na raiz do projeto.

---

## Comportamento inicial

Ao iniciar e antes de mostrar a logo ASCII do Reversa, o CLI deve limpar a tela do terminal. A logo deve aparecer no alto do terminal, sem conteúdo anterior acima dela.

A assinatura `by sandeco` deve aparecer em branco na última linha da arte, depois de uma margem à direita do final do `Reversa` grande. Ela não deve ficar flutuando no meio da altura da logo.

Formato esperado:

```text
  ______
  | ___ \
  | |_/ /_____   _____ _ __ ___  __ _
  |    // _ \ \ / / _ \ '__/ __|/ _` |
  | |\ \  __/\ V /  __/ |  \__ \ (_| |
  \_| \_\___| \_/ \___|_|  |___/\__,_|  by sandeco

  AI-Powered Reverse Engineering Framework
```

---

## Comandos disponíveis

### `install`

```bash
npx wrxn-reversa install
```

Instala o Reversa no projeto legado atual. Detecta as engines presentes, pergunta suas preferências e cria toda a estrutura necessária.

Use uma vez, na raiz do projeto que você quer analisar.

#### Layout do menu de instalação

O instalador deve tratar o menu como interface principal, não como despejo de texto. As perguntas devem ser numeradas, ter uma linha em branco antes da pergunta e, quando houver opções, uma linha em branco entre a pergunta e a lista.

Após o usuário confirmar uma pergunta de múltipla escolha, o CLI não deve imprimir todos os itens selecionados em uma única linha contínua. Isso é proibido porque gera um parágrafo longo e ilegível. Use uma destas alternativas:

- Não renderizar a seleção completa e avançar para a próxima pergunta.
- Renderizar um resumo curto, uma linha por time.

O instalador inclui as 79 skills e mostra a contagem dos 11 times. Selecione engines, não times ou skills individuais.

---

### `status`

```bash
npx wrxn-reversa status
```

Mostra o estado atual da análise: qual fase está em andamento, quais agentes já rodaram, o que falta completar.

Útil para ter uma visão geral rápida antes de retomar uma sessão.

---

### `update`

```bash
npx wrxn-reversa@latest update
```

Aplica as skills e os arquivos do pacote em execução.
Use `npx wrxn-reversa@latest update` para solicitar a versão publicada mais recente.
Execute em um terminal interativo e confirme a prévia.
O sucesso termina com `Updated Reversa from <versão anterior> to <nova versão>.`
Se nada for gravado, a última linha explica o motivo e o comando retorna código diferente de zero.
Se houver um fluxo ativo, peça à sessão dona que salve o progresso e libere o fluxo antes de rodar o comando novamente.
O comando restaura arquivos ausentes e atualiza as regras gerenciadas.
Um `CLAUDE.md` que só importa `AGENTS.md` permanece intacto.
Use `--keep-edits` para preservar alterações locais.
Use `--impeccable=skip` para manter o Impeccable como está, ou `--impeccable=4.7.0` para fixar essa versão já instalada.
As duas opções valem para atualizações futuras e para `add-engine`.
Use `--impeccable=bundled` para voltar à versão do pacote.

---

### `add-engine`

```bash
npx wrxn-reversa add-engine
```

Adiciona suporte a uma engine de IA que não estava presente quando você instalou. Por exemplo: instalou só para Claude Code e agora quer adicionar Codex também.

---

### `uninstall`

```bash
npx wrxn-reversa uninstall
```

Remove os arquivos intactos da instalação e os metadados.
O comando preserva edições locais, arquivos não rastreados e a configuração do projeto.
Ele pede confirmação separada para remover a pasta de especificações.

---

### `role set`

```bash
npx wrxn-reversa role set satellite
npx wrxn-reversa role set standalone
```

Muda o papel de uma instalação existente e reescreve o cartão do Reversa de acordo com ele.
`install --role=satellite` define o papel de uma instalação nova; `install` sobre uma instalação existente mantém o papel dela.
`role set satellite` é recusado enquanto o repositório tem estado de fluxo.
Veja [Instalação](instalacao.md) para hubs e satélites.

---

### `repo`

```bash
npx wrxn-reversa repo add <id> <caminho>
npx wrxn-reversa repo remove <id>
npx wrxn-reversa repo list
```

Rode estes comandos no hub.
Eles gerenciam `.reversa/repositories.json` e o bloco `coordinator` de cada satélite.
`repo list` informa um satélite com outra versão, um satélite que mudou de lugar e arquivos de skill editados.
