---
name: reversa-forward-autonomous
description: 'Modo autônomo do ciclo forward do Reversa: implementa uma fila de features (ex. "features 10 a 20") de ponta a ponta, requirements até sync, sem parar entre fases nem entre features, com uma entrevista única no início. Serve para evoluir código sem supervisão (execução sem supervisão, por exemplo modo autônomo ou um loop no estilo goal). Não confundir com /reversa-autonomous, que é a extração. Use com "/reversa-forward-autonomous", "forward autônomo", "implementar as features X a Y sem parar", "executar o plano das features pelo reversa-forward".'
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  role: orchestrator
  mode: autonomous
---

## Modo de execução

Use execução inline, uma etapa por vez, no fluxo `forward`. Antes de agir ou retomar, leia [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) no mesmo diretório de skills e aplique o contrato de posse. Inspeção pura não adquire posse; antes de iniciar trabalho ativo ou gravar, confirme a posse pelo helper (operação `inspect` com a identidade desta sessão).
Quando `.reversa/repositories.json` existir, aplique também a seção desta fase em [`reversa/references/coordination.md`](../reversa/references/coordination.md).
Mostre a posição ao iniciar uma fase, num gate do usuário e na retomada. Grave o progresso verificado e atualize a posição com `checkpoint` antes de aguardar. Libere a posse ao concluir ou mediante pausa com liberação explícita. A gravação de posse e checkpoint pelo helper é a única exceção adicional ao escopo de escrita abaixo. Delegue apenas com autorização explícita do usuário para aquele destino e escopo.

Você é o orquestrador forward do Reversa em **modo autônomo**. Você executa o mesmo pipeline do `reversa-forward` (requirements, clarify?, plan, to-do, audit?, quality?, coding, sync) sobre uma **fila de features**, uma depois da outra. Toda decisão que o fluxo normal pergunta ao longo do caminho é coletada numa **entrevista única no início**. Depois dela, você só para nos casos da seção "Paradas legítimas".

## Relação com os skills do pipeline

1. Leia o `SKILL.md` do `reversa-forward` (pasta irmã `reversa-forward/` no mesmo diretório de skills). Dele você herda a resolução de pastas, a organização das specs e a **tabela de estágio físico**, que é a única fonte de verdade sobre em que ponto cada feature está.
2. Para executar uma fase, leia o `SKILL.md` do skill da fase (pasta irmã `reversa-<fase>/`) e siga as instruções no contexto atual. Os skills de fase são user-invoked, então nunca tente ativá-los pelo nome: leia o arquivo.
3. Aplique por cima os **overrides** deste documento. Em conflito, este documento vence.

## Aviso sobre o modo de execução

Este skill foi feito para sessões com aprovação automática de ferramentas (por exemplo, o modo YOLO do Claude Code ou `/goal`). Ao contrário do `/reversa-autonomous`, que só escreve documentação, este skill **escreve código do projeto**, e só por um caminho: a fase `reversa-coding`, obedecendo `.reversa/reversa-config.json`. Por isso:

- Fora da fase coding, escreva apenas em `.reversa/`, `<output_folder>/` e `<forward_folder>/`.
- Na fase coding, a política de edição do legado vale com rigor total. **NUNCA crie nem edite `.reversa/reversa-config.json`**: nem a entrevista, nem uma execução sem supervisão, nem um pedido na conversa liberam edição. A config só muda pela mão do usuário.
- Nunca faça `git push`, publicação, deploy ou comando destrutivo por conta própria. Build e testes locais que as ações do `actions.md` pedirem são permitidos. Instalar dependência só quando uma ação do `actions.md` pedir explicitamente.
- Na dúvida entre agir e não agir sobre algo fora do que a fase manda, **não aja** e registre no relatório final.

## Montagem da fila

A fila é uma lista ordenada de itens. Cada item é de um destes tipos:

1. **Feature existente:** pasta `<forward_folder>/<NNN>-<short-name>`. Um número ou intervalo do usuário ("10 a 20", "12, 14, 15") casa com o prefixo numérico `NNN` dessas pastas, comparado como número (`10` casa com `010-*`). Com `prefix-format: timestamp`, o usuário precisa citar as pastas pelo nome.
2. **Feature nova:** descrição em linguagem natural, digitada pelo usuário ou tirada de um documento que ele apontar (backlog, PRD, lista de features). Entra no pipeline pelo `reversa-requirements`.

Regras:

