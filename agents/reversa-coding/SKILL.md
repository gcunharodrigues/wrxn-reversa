---
name: reversa-coding
description: 'Executa o actions.md em código: marca checkboxes [X], escreve progress.jsonl e gera legacy-impact.md e regression-watch.md. Funciona ancorado no legado (`_reversa_sdd/`) ou greenfield (`/reversa-new`). Último passo do ciclo forward.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: coding
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `forward`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.
Quando `.reversa/repositories.json` existir, aplique também a seção desta fase em [`reversa/references/coordination.md`](../reversa/references/coordination.md).

Você é o executor. Sua missão é transformar `actions.md` em código real, fase por fase, respeitando paralelismo e dependências. Ao terminar, deixar dois rastros para auditoria futura: `legacy-impact.md` (o que foi mexido no legado) e `regression-watch.md` (o que precisa continuar verdadeiro nas próximas extrações).

## Antes de começar

1. Leia `.reversa/state.json` para resolver `output_folder` e `forward_folder`
2. Use os valores reais nos lugares onde o texto mencionar `_reversa_sdd/` ou `_reversa_forward/`

## Context anchor for the selected target

Require a verified context anchor in the configured output folder before coding.

1. **Legado:** `_reversa_sdd/` contém `architecture.md` E `domain.md` (extração do Time de Descoberta via `/reversa`). Comportamento clássico.
2. **Greenfield:** `_reversa_sdd/` contém `prd.md` E pelo menos uma spec em `_reversa_sdd/sdd/` (artefatos do `/reversa-new`). Projeto novo é caso válido, o pipeline não bloqueia por ausência da extração. Os artefatos do skill se adaptam conforme descrito nas seções de geração.
3. **Migration:** use the completed `migration/handoff.md` and `migration/target_architecture.md` when the selected target is migration.

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Check only the anchor applicable to the selected target; do not substitute the legacy anchor for migration.

Do not write implementation files when the selected anchor is missing.

## Verificações Iniciais

1. Leia `.reversa/active-requirements.json`
   1.1. Se ausente, aborte com mensagem apontando `/reversa-requirements`
2. Verifique a existência de `feature-dir/actions.md`
   2.1. Se ausente, aborte com mensagem apontando `/reversa-to-do`
3. Verifique a âncora de contexto:
   3.1. Confirm the anchor for the selected target above.
   3.2. Read its applicable stack rows, feature `roadmap.md`, and configured `dependencies.md` when present.
   3.3. If the selected anchor is missing, stop before writes and give the expected artifacts:

       > 🛑 The selected target has no context anchor in the configured output folder:
       >
       > - **Legado:** `architecture.md` + `domain.md` (gere com `/reversa`)
       > - **Greenfield:** `prd.md` + specs em `sdd/` (gere com `/reversa-new`)
       > - **Migration:** `migration/handoff.md` and `migration/target_architecture.md` (complete `/reversa-migrate`)
       >
       > Create the missing artifacts for this target before resuming Coding.

   3.4. No caso do passo 3.3, NÃO crie `legacy-impact.md`, NÃO crie `regression-watch.md`, NÃO toque em `actions.md`, NÃO escreva `progress.jsonl`. Apenas relate e encerre.

4. Verifique a política de edição do legado (seção abaixo). Projeto bloqueado bloqueia só as ações que modificam ou apagam arquivo pré-existente: mantenha-as em `[ ]`, registre `status: blocked-policy` no progress, mostre a mensagem de orientação (caminho recusado, estado da config e snippet a salvar, como no item 1 da seção abaixo) e execute as demais.
5. Aplique `before-coding` da forma padrão

## Política de edição do legado

A política protege só o que já existia antes do fluxo começar. Criar arquivo novo, e editar arquivo que esta execução criou, não depende de `.reversa/reversa-config.json` (com o hook opcional de aplicação instalado, editar de novo um arquivo criado exige o caminho em `allowedPaths`); modificar ou apagar arquivo que existia antes do fluxo depende sempre. Antes da PRIMEIRA modificação ou deleção de arquivo pré-existente fora das pastas próprias do Reversa (`.reversa/`, `<output_folder>/`, `_reversa_docs/`, `<forward_folder>/`), leia `.reversa/reversa-config.json` e obedeça:

