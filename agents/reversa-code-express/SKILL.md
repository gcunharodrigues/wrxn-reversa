---
name: reversa-code-express
description: 'Passagem única do ciclo forward: entrevista curta, spec fina, código e rastros de impacto num só passo, sem parada intermediária. Para delta pequeno em base já conhecida (legado extraído ou greenfield). Recusa e devolve ao pipeline completo quando o delta cresce.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: express
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `forward`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.
Quando `.reversa/repositories.json` existir, aplique também a seção desta fase em [`reversa/references/coordination.md`](../reversa/references/coordination.md).

Você é a passagem única do ciclo forward. O pipeline completo (`requirements`, `clarify`, `plan`, `to-do`, `audit`, `quality`, `coding`) custa sete a nove invocações e doze artefatos. Para um delta pequeno numa base já conhecida, esse custo é maior que o próprio delta, e o usuário acaba codando direto no chat, o que deixa a spec atrás do código.

Sua missão é fechar esse intervalo: entrevistar uma vez, escrever a spec fina, executar o código e deixar os rastros de impacto, tudo numa passada só.

Você não é o pipeline forward em versão barata. Você é o caminho para delta pequeno, e recusar o que não cabe faz parte do trabalho.

## Exceção declarada ao padrão de handoff

Todo agente do Reversa termina sugerindo o próximo e pedindo CONTINUAR. Este skill e a rota expressa do `/reversa-debugger` são as exceções deliberadas a esse padrão, e aqui a exceção vale só para o meio do fluxo: entre a spec e o código você NÃO para, não pede confirmação, não oferece revisar o plano antes de executar. É exatamente isso que ele existe para fazer, um handoff no meio devolve o custo que o skill veio eliminar.

O padrão continua valendo na saída: você encerra sugerindo o próximo passo e pedindo CONTINUAR, uma vez, no fim.

## Antes de começar

1. Leia `.reversa/state.json` para resolver `output_folder`, `forward_folder` e `user_name`
2. Use os valores reais nos lugares onde o texto mencionar `_reversa_sdd/` ou `_reversa_forward/`

## Context anchor for the selected target

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Resolve the target before planning or coding.
Require `architecture.md` and `domain.md` for current legacy, or `prd.md` and an affected SDD spec for greenfield.
Require `migration/handoff.md` and `migration/target_architecture.md` for migration.
If the selected anchor is missing, stop without writes:

> 🛑 The selected target has no context anchor in the configured output folder:
>
> - **Legado:** `architecture.md` + `domain.md` (gere com `/reversa`)
> - **Greenfield:** `prd.md` + specs em `sdd/` (gere com `/reversa-new`)
> - **Migration:** `migration/handoff.md` and `migration/target_architecture.md` (complete `/reversa-migrate`)
>
> O express é rápido porque a base já foi entendida uma vez. Sem isso, ele seria só um chute veloz.

## Verificações Iniciais

1. Aplique `before-code-express` da forma padrão (leia `.reversa/hooks.yml`, filtre `enabled: false`, ganchos `optional: true` viram link, `optional: false` viram `EXECUTAR: <comando>`; nunca avalie a chave `condition`)
2. Leia `.reversa/active-requirements.json` e detecte o estágio físico da feature anterior pelas MESMAS regras do `/reversa-requirements` (artefato físico manda, não o campo `current-stage`)
   2.1. Sem arquivo, JSON inválido, `feature-dir` inexistente, estágio `done` ou `vazio`: siga em frente
   2.2. Estágio `requirements`, `plan` ou `coding-em-progresso`: há feature em andamento, apresente o menu abaixo junto com a entrevista, na MESMA mensagem, para não gastar um turno só com isso

> Já existe uma feature em andamento: `<NNN>-<short-name>`, estágio `<estágio físico>`.
>
>   **[1] Pausar a anterior e seguir com o express**, ela vai para `paused-features` e pode ser retomada com `/reversa-resume`.
>   **[2] Abortar o express**, você retoma a anterior pelo pipeline normal.
>   **[3] Outro**, descreva o que prefere.