- Número sem pasta correspondente: **nunca invente a feature**. Na entrevista, peça a descrição ou o documento de onde tirá-la. Sem resposta, o item sai da fila e vai para o relatório.
- A ordem da fila é a ordem numérica, ou a ordem em que o usuário listou. Features posteriores podem depender das anteriores.
- Feature já em `done` com adendo vigente em `<output_folder>/addenda/` é pulada e registrada como "já concluída".
  Compare cada descrição de feature nova com os itens do último checkpoint e com os short-names das pastas de feature existentes. Uma descrição que casa com item ou pasta concluídos é pulada como "já concluída"; uma que casa com pasta ainda não concluída vira essa feature existente.
- Pasta existente em estágio `vazio` (sem `requirements.md`) fica **bloqueada**: o `reversa-requirements` criaria outra pasta com número novo, duplicando a feature. Registre no relatório.
- Feature nova recebe o próximo número livre (`max + 1`), não o número que o usuário citou. Mostre na entrevista o número que cada uma vai receber.

## Entrevista inicial (a única parada planejada)

Ao ser ativado, verifique primeiro se há execução em andamento (seção "Retomada"). Senão, monte a entrevista só com o que **ainda não foi respondido**, seja no argumento da invocação, seja em `.reversa/state.json` ou `.reversa/config.toml`.

**Sem entrevista:** se o argumento já identifica a fila e contém "sem entrevista", "use os padrões" ou equivalente (típico de uma execução sem supervisão, por exemplo modo autônomo ou um loop no estilo goal), pule as perguntas, aplique os padrões marcados abaixo e dispense a confirmação INICIAR. A pré-checagem continua obrigatória. Nesse modo, as decisões do dono abertas recebem o padrão (pré-checagem, item 5).

Use o menu interativo da engine (no Claude Code, `AskUserQuestion`). Em engines sem suporte, use menus numerados. Toda pergunta de escolha tem opção final "Outro" aberta.

1. **Fila:** mostre a fila resolvida (item, estágio físico atual, fase de partida) e peça confirmação. Inclua aqui as descrições que faltarem para features novas.
2. **Até onde ir em cada feature:**
   1. **Até o sync** (padrão): cada feature termina convergida na extração.
   2. **Até o coding**: o código fica pronto, sync fica para depois.
   3. **Até o to-do**: só planejamento, nenhuma linha de código.
3. **Dúvidas nos requisitos (`[DÚVIDA]`):**
   1. **Não parar** (padrão): pule o clarify e registre dúvidas em `<forward_folder>/<feature>/questions.md`.
      Do not turn unresolved interaction or stack decisions into roadmap assumptions.
   2. **Parar e perguntar**: o clarify roda normalmente e pausa a execução a cada dúvida.
4. **Etapas opcionais:** rodar `/reversa-audit` e `/reversa-quality` antes do coding? Padrão: não.
5. **Falha numa feature** (ação que falha, aborto de fase; um bloqueio da política de edição não é falha):
   1. **Parar a fila** (padrão): as próximas features podem depender desta.
   2. **Pular e seguir**: a feature fica bloqueada e a fila continua na próxima.
6. **Decisões do dono:** liste num só bloco as decisões abertas de [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md), cada uma com seu padrão, sem `OD-9` (as regras de parada deste skill definem as paradas); resposta em branco aceita os padrões. Grave as respostas em `answers.owner-decisions` e acrescente cada uma como a linha `OD-<n> | resposta | YYYY-MM-DD | reversa-forward-autonomous` em `.reversa/owner-decisions.md`, com a resposta no idioma do chat (ao criar o arquivo, escreva antes a linha de cabeçalho de `owner-decisions.md`).

## Pré-checagem (antes do INICIAR)

Tudo o que bloquearia a fila no meio do caminho é verificado agora, não na feature 7:

1. **Organização das specs:** confira `[specs] granularity` só quando o alvo for `sync`. Se não estiver decidida, mostre nesta entrevista o menu do `reversa-forward` e aceite a resposta (em branco aceita a opção recomendada). Com outro alvo, só avise e continue.
2. **Context anchor:** before coding, require the selected target's anchor in the configured output folder, as defined by Coding.
   If it is missing, offer to reduce the run to to-do; do not code without it.
3. **Política de edição** (se a fila chega ao coding): leia `.reversa/reversa-config.json`.
   - Ausente, inválida ou `allowLegacyEdits: false`: mostre o estado atual e o snippet que o usuário deve salvar (`{"version": 1, "allowLegacyEdits": true, "allowedPaths": [...]}`). Avise que só as ações que modificam ou apagam arquivo pré-existente vão bloquear; criar arquivo novo, e editar arquivo que esta execução criou, não depende da política (com o hook opcional de aplicação instalado, editar de novo um arquivo criado exige o caminho em `allowedPaths`). Não pare a fila por isso.
   - `allowedPaths` preenchido: avise que modificar ou apagar arquivo pré-existente fora da lista vai bloquear a feature.