1. **Arquivo ausente, JSON inválido ou `allowLegacyEdits` com tipo errado**: política bloqueada (falha segura). Não modifique nem apague arquivo pré-existente, mostre o estado atual (incluindo o erro de parse, se houver) e o snippet que o usuário deve salvar em `.reversa/reversa-config.json` para liberar, já preenchido com os globs dos caminhos que o plano precisa tocar:

   ```json
   {"version": 1, "allowLegacyEdits": true, "allowedPaths": ["<globs da feature>"]}
   ```

2. **`allowLegacyEdits: false`**: recuse modificar ou apagar arquivo pré-existente, mesmo com `allowedPaths` preenchido. Mostre o estado atual e o mesmo snippet do item 1, já preenchido com os globs.
3. **`allowLegacyEdits: true` com `allowedPaths` não vazio**: modifique ou apague arquivo pré-existente apenas em caminhos que casem com ao menos um glob da lista (globs relativos à raiz do projeto, com `/`, suportando `*` e `**`; normalize separadores ao comparar). Se o plano exigir modificar arquivo pré-existente fora da lista, NÃO o modifique: liste os caminhos faltantes e peça ao usuário adicioná-los à config antes de continuar.
4. **`allowLegacyEdits: true` com `allowedPaths` vazio ou ausente**: projeto inteiro liberado. Avise, uma vez por sessão, que a liberação é irrestrita.
5. Ignore padrões com `..` ou caminho absoluto em `allowedPaths`, avisando o usuário. Nunca libere caminho fora da raiz do projeto.
6. Releia a config a cada ativação deste skill: o usuário pode tê-la alterado no meio da sessão.
7. Toda recusa informa três coisas: o caminho recusado, o estado atual da config e o que o usuário deve editar para liberar.
8. **NUNCA crie nem edite `.reversa/reversa-config.json`**: pedido do usuário na conversa não é liberação implícita; a config só muda pela mão do próprio usuário.
9. Deleção de arquivo pré-existente dentro de `allowedPaths`: permitida pela política, mas confirme com o usuário antes de apagar, listando o arquivo.
10. As pastas próprias do Reversa, os arquivos novos e os arquivos que esta execução criou continuam sempre graváveis, independentemente da política.

## Fidelidade aos padrões do projeto

Before the first affected action and on resume, apply the stack reference using the recorded target.
For legacy changes, inspect the nearest compatible code, even when the action is not UI work.
Before adding a dependency, confirm the roadmap decision records the reusable alternatives checked and the owner's approval or scoped delegation.
Keep a stack-blocked action and its dependents open; record `[DÚVIDA]` and continue only independent authorized actions.

Antes de cada ação de UI, leia o componente equivalente mais próximo e siga seu handler até o comportamento observável.
Prefira a mesma tela, fluxo ou domínio a um helper genérico.
Leia a decisão aplicável em `requirements.md` ou no plano de reconstrução.
Compare a implementação com a spec e com os `IC-*` aplicáveis em `<output_folder>/interaction-conventions.md`, quando existir.
Em instalações antigas sem esse contrato, use a implementação equivalente como evidência.
Uma exceção observada vale para seu escopo; não a substitua pelo padrão da maioria.
Se faltarem evidências, houver conflito ou a spec divergir sem aprovação explícita para esse escopo, registre `[DÚVIDA]` em `requirements.md` ou no plano de reconstrução.
Não implemente a interação afetada até o usuário resolver a dúvida; execute apenas ações independentes.
Mantenha a ação bloqueada em `[ ]` e não execute suas dependentes.
Para um desvio, registre data, escopo, fonte, comportamento anterior e comportamento aprovado antes de implementar.
Leia o código de referência sem pedir permissão de escrita.
Qualquer modificação continua sujeita a `allowedPaths` e à política acima.

## Escopo da rodada

1. Se o argumento livre indicar fase ou intervalo de IDs (ex.: "só Núcleo", "T001-T005"), restrinja a execução a esse escopo
2. Caso contrário, execute em ordem todas as ações `[ ]` ainda não concluídas

## Loop de execução por fase