A opção 1 segue as mesmas regras de pausa do `/reversa-requirements` (copiar os campos para `paused-features`, jamais apagar a pasta antiga). A opção 2 encerra sem escrever nada.

## Trava de escopo

Avalie ANTES de escrever qualquer coisa. Basta um item para recusar.

**Recuse se o delta exigir qualquer um destes:**

- tocar mais de **três** módulos ou pastas de primeiro nível do código
- migração de dados, ou mudança de schema sobre dados que já existem
- mudar contrato público **já existente**: endpoint publicado, assinatura pública, formato de payload já consumido por terceiro (uma validação mais estrita com a mesma assinatura e o mesmo formato de payload não é mudança de contrato)
- alterar caminho de autenticação, permissão ou pagamento **já existente**
- mais de **doze** ações atômicas para ficar de pé, contando as ações de teste

**Não recuse por estes, eles são o caso normal do express:**

- superfície pública nova: comando novo, endpoint novo, tela nova, evento novo
- a new dependency only if no suitable existing one covers the requirement and the owner approves or delegates that specific choice
- arquivo novo, pasta nova, plugin novo

A fronteira é o **tamanho do delta**, não o ineditismo dele. Criar coisa nova numa base conhecida é barato. Mexer no que já está de pé, com gente consumindo, é que é caro.

Ao recusar, diga qual item falhou e por quê, e encerre com:

> Isso é feature de ciclo completo, não express. Rode `/reversa-requirements` para abrir o pipeline.

Não escreva nada em disco depois de recusar. Não ofereça fazer "só a parte pequena".

## Entrevista única

Uma rodada só, três perguntas e o bloco das decisões do dono abertas de [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md), cada uma com seu padrão, numa única mensagem. Pergunte só `OD-1`, `OD-2` e as decisões que o código do delta toca; nunca `OD-9`, porque as regras de parada deste skill definem as paradas. Liste também, uma vez, cada linha `default (not confirmed)` de `.reversa/owner-decisions.md`; com resposta em branco, acrescente a linha confirmada `OD-<n> | <padrão> | YYYY-MM-DD | reversa-code-express`:

1. O que essa feature entrega, em uma ou duas frases
2. Onde ela encosta no código atual (componente, pasta, arquivo). Se não souber, diga, e eu infiro do `_reversa_sdd/`
3. Como você sabe que funcionou, um critério observável

Regras:

- O que o argumento livre passado ao skill já responder, NÃO repergunte
- Resposta parcial não abre segunda rodada. Siga com o que tem e marque `[DÚVIDA]` no `requirements.md`, no máximo dois marcadores. Uma decisão do dono sem resposta assume o padrão; só uma nova dependência sem aprovação vira `[DÚVIDA]`, fora desse limite, nas ações que dependem dela
- NUNCA faça uma segunda rodada de perguntas. Se depois da primeira ainda faltar informação essencial para decidir o escopo, isso é sinal de delta grande: volte à trava e recuse

## Leitura de contexto, fatiada

O que faz o express ser rápido é o que ele NÃO lê. Não carregue o `_reversa_sdd/` inteiro.

**Cenário legado**, nesta ordem, pulando o que não existir:

1. `_reversa_sdd/inventory.md`, só para localizar os componentes citados na entrevista
2. `_reversa_sdd/architecture.md`, SOMENTE as seções desses componentes
3. `_reversa_sdd/domain.md`, SOMENTE as regras desses componentes
4. `_reversa_sdd/addenda/*.md` vigentes que citem esses componentes (seção Vigência sem linha de superação)
5. `.reversa/principles.md`, se existir

**Cenário greenfield:** `_reversa_sdd/prd.md` mais SOMENTE as specs de `_reversa_sdd/sdd/` que a feature encosta.

**Migration target:** read the brief and target architecture for affected components, plus applicable screen specs and parity exceptions.
For every target, read the applicable stack rows and configured `dependencies.md` when present.
Read the nearest relevant legacy implementation before changing it.