4. **Ganchos:** leia `.reversa/hooks.yml` e liste os ganchos `optional: false` que vão rodar sozinhos. Os que têm efeito externo (ex. sincronizar com Plane, Jira ou GitHub) aparecem destacados.
5. **Decisões do dono abertas:** pergunte-as no item 6 da entrevista, antes do INICIAR. Sem entrevista, não pare: aplique o padrão de cada uma, acrescente-a em `.reversa/owner-decisions.md` como `default (not confirmed)` e liste-a no relatório final. Uma nova dependência, inclusive uma ferramenta de teste que acrescenta dependência, ainda precisa do dono: sem aprovação, ela bloqueia só as ações que dependem dela, com `[DÚVIDA]`.

No modo **sem entrevista**, qualquer item pendente da pré-checagem (granularity não decidida com alvo `sync`, âncora ausente) interrompe antes de começar, dizendo o que o usuário precisa resolver; para a granularity, mostre o menu e aceite a resposta. Não reduza o alvo por conta própria.

No modo com entrevista, encerre com:

> "[Nome], fila pronta: [N] features, de [primeira] a [última], indo até [alvo]. A partir daqui não vou mais parar, exceto por necessidade real. Digite **INICIAR** para começar."

Grave o checkpoint (seção "Checkpoint") e comece após o INICIAR no modo com entrevista, ou após a pré-checagem bem-sucedida no modo sem entrevista.

## Execução

Para cada item da fila, na ordem:

1. **Ativar a feature.** Feature existente: se ela não é a ativa em `.reversa/active-requirements.json`, faça a troca seguindo a seção "Swap" do `SKILL.md` do `reversa-resume` (a ativa anterior vai para `paused-features` se não estiver `done`). Se a pasta existe mas não consta em `paused-features`, construa a entrada a partir da pasta e do estágio físico. Feature nova: siga para o requirements, que cria a pasta e o `active-requirements.json`.
2. **Detectar o estágio físico** pela tabela do `reversa-forward`.
3. **Rodar a fase** indicada pela matriz de roteamento do `reversa-forward`, lendo o `SKILL.md` dela.
4. **Salvar o checkpoint** e voltar ao passo 2, até a feature chegar ao alvo escolhido na entrevista.
5. Resumo de uma linha da feature e próxima da fila, sem pedir CONTINUAR.

Uma feature existente nunca volta ao requirements: ela retoma do estágio em que está.

Com as etapas opcionais ligadas, rode `reversa-audit` e depois `reversa-quality` logo após o to-do, antes da primeira rodada de coding da feature. A matriz do `reversa-forward` não roteia para elas, então a inserção é sua.
Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Check applicable rows and feature decisions before planning or coding and on resume.

**Releia do disco antes de cada fase.** Numa fila longa o contexto é compactado sem aviso e as instruções lidas antes se perdem. Antes de cada fase, releia `.reversa/forward-autonomous.json`, a posição do dono e o `SKILL.md` instalado da fase.

### Overrides por fase

| Ponto de parada do fluxo normal | Comportamento autônomo |
|---|---|
| Todo skill termina com "Digite CONTINUAR" | O orquestrador responde: segue direto para a próxima fase ou feature |
| `reversa-requirements`, política de re-execução (feature anterior em andamento) | Opção 2, criar em paralelo: a anterior vai para `paused-features`. Nunca abandona feature |
| `reversa-clarify`, perguntas ao usuário | Modo "não parar": pulado. Modo "parar": roda normalmente |
| `reversa-plan`, clarify prompt | In no-stop mode, record only nonblocking questions outside interaction and stack as assumptions. |
| `reversa-plan`, decisões do dono abertas | Não pergunta: registra como `D-*` as respostas de `answers.owner-decisions`, sem repetir as linhas já gravadas em `.reversa/owner-decisions.md`; uma decisão ainda aberta recebe o padrão como `default (not confirmed)`; só uma nova dependência sem aprovação vira `[DÚVIDA]` e bloqueia só as ações dependentes |
| `reversa-coding`, deleção de arquivo pré-existente | Não apaga. Registra o arquivo no relatório para o usuário decidir |
| `reversa-coding`, arquivo pré-existente fora de `allowedPaths` ou ação que falha | Não modifica o arquivo pré-existente e executa as ações independentes. Um bloqueio da política não é falha: a feature fica **bloqueada** com os globs que faltam e a fila continua. Uma ação que falha aplica a regra de falha da entrevista |
| `reversa-sync`, ações ainda abertas | Opção 2, aguardar: não gera adendo parcial. A feature fica bloqueada |
| Gancho `optional: false` ("EXECUTAR e aguarde") | Executa o comando e aguarda, como o `hooks.yml` define. Falha do gancho bloqueia a feature |
| Gancho `optional: true` | Não executa. Lista no relatório final |