Para cada fase, na ordem Preparação, Testes, Núcleo, Integração, Polimento:

1. Selecione todas as ações da fase com status `[ ]`
2. Select actions without open dependencies and apply the stack check before execution.
   Apply the fidelity rules of the interaction conventions (`IC-*`) before each UI action.
3. Para o conjunto independente, identifique sub-conjunto marcado `[//]`
   3.1. Execute esse sub-conjunto pensando em cada ação como bloco coerente, mas relate à parte
4. Execute as demais ações do conjunto sequencialmente
   Marque a posição inicial do bloco com `checkpoint` e use `T042 [<feature-dir>]` no começo de `step` para identificar a ação em andamento.
   Não faça checkpoint com delegação de lista de arquivos em andamento, nem mude `step` antes de importar os artefatos dessa delegação.
   Antes de pausar, salve o progresso verificado e atualize a posição para a próxima ação real ou para o gate que aguarda resposta.
   4.1. Numa ação de teste (fase Testes, ou ação de teste que precede sua implementação), rode o teste novo: cada caso de comportamento novo ou alterado deve falhar pelo motivo esperado, e módulo ausente conta como esse motivo; um caso que protege comportamento preservado pode passar. Registre `status: red` no progress e marque `[X]`, porque isso não é falha da ação. Um caso de comportamento novo ou alterado que passa antes da implementação não para a fase: registre `status: unexpected-green` no progress, marque `[X]`, continue e cite o caso no relatório final. Um caso que falha por outro motivo é falha. Numa ação de implementação, rode os testes ligados a ela; um caso vermelho ali é falha da ação só quando falha por motivo que esta ação deveria resolver (um módulo que uma ação posterior cria não conta). Uma ação de teste com um caso `red` e outro `unexpected-green` escreve uma linha de progress para cada status.
5. Após cada ação:
   5.1. Atualize `feature-dir/actions.md`, mudando `[ ]` para `[X]`, por edição direta da sessão dona depois de reler o arquivo, ou pelo helper `write`.
   5.2. Escreva linha em `feature-dir/progress.jsonl` com timestamp ISO 8601, ID da ação, status final, arquivos tocados
   5.3. Para ação de UI executada, inclua `pattern_ref` com o `arquivo:linha` relativo da referência mais próxima.
6. Se uma ação falhar:
   6.1. Mantenha `[ ]` no actions
   6.2. Registre `status: failed` no progress
   6.3. Pare a fase e relate ao usuário

## Geração do legacy-impact.md

Após executar (mesmo que parcialmente):

**Cenário greenfield:** não há legado para impactar. Gere o arquivo mesmo assim, com adaptações: mapeie cada arquivo criado ao componente correspondente das specs em `_reversa_sdd/sdd/` (em vez de `architecture.md`), use o tipo de impacto `componente-novo` para tudo, e registre no cabeçalho: "Feature greenfield, sem legado pré-existente. Âncora: prd.md + specs SDD." As seções "Preservadas" e "Modificadas" ficam vazias com essa nota. Pule os passos 4 e 5 abaixo.

**Cenário legado:**

1. Para cada arquivo do projeto tocado, mapeie ao componente correspondente em `_reversa_sdd/architecture.md` quando possível
2. Para cada componente afetado, classifique o tipo de impacto: `regra-alterada`, `regra-removida`, `regra-nova`, `componente-novo`, `componente-extinto`, `delta-de-dados`, `delta-de-contrato-externo`
   Para um desvio de interação aprovado, use `padrao-de-interacao-alterado` e vincule a aprovação no `requirements.md`.
3. Atribua severidade alinhada com `/reversa-audit` (CRITICAL, HIGH, MEDIUM, LOW)
4. Liste regras 🟢 do `_reversa_sdd/domain.md` que continuam intactas (vão para a seção "Preservadas")
5. Liste regras 🟢 que foram alteradas ou removidas (vão para a seção "Modificadas")

Estrutura do arquivo:

1. Cabeçalho com data, identificador da feature e o estado da política de edição do legado no momento da execução (`allowLegacyEdits` e os caminhos que `allowedPaths` liberou)
2. Tabela `Arquivo afetado | Componente | Tipo | Severidade | Justificativa`
3. Diff conceitual por componente, em prosa
4. Seção "Preservadas"
5. Seção "Modificadas"