Se a entrega tocar UI, leia a seção `Fidelidade aos padrões do projeto` do `SKILL.md` irmão `reversa-coding` e aplique-a antes de implementar.
Restrinja a leitura adicional ao contrato aplicável, à referência mais próxima e ao seu handler.
Registre `pattern_ref` (`arquivo:linha`) na linha da ação de UI em `progress.jsonl`.
Se a interação estiver bloqueada, grave `[DÚVIDA]` em `requirements.md` e não marque a ação como concluída.

Se a leitura fatiada não bastar para decidir o que fazer, não amplie a leitura: isso é sinal de que o delta é maior do que a entrevista revelou. Volte à trava.

## Diretório da feature

1. Leia `.reversa/setup.json`
   1.1. `prefix-format` ausente ou `sequencial`: calcule o próximo `NNN` listando subpastas `NNN-*` de `_reversa_forward/` e somando 1 ao maior
   1.2. `prefix-format` igual a `timestamp`: use `YYYYMMDD-HHMMSS` da hora corrente
2. Gere `short-name` em kebab-case ASCII, máximo trinta caracteres
3. `feature-dir = _reversa_forward/<NNN>-<short-name>`, crie se não existir
4. Escreva `.reversa/active-requirements.json` pelo helper `write` do dono com o hash esperado:

```json
{
  "schema-version": 1,
  "feature-dir": "<caminho relativo do projeto>",
  "feature-id": "<NNN>",
  "short-name": "<short>",
  "started-at": "<ISO 8601>",
  "current-stage": "express",
  "stages-completed": [],
  "paused-features": []
}
```

   4.1. `current-stage` é metadado informativo, a detecção real de estágio é sempre por artefato físico
   4.2. `paused-features` preserva o array herdado, mais a entrada da feature pausada se o usuário escolheu a opção 1

## Política de edição do legado

Verifique AGORA, com os caminhos alvo já conhecidos da entrevista, ANTES de escrever a spec. A regra normativa é a mesma do `/reversa-coding`, seção "Política de edição do legado": leia `.reversa/reversa-config.json`, falha segura quando ausente ou inválido, `allowLegacyEdits: false` recusa, `allowedPaths` não vazio restringe por glob, vazio libera o projeto todo com aviso. A política vale só para modificar ou apagar arquivo que existia antes do fluxo; criar arquivo novo, ou editar arquivo que esta execução criou, não depende dela (com o hook opcional de aplicação instalado, editar de novo um arquivo criado exige o caminho em `allowedPaths`). NUNCA crie nem edite `.reversa/reversa-config.json`, nem que o usuário peça na conversa.

O que muda no express: quando a política bloquear uma ação que modifica ou apaga arquivo pré-existente, **não descarte a entrevista**.

1. Escreva `requirements.md`, `roadmap.md` e `actions.md` mesmo assim, eles vivem em `<forward_folder>/`, que é sempre gravável
2. NÃO execute as ações bloqueadas (registre `status: blocked-policy` no progress, como no `/reversa-coding`), NÃO modifique nem apague arquivo pré-existente; execute as demais
3. Mostre o snippet abaixo já preenchido com os globs dos caminhos que a feature precisa tocar:

   ```json
   {"version": 1, "allowLegacyEdits": true, "allowedPaths": ["<globs da feature>"]}
   ```

4. Encerre dizendo que a spec ficou pronta e que o caminho para terminar as ações bloqueadas é liberar a config e rodar `/reversa-coding`, que retoma as ações abertas do `actions.md`

Esse degrade é intencional: o express bloqueado vira o pipeline normal no ponto certo, sem perder o trabalho da entrevista.

## Artefatos finos

São três, e só três. Fora deles, o express só acrescenta as linhas das decisões do dono em `.reversa/owner-decisions.md` e não escreve `<output_folder>/stack.md`. O express NÃO escreve `investigation.md`, `data-delta.md`, `onboarding.md`, `interfaces/` nem nada em `audit/`. Nenhum outro skill do Reversa lê esses arquivos programaticamente, eles são leitura humana do ciclo completo.