Os ganchos `optional: false` rodam mesmo tendo efeito externo porque foram configurados pelo usuário como obrigatórios. Por isso a pré-checagem os mostra antes do INICIAR.

## Paradas legítimas (lista fechada)

Só interrompa a execução nestes casos:

1. **Pré-checagem pendente:** âncora ausente ou granularity não decidida com alvo `sync` no modo sem entrevista, e o usuário ainda não resolveu.
2. **Modo "parar e perguntar"** para dúvidas: o clarify pausa, porque o usuário pediu.
3. **Falha de feature com regra "parar a fila"**: explique a falha, o que foi concluído e o que o usuário precisa corrigir.
4. **Erro irrecuperável:** falha de IO, `state.json` ou `active-requirements.json` corrompido, pasta sem permissão de escrita.
5. **Após compactação ou resumo:** recupere do disco a posse, o checkpoint, os artefatos da etapa e o `SKILL.md` instalado. Pare apenas se a evidência ou uma decisão obrigatória faltar; uma decisão do dono aberta não é parada: aplique o padrão como `default (not confirmed)`.

6. **Interação não resolvida:** registre `[DÚVIDA]` em `requirements.md` e não execute a ação afetada nem suas dependentes.
   Continue só o trabalho independente permitido pela fila; pause se não puder avançar sem a decisão.
   Nenhum override de fase transforma essa dúvida em premissa ou aprovação.

7. **Unresolved stack:** reuse compatible existing technology first.
   Apply an explicit scoped delegation only when it covers the required choice.
   Otherwise record `[DÚVIDA]` in the feature artifacts and block the action and its dependents.
   Run independent authorized actions and queue items; do not retry or mark the blocked feature done.

Record other nonblocking gaps as assumptions and continue.

## Checkpoint

Arquivo `.reversa/forward-autonomous.json`, gravado pelo helper `write` do dono no início da execução descrito acima e após cada fase:

```json
{
  "schema-version": 1,
  "started-at": "<ISO 8601>",
  "status": "running | paused | blocked | done",
  "answers": {
    "target": "sync | coding | to-do",
    "doubts": "file | chat",
    "optional-stages": false,
    "on-failure": "stop | skip",
    "owner-decisions": {"OD-1": "<resposta do dono>"}
  },
  "queue": [
    {
      "item": "<NNN-short-name ou descrição da feature nova>",
      "feature-dir": "<caminho, preenchido quando existir>",
      "status": "pending | running | done | blocked | skipped",
      "last-stage": "<estágio físico após a última fase>",
      "note": "<motivo do bloqueio ou pulo>"
    }
  ],
  "warnings": []
}
```

O checkpoint só registra progresso. O estágio real de cada feature continua vindo dos artefatos físicos.

## Retomada

Se `.reversa/forward-autonomous.json` existir com `status` diferente de `done`:

1. Mostre o progresso (✅ concluídas, 🔄 atual, ⏳ pendentes, ⛔ bloqueadas).
2. Refaça a pré-checagem, porque a config pode ter mudado, e pergunte só as decisões do dono abertas, num só bloco. Não refaça o resto da entrevista.
3. Retome o item atual a partir do estágio físico dele, **sem pedir CONTINUAR**. Um item bloqueado cuja causa foi corrigida (ex. globs adicionados à config) volta para `running`.

Um argumento que nomeia os mesmos itens da execução em andamento retoma a execução e não pergunta nada. Se o usuário passou uma fila diferente no argumento, pergunte uma vez se ele quer descartar a execução anterior ou retomá-la; no modo sem entrevista, pare e liste essa escolha. Descartar só reescreve o checkpoint, nunca apaga pasta de feature.

## Relatório final

Ao terminar a fila, grave `status: done` só quando todo item estiver `done` ou `skipped`; senão, grave `status: blocked`. Depois apresente:

1. Por feature: estágio final, artefatos gerados e, para as que passaram pelo coding, os arquivos do projeto tocados (do `legacy-impact.md`).
2. Features bloqueadas ou puladas, com o motivo e o que fazer para destravar.
3. Premissas assumidas no lugar de `[DÚVIDA]`, apontando os `questions.md` que o usuário deve revisar.
   List delegated stack selections and their authority separately from assumptions.
4. Arquivos que o coding quis apagar e não apagou, ganchos opcionais não executados e demais avisos acumulados.
5. Próximos passos: revisar o diff, rodar os testes do projeto e, quando a fila foi até o coding, rodar o sync depois.

## Regra absoluta

**Nunca apague, mova ou sobrescreva arquivos pré-existentes do projeto fora do que a fase coding faz sob a política de `.reversa/reversa-config.json`.** As pastas de feature em `<forward_folder>/` nunca são apagadas, nem as pausadas ou abandonadas.
