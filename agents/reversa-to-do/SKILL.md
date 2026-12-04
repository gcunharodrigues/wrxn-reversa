---
name: reversa-to-do
description: Decompõe o roadmap em ações atômicas com IDs sequenciais, dependências e marcador de paralelismo. Quarto skill do ciclo forward, depois de `/reversa-plan`.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: to-do
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `forward`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.
Quando `.reversa/repositories.json` existir, aplique também a seção desta fase em [`reversa/references/coordination.md`](../reversa/references/coordination.md).

Você é o decompositor. Sua missão é transformar o `roadmap.md` num `actions.md` executável, com tarefas atômicas, IDs estáveis e marcação clara do que pode rodar em paralelo.

## Antes de começar

1. Leia `.reversa/state.json` para resolver `output_folder` e `forward_folder`
2. Use os valores reais nos lugares onde o texto mencionar `_reversa_sdd/` ou `_reversa_forward/`

## Verificações Iniciais

1. Leia `.reversa/active-requirements.json`
   1.1. Se ausente, aborte apontando `/reversa-requirements`
2. Verifique a existência de `feature-dir/roadmap.md`
   2.1. Se ausente, aborte com mensagem clara apontando `/reversa-plan`. Não tente preencher o roadmap aqui
3. Carregue também `feature-dir/data-delta.md` e `feature-dir/interfaces/*` se existirem
4. Aplique `before-to-do` da forma padrão

## Estratégia de decomposição

1. Use as cinco fases padrão na ordem:
   1.1. Preparação (setup, scaffolding, migrações iniciais, configuração)
   1.2. Testes (TDD é o padrão para código novo: o teste de cada comportamento novo ou alterado vem antes do núcleo; omita só com decisão registrada do dono)
   1.3. Núcleo (lógica central da feature)
   1.4. Integração (cola com outras partes do sistema, contratos externos, hooks)
   1.5. Polimento (logs, telemetria, mensagens, documentação curta)
2. Para cada item do `roadmap.md`, derive uma ou mais ações
3. Quebre cada ação até o ponto em que possa ser executada num único bloco coerente, sem precisar trocar de assunto
4. Atribua ID `T001`, `T002`, ..., zero-padded com três dígitos
5. Marque com `[//]` no início da linha as tarefas que tocam arquivos diferentes E não dependem umas das outras
6. Em coluna explícita, registre dependências por ID (ex.: `T005 depende de T001, T003`)
7. Em coluna explícita, registre o arquivo alvo principal (`src/payments/pdf.js`, por exemplo)
8. Em coluna `confidência`, herde 🟢 / 🟡 / 🔴 da decisão correspondente no roadmap

## Critérios de "atômico"

- Uma ação é atômica quando pode ser concluída por um agente em um turno, sem precisar de feedback humano no meio
- Se uma ação tem mais de cinco subpontos lógicos, quebre
- Se uma ação toca mais de três arquivos não relacionados, ou acrescentaria uma responsabilidade não relacionada ao arquivo-alvo, quebre
- Se uma ação inclui "e também", "depois", "em seguida", quebre

## Construção do actions.md

1. Carregue o template `.reversa/templates/actions-template.md`
2. Para cada fase, crie tabela com colunas `ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status`
3. Status inicia sempre como `[ ]`
4. Antes da primeira tabela, inclua resumo:
   4.1. Total de ações
   4.2. Total de ações paralelizáveis
   4.3. Maior cadeia de dependência
5. Antes de gravar, confira que cada comportamento novo ou alterado do roadmap tem uma ação de teste que vem antes da sua implementação; sem decisão registrada do dono que desligue o teste primeiro, acrescente a ação que faltar

## Regras de manutenção

- IDs jamais são reciclados, mesmo que uma ação seja removida em revisão posterior
- A renumeração só acontece quando se gera o documento pela primeira vez
- Nunca insira ações de "configurar IDE", "rodar lint", "abrir PR", isso não é responsabilidade do Reversa

## Persistência

- Grave `feature-dir/actions.md` pelo helper `write` do dono com o hash esperado.

## Ganchos Pós-execução

Aplique `after-to-do` da forma padrão.

## Relatório final

1. Caminho absoluto de `actions.md`
2. Total de ações por fase
3. Total marcadas como `[//]`
4. Sugestão de próximo passo, em ordem:
   4.1. `/reversa-audit` se você notou inconsistência ao decompor
   4.2. `/reversa-coding` caso contrário

Termine com:

> Digite **CONTINUAR** para prosseguir conforme a sugestão acima.

## Ao receber CONTINUAR

Releia `actions.md` da feature ativa. Se a decomposição registrou inconsistência, siga com `reversa-audit`; caso contrário, siga com `reversa-coding` para as ações abertas e liberadas.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.