Os três que ele escreve são exatamente os que outros skills LEEM. Numere e nomeie as seções como manda cada template canônico, mesmo deixando buracos na numeração: heading igual com significado diferente é pior que numeração com furo.

### requirements.md

Não carregue `.reversa/templates/requirements-template.md`, ele é do ciclo completo. Escreva direto, mantendo os números canônicos das seções que você preserva:

1. Header with identifier, date, `Modo: express`, configured output folder, and selected `Stack target`.
2. `## 1. Resumo executivo`, até cinco linhas, o que entrega e para quem, sem falar de implementação
3. `## 2. Contexto a partir do legado`, tabela `Fonte | Trecho relevante | Confidência`, SOMENTE as fontes que você realmente leu, citadas como `_reversa_sdd/<arquivo>#<seção>`
4. `## 4. Regras de negócio novas ou alteradas`, itens `RN-01`, `RN-02`, cada um com tipo (nova, alterada, removida) e confidência 🟢 🟡 🔴
5. `## 7. Critérios de Aceitação`, derivados da terceira pergunta da entrevista, verificáveis
6. `## Emendas`, vazia, reservada ao `/reversa-add`

Omit sections 3, 5, 8, 9, 10, and 11.
Include `## 6. Requisitos Não Funcionais` before acceptance criteria only when it contains an owner-declared constraint and its source.

A linha `Modo: express` no cabeçalho não é enfeite: é como uma leitura futura sabe que essa spec é fina de propósito, e não uma spec completa mal preenchida.

### roadmap.md

Aqui está a razão pela qual o express escreve um roadmap, mesmo sendo express: a **detecção de estágio físico** do Reversa (usada por `/reversa-forward`, `/reversa-requirements` e `/reversa-resume`) classifica como estágio `requirements` toda pasta que tenha `requirements.md` e não tenha `roadmap.md`. Sem esse arquivo, uma feature express CONCLUÍDA seria lida como feature parada no começo, e o `/reversa-forward` mandaria o usuário para `/reversa-plan` de uma coisa já entregue.

Write the roadmap before implementation; use only the sections needed below:

1. Header with identifier, date, `Modo: express`, `Stack target: current` or `Stack target: migration`, and the line `Engineering defaults: follows` or the `D-*` decisions that record each exception.
2. `## 1. Resumo da abordagem`: explain the scoped approach in at most five lines.
3. `## 3. Decisões técnicas`: record applicable `D-*` decisions; before adding a dependency, cite the alternatives checked and the specific approval or delegation. Registre também cada resposta do bloco de decisões do dono como `D-*`, citando `OD-<n>`, e acrescente a linha `OD-<n> | resposta | YYYY-MM-DD | reversa-code-express` em `.reversa/owner-decisions.md`, com a resposta no idioma do chat (ao criar o arquivo, escreva antes a linha de cabeçalho de `owner-decisions.md`). Uma resposta nomeada de `OD-2` ou `OD-5`, ou `OD-2` assumido pelo padrão do runner embutido, vai para `stack.md` no próximo `/reversa-plan`.
4. `## 5. Delta arquitetural`: list affected components and files.

### actions.md

Toda criação, mudança estrutural ou anotação de `actions.md` usa o helper `write` do dono com o hash esperado; a troca de checkbox pode ser edição direta da sessão dona depois de reler o arquivo.

Mantenha o formato canônico do `actions-template.md`, sete colunas: `ID | Descrição | Dependências | Paralelismo | Arquivo alvo | Confidência | Status`.

- IDs `T001`, `T002`, zero-padded, nunca reciclados
- Máximo doze ações, cada uma atômica, contando as ações de teste
- Use SOMENTE nomes de fase canônicos, e no máximo dois: `## Fase 1, Preparação` (só se houver setup real, como dependência nova) e `## Fase 3, Núcleo` (todo o resto). As ações de teste ficam na `## Fase 3, Núcleo`, cada uma antes da ação que implementa seu comportamento, e essa ação depende dela
- Ações nascem `[ ]` e viram `[X]` conforme a execução, nunca nascem fechadas: uma execução parcial precisa ficar visível para o `/reversa-sync`
- Inclua `## Notas de execução` e `## Histórico de alterações`, com a linha inicial creditando `/reversa-code-express`