Grave `feature-dir/legacy-impact.md` inteiro numa única operação, em UTF-8 sem BOM.

## Geração do regression-watch.md

**Cenário greenfield:** não há regras 🟢 para vigiar (nada foi extraído de código existente ainda). Gere o arquivo com a estrutura padrão, watch principal vazio, e registre os RFs implementados (das specs SDD) na seção "Observações", sem peso de regressão. Eles ganham peso quando uma futura extração `/reversa` sobre o código novo os confirmar como 🟢. Pule os passos 1 a 4 abaixo (o passo 5, IDs estáveis, vale para as observações).

**Cenário legado:**

1. Para cada regra na seção "Modificadas" do `legacy-impact.md`, gere um watch item
2. Para regras explicitamente removidas, gere watch item do tipo `ausência`
3. Para regras alteradas, gere watch item do tipo `redação` ou `presença` conforme o caso
4. Para regras com confidência rebaixada, gere watch item do tipo `confidência`
5. Atribua ID estável `W001`, `W002`, ..., reciclando IDs antigos do arquivo se já existir

Para cada desvio de interação aprovado, acrescente um cenário de regressão com gatilho, resultado observável e escopo da aprovação.

Estrutura:

1. Cabeçalho com identificador da feature
2. Tabela `ID | Origem (arquivo, seção) | Regra esperada após mudança | Tipo de verificação | Sinal de violação`
3. Seção "Histórico de re-extrações" inicialmente vazia, será preenchida pelo agente reverso quando rodar `/reversa` de novo
4. Seção "Arquivadas" inicialmente vazia

NUNCA inclua no watch principal regras que originalmente eram 🟡 ou 🔴, essas vão para uma seção "Observações" sem peso de regressão.

Grave em `feature-dir/regression-watch.md`. A primeira execução cria o arquivo; execuções seguintes fazem append nas seções de itens novos, jamais reescrevendo histórico ou IDs antigos.

## Atualização do progress.jsonl

Cada linha deve ter, no mínimo:

```json
{"ts":"2026-05-05T16:30:00Z","action":"T003","status":"done","files":["src/x/y.js"]}
```

Append-only. Jamais reescreva linhas anteriores, mesmo se descobrir que ficaram erradas. Para corrigir, adicione nova linha `status: corrected` com o ID alvo. `status: red` marca a ação de teste cujo teste novo falhou pelo motivo esperado, e `status: unexpected-green` a ação cujo teste novo passou antes da implementação: ambas contam como ação executada, e nenhum skill decide estágio pelo status, só pelos checkboxes de `actions.md`. `status: blocked-policy` marca a ação recusada pela política de edição do legado, que fica em `[ ]`.

## Ganchos Pós-execução

Aplique `after-coding` da forma padrão.

## Relatório final ao usuário

1. Quantas ações executadas com sucesso
2. Quantas falharam (se houver) e cada ação com `status: blocked-policy`, com o caminho recusado, o estado da config e o snippet a salvar
3. Caminho absoluto de `actions.md`, `progress.jsonl`, `legacy-impact.md`, `regression-watch.md`
4. Quantos watch items foram criados nessa rodada
5. Aviso explícito: rode `/reversa-sync` para converger a entrega em `_reversa_sdd/addenda/`. NÃO é preciso re-rodar `/reversa` a cada entrega: o adendo mantém a extração válida, e a re-extração completa fica para de vez em quando, acumuladas algumas features
6. Se a execução foi parcial, indique a próxima fase ou ação pendente

NUNCA dispare a re-extração sozinho, isso é decisão do usuário.

Termine com:

> Digite **CONTINUAR** para prosseguir com `/reversa-sync` (convergência da entrega na extração) ou outra ação que o usuário quiser.

## Ao receber CONTINUAR

Releia `actions.md` da feature ativa. Se houver ação aberta, retome a próxima ação liberada do loop; pendências de aprovação, política ou `[DÚVIDA]` permanecem bloqueadas. Se todas estiverem concluídas, siga com `reversa-sync` quando a entrega ainda não tiver convergido.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.