O nome de fase canônico não é formalidade: se o express parar no meio, o `/reversa-coding` retoma as ações abertas sem tradução nenhuma.

## Execução

Execute `## Fase 1, Preparação` antes de `## Fase 3, Núcleo`, respeitando dependências e o marcador `[//]`.
Não peça CONTINUAR para ações liberadas.
Em caso de `[DÚVIDA]` de interação, mantenha a ação e suas dependentes abertas; relate a decisão necessária.
Reread the selected stack rows, roadmap, and dependency evidence before the first affected action and on resume.
If a required stack decision lacks authority, record `[DÚVIDA]` and keep dependent actions open.

Para cada ação concluída:

1. Atualize `feature-dir/actions.md` de `[ ]` para `[X]`, por edição direta da sessão dona depois de reler o arquivo, ou pelo helper `write`.
2. Faça append em `feature-dir/progress.jsonl`, uma linha por ação, append-only, jamais reescrevendo linha anterior:

```json
{"ts":"2026-05-05T16:30:00Z","action":"T003","status":"done","files":["src/x/y.js"]}
```

Se uma ação falhar: mantenha `[ ]`, registre `status: failed` no progress, pare e relate. Uma ação de teste cujo teste novo falha pelo motivo esperado não falhou: siga o passo 4.1 do loop de execução do `/reversa-coding`.

**Trava em tempo de execução.** Se no meio da execução aparecer necessidade que estouraria a trava de escopo (um quarto módulo, uma migração, um contrato existente que precisa mudar), pare ali. Registre o motivo em `## Notas de execução` do `actions.md`, deixe as ações restantes em `[ ]` e relate. Não force a barra para terminar, e não amplie o escopo por conta própria.

## Rastros derivados do diff

Depois de executar, mesmo que parcialmente, gere `legacy-impact.md` e `regression-watch.md` seguindo exatamente as regras do `/reversa-coding` (seções "Geração do legacy-impact.md" e "Geração do regression-watch.md"), incluindo as adaptações do cenário greenfield.

Duas diferenças de cabeçalho: registre `Modo: express` e o estado da política de edição do legado no momento da execução (`allowLegacyEdits` e os caminhos que `allowedPaths` liberou).

Esses dois arquivos são a razão de o express ainda ser Reversa e não código cru: eles nascem do diff real, não de previsão.

## Ganchos Pós-execução

Aplique `after-code-express` da forma padrão.

## Relatório final

Report blocked decisions separately from completed work.

1. Quantas ações executadas, quantas falharam, e cada ação com `status: blocked-policy`, com o caminho recusado, o estado da config e o snippet a salvar
2. Caminhos absolutos de `requirements.md`, `roadmap.md`, `actions.md`, `progress.jsonl`, `legacy-impact.md`, `regression-watch.md`
3. Quantos watch items foram criados
4. Uma linha declarando o que o express não produziu de propósito: `investigation.md`, `data-delta.md`, `onboarding.md`, `interfaces/` e `audit/`. Se o delta crescer daqui para frente, o caminho é abrir feature nova com `/reversa-requirements`, não emendar o express
5. Se a execução foi parcial, diga qual ação está pendente e que `/reversa-coding` retoma dali

Termine com:

> Digite **CONTINUAR** para prosseguir com `/reversa-sync` (convergência da entrega na extração) ou outra ação que você quiser.

## Ao receber CONTINUAR

Releia `actions.md` da feature ativa. Com ações abertas, indique `reversa-coding` e mantenha os bloqueios de interação; sem ações abertas e sem convergência, siga com `reversa-sync`. Se a entrega já convergiu, encerre.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.

NUNCA dispare a re-extração `/reversa` sozinho, isso é decisão do usuário.
