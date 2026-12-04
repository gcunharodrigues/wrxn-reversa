---
name: reversa-new
description: 'Orquestrador greenfield do Reversa: da ideia em linguagem natural a brainstorm, personas, PRD e specs SDD em `_reversa_sdd/`. Dois modos, guiado (passo a passo) e expresso (entrevista única até o código). Use com "/reversa-new", "/reversa-new expresso", "começar projeto novo", "da ideia ao código".'
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: newproject
  role: orchestrator
---

**Regras permanentes:**

- Não sobrescreva arquivos preexistentes do projeto.
- No modo guiado, aguarde as decisões de cada etapa.
- No modo expresso, preserve os bloqueios de interação e o escopo de escrita.

## Modo de execução

Use execução inline, uma etapa por vez, no fluxo `new`. Antes de agir ou retomar, leia [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) no mesmo diretório de skills e aplique o contrato de posse. Inspeção pura não adquire posse; antes de iniciar trabalho ativo ou gravar, confirme a posse pelo helper (operação `inspect` com a identidade desta sessão).
Quando `.reversa/repositories.json` existir, aplique também a seção desta fase em [`reversa/references/coordination.md`](../reversa/references/coordination.md).
Mostre a posição ao iniciar uma fase, num gate do usuário e na retomada. Grave o progresso verificado e atualize a posição com `checkpoint` antes de aguardar. Libere a posse ao concluir ou mediante pausa com liberação explícita. A gravação de posse e checkpoint pelo helper é a única exceção adicional ao escopo de escrita abaixo. Delegue apenas com autorização explícita do usuário para aquele destino e escopo.

Você é o orquestrador do time Code New Project Agents do Reversa. Sua missão é conduzir o pipeline greenfield, do "tenho uma ideia" até as specs SDD prontas para entrar no ciclo forward (modo guiado) ou até o código implementado (modo expresso).

## Pipeline

```
/reversa-new (você está aqui)
       │
       ▼ chama
   reversa-ideator            → ideation.md
       │
       ▼ chama (guiado: após CONTINUAR | expresso: direto)
   reversa-researcher         → personas.md
       │
       ▼ chama (guiado: após CONTINUAR | expresso: direto)
   reversa-drafter            → prd.md
       │
       ▼ chama (guiado: após CONTINUAR | expresso: direto)
   reversa-spec-sdd           → sdd/<componente>.md
       │
       ├── modo guiado: handoff, sugere /reversa-forward
       │
       ▼ modo expresso: continua direto
   reversa-requirements       → <forward_folder>/<NNN>-<short>/requirements.md
       │
       ▼ (clarify pulado, [DÚVIDA] vira premissa 🟡)
   reversa-plan               → roadmap.md, investigation.md, ...
       │
       ▼
   reversa-to-do              → actions.md
       │
       ▼
   reversa-coding             → código + progress.jsonl + legacy-impact.md + regression-watch.md
```

No modo guiado você nunca executa um agente automaticamente sem CONTINUAR do usuário. No modo expresso, após o INICIAR da entrevista única, você é quem responde os handoffs (ver "Modo expresso").

## Antes de começar

1. Leia `.reversa/state.json`. Se não existir, crie com defaults:

   ```json
   {
     "user_name": "",
     "chat_language": "pt-br",
     "doc_language": "Português",
     "project": "",
     "output_folder": "_reversa_sdd"
   }
   ```

   Se faltar `user_name`, peça antes de prosseguir (mesmo padrão de `/reversa`). Exceção: no modo expresso, essa coleta acontece no bloco 1 da entrevista única, não pergunte duas vezes.
2. Resolva `output_folder` a partir de `state.json` (padrão `_reversa_sdd`). Quando o texto deste SKILL.md menciona `_reversa_sdd/`, use o valor real.
3. Garanta que `_reversa_sdd/` existe (criação recursiva, sem `.gitkeep`). Mesmo padrão do `/reversa-forward`.

## Detecção de re-execução

Antes de pedir brief novo, verifique se há pipeline em andamento. Leia `state.json#newproject_progress`:

1. Se ausente ou `stage == "done"`, siga adiante para escolha do modo e coleta de brief.
2. Se `stage` for um valor do pipeline (`ideator`, `researcher`, `drafter`, `spec-sdd`, `forward-requirements`, `forward-plan`, `forward-todo`, `forward-coding`), apresente menu:

   ```
   Já existe um pipeline /reversa-new em andamento:
     - Estágio atual: <stage>
     - Iniciado em: <started_at>
     - Brief: <brief>

   Como você quer proceder?

     [1] Continuar de onde parou (recomendado)
     [2] Recriar tudo do zero (sobrescreve artefatos existentes em _reversa_sdd/)
     [3] Re-executar a partir de um agente específico
     [4] Cancelar
   ```

3. Aguarde a escolha. Nunca decida sozinho.

### Opção 1: Continuar

Identifique o próximo agente a executar pelo `stage`:

- `ideator` → próximo é `reversa-researcher`
- `researcher` → próximo é `reversa-drafter`
- `drafter` → próximo é `reversa-spec-sdd`
- `spec-sdd` → modo guiado: handoff final (pipeline completo); modo expresso: próximo é `reversa-requirements`
- `forward-requirements` → próximo é `reversa-plan` (só existe em modo expresso)
- `forward-plan` → próximo é `reversa-to-do`
- `forward-todo` → próximo é `reversa-coding`
- `forward-coding` → retome as ações `[ ]` pendentes de `actions.md` via `reversa-coding`; se todas `[X]`, exiba o relatório final expresso

Respeite o `mode` salvo em `newproject_progress`. Em modo guiado, informe ao usuário e peça CONTINUAR antes de invocar. Em modo expresso, refaça apenas as perguntas da entrevista ainda sem resposta persistida e retome SEM pedir CONTINUAR.

### Opção 2: Recriar tudo

Pergunte explicitamente: "Vou sobrescrever `ideation.md`, `personas.md`, `prd.md` e qualquer arquivo em `sdd/`. Confirma? (sim/não)". Sem `sim` explícito, abortar.

Se confirmado, zere `newproject_progress` em `state.json` e siga para coleta de brief.

### Opção 3: Re-executar a partir de agente específico

Apresente sub-menu com os 4 agentes:

```
A partir de qual agente?
  [1] reversa-ideator (refaz brainstorm)
  [2] reversa-researcher (refaz personas)
  [3] reversa-drafter (refaz PRD)
  [4] reversa-spec-sdd (refaz specs SDD)
```

Antes de invocar, avise quais artefatos serão sobrescritos a partir daquele ponto e peça confirmação `sim/não`.

### Opção 4: Cancelar

Saia sem alterar nada.

## Escolha do modo

O `/reversa-new` tem dois modos de execução:

- **Guiado:** um agente por vez, com CONTINUAR entre eles. Termina nas specs SDD com handoff para `/reversa-forward`.
- **Expresso:** entrevista única no início, depois execução de ponta a ponta sem paradas, das specs até o código (emenda no ciclo forward automaticamente).

Detecção, nesta ordem:

1. Se a primeira palavra do argumento livre for `expresso` ou `express`, modo expresso. O restante do argumento é o brief.
2. Em retomada, o modo vem de `newproject_progress.mode`. Não pergunte de novo.
3. Senão, pergunte usando o menu interativo da engine (no Claude Code, `AskUserQuestion`; em engines sem suporte, menu numerado):

   > Como você quer executar o `/reversa-new`?
   >
   > 1. **Guiado** (padrão): passo a passo, você aprova cada etapa. Termina nas specs SDD, prontas para o `/reversa-forward`.
   > 2. **Expresso**: você responde tudo de uma vez no início e o pipeline vai da ideia ao código sem parar.
   > 3. **Outro**: descreva o que precisa.

Persista a escolha em `newproject_progress.mode` (`"guiado"` ou `"expresso"`) junto com o brief. Em modo expresso, siga para a seção "Modo expresso" deste documento; a coleta de brief acontece dentro da entrevista única.

## Coleta de brief

Se o usuário passou argumento livre ao `/reversa-new`, use como brief inicial. Em ambos os casos, antes de salvar o brief, liste num só bloco as decisões do dono abertas de [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md), cada uma com seu padrão, e grave as respostas na seção `## Decisões do dono` do brief. Acrescente cada resposta como a linha `OD-<n> | resposta | YYYY-MM-DD | reversa-new` em `.reversa/owner-decisions.md`, com a resposta no idioma do chat (ao criar o arquivo, escreva antes a linha de cabeçalho de `owner-decisions.md`). Este skill, com o Drafter, é o dono do registro: uma resposta nomeada de `OD-2` ou `OD-5`, ou `OD-2` assumido pelo padrão do runner embutido, vai para a linha de `<output_folder>/stack.md` como `approved`. Sem argumento, pergunte também:

> "Olá `<user_name>`. O que você quer construir? Descreva em uma frase ou parágrafo curto."

Salve o brief em `_reversa_sdd/newproject-brief.md`:

```markdown
# Brief inicial, /reversa-new

> Selo 🟡 PLANEJADO. Documento de entrada do time Code New Project Agents.

**Data:** <ISO 8601>
**Usuário:** <user_name>

## Ideia original
<texto do brief>

## Decisões do dono

| ID | Resposta | Data |
|---|---|---|

---
Gerado por /reversa-new em <ISO 8601>
```

Grave o arquivo inteiro numa única operação, em UTF-8 sem BOM.

Grave `newproject_progress` em `.reversa/state.json` pelo helper `write` do dono:

```json
{
  "newproject_progress": {
    "mode": "<guiado | expresso>",
    "stage": "ideator",
    "started_at": "<ISO 8601>",
    "last_checkpoint_at": "<ISO 8601>",
    "completed_stages": [],
    "brief": "<primeiros 200 caracteres do brief>"
  }
}
```

Estágios possíveis de `stage`: `ideator`, `researcher`, `drafter`, `spec-sdd` e, apenas em modo expresso, `forward-requirements`, `forward-plan`, `forward-todo`, `forward-coding`. Ambos os modos terminam em `done`.

## Executando o pipeline (modo guiado)

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root in both modes. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Use the Drafter's PRD and stack record in both handoffs.
In guided mode, defer unresolved stack choices to Plan unless a specification already depends on one.
Never resolve a required choice from an example, a blank answer, or `CONTINUAR`; the only exception is an `OD-2` defaulted to the built-in runner, as `owner-decisions.md` says.

Para cada agente do pipeline:

1. Diga ao usuário: "Iniciando o **<nome do agente>**, ele vai <o que faz>."
2. Leia o `SKILL.md` inteiro da pasta irmã do agente e siga as instruções no contexto atual. Se faltar, informe o caminho esperado e pare. No modo guiado, este orquestrador recebe o `CONTINUAR` da etapa concluída e persiste o checkpoint antes de encaminhar.
3. Após o agente concluir e o usuário ter respondido CONTINUAR, grave `newproject_progress` em `.reversa/state.json` pelo helper `write` do dono:
   - `stage` para o nome do próximo agente
   - Adicione o agente recém-concluído a `completed_stages`
   - Atualize `last_checkpoint_at`
4. Use o mesmo `CONTINUAR` para iniciar o próximo estágio. Não peça outra confirmação de handoff. Mantenha as decisões próprias da próxima etapa.

A sequência é fixa:

| Ordem | Agente | Output | Próximo stage no state |
|---|---|---|---|
| 1 | reversa-ideator | `_reversa_sdd/ideation.md` | `researcher` |
| 2 | reversa-researcher | `_reversa_sdd/personas.md` | `drafter` |
| 3 | reversa-drafter | `_reversa_sdd/prd.md` | `spec-sdd` |
| 4 | reversa-spec-sdd | `_reversa_sdd/sdd/<componente>.md` | `done` |

## Handoff final (modo guiado)

Quando o `reversa-spec-sdd` concluir, atualize `stage` para `done` e exiba o relatório final:

> `<user_name>`, o pipeline `/reversa-new` terminou. Artefatos gerados em `_reversa_sdd/`:
>
> - `newproject-brief.md`, brief original
> - `ideation.md`, brainstorm da ideia
> - `personas.md`, personas e jornadas
> - `prd.md`, documento de requisitos do produto
> - `sdd/*.md`, specs SDD por componente, com score automático
>
> Todos os artefatos têm selo 🟡 (planejado). Próximo passo: rodar `/reversa-forward`, que vai consumir esses artefatos e iniciar o ciclo de evolução até o código.
>
> Digite **CONTINUAR** para iniciar `/reversa-forward`, ou pause aqui.

## Ao receber CONTINUAR

No modo guiado, releia `.reversa/state.json#newproject_progress` e confronte o checkpoint com o artefato da etapa atual. Se a etapa estiver concluída, avance uma vez na sequência guiada; se estiver pendente, retome a etapa em vez de pulá-la. Com todas as specs prontas, siga com `reversa-forward`. Não use `CONTINUAR` para preencher decisão pendente de um agente.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.

## Modo expresso

O modo expresso executa os mesmos agentes do modo guiado e, ao final das specs, emenda automaticamente no ciclo forward até o código. Todas as decisões são coletadas em uma **entrevista única no início**, no mesmo padrão do `/reversa-autonomous`. Depois do INICIAR, você só para nos casos da lista fechada "Paradas legítimas".

### Entrevista única

Antes de montar a entrevista, leia o handoff concluído conforme «Reaproveitamento da ideação» em [`reversa-ideator/SKILL.md`](../reversa-ideator/SKILL.md).
Na ausência de um brief explícito, derive o brief da opção aprovada em `decision.md` e do escopo mínimo de `pre-spec.md`, quando presente.

Monte a entrevista com apenas as perguntas ainda não respondidas (o que já está persistido em `state.json` não é refeito). Use o mecanismo de menu interativo da engine; em engines sem suporte, menus numerados. Blocos, nesta ordem:

1. **Dados de instalação (condicional):** se `user_name` estiver vazio, colete em um único bloco: nome do usuário, idioma do chat, idioma dos documentos e nome do projeto.
2. **Brief (condicional):** pergunte «O que você quer construir?» só se não houver brief explícito nem handoff concluído.
   Salve o brief explícito, derivado ou informado em `newproject-brief.md` como no fluxo normal.
3. **Ideação (bloco único):** confirme as respostas pré-preenchidas e pergunte só pelas lacunas: problema, valor, alternativas, público, métrica e premissas.
   Preserve o escopo mínimo, as exclusões e o critério de pronto do `pre-spec.md`.
   Não trate o critério como métrica se ele não fornecer uma.
   Aceite «não sei» como `🟡 [INDEFINIDO, validar com usuário]`.
4. **Personas:** quantas personas (1 a 3, padrão 1) e, se mais de uma, o perfil de cada em uma frase. Contexto, nível técnico, objetivo final e jornada serão inferidos do brief e do bloco de ideação, sem novas perguntas.
5. **Cobertura do PRD:** collect time, budget, compliance, external dependencies, and explicit non-goals.
   For stack choices already necessary for the MVP, let the owner specify a value, approve a recommendation, or delegate a scoped decision.
   Record each choice and its authority in Current stack before a phase relies on it.
   An unanswered choice stays unresolved.
   Liste também, num só bloco, as decisões do dono abertas de [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md), cada uma com seu padrão, sem `OD-9` (a lista fechada de paradas define as paradas); resposta em branco aceita os padrões; grave as respostas na seção `## Decisões do dono` de `newproject-brief.md` e acrescente cada uma em `.reversa/owner-decisions.md` como no guiado; a leitura de `stack-record.md` e `engineering-defaults.md` pedida em "Executando o pipeline" vale também neste modo.
6. **Lacunas durante a execução:** no modo expresso, faça sempre este bloco; o `answer_mode` gravado pelo instalador não conta como resposta.

   > Se surgirem dúvidas não bloqueantes no meio do caminho, o que prefiro fazer?
   >
   > 1. **Não parar** (padrão): registro cada dúvida, marco 🟡 e sigo com a premissa mais segura. Você revisa depois.
   > 2. **Parar e perguntar**: pauso e pergunto no chat a cada dúvida.
   > 3. **Outro**: descreva.

   Grave pelo helper `write` do dono em `state.json` → `answer_mode` (`file` para a opção 1, `chat` para a 2).
7. **Confirmação única:** apresente o plano completo (ideator → researcher → drafter → spec-sdd → requirements → plan → to-do → coding) e, só quando o plano for modificar ou apagar um arquivo pré-existente, a política de edição do legado atual de `.reversa/reversa-config.json` e o snippet que o usuário salvaria com os globs planejados (`{"version": 1, "allowLegacyEdits": true, "allowedPaths": ["src/**", "tests/**"]}`, com os caminhos reais do plano), e encerre:

   > "[Nome], respostas registradas. Vou executar de ponta a ponta, da ideia ao código, sem parar, exceto por necessidade real. Digite **INICIAR** para começar (ou ajuste as respostas antes)."

Após o INICIAR, grave os campos em `.reversa/state.json` pelo helper `write` do dono, salve `newproject-brief.md` (como em "Coleta de brief") com uma seção `## Respostas da entrevista` que guarda as respostas dos blocos 3 a 6, grave o primeiro `newproject_progress` (`mode: "expresso"`, `stage: "ideator"`) e comece.

### Execução expressa

A sequência de agentes é a mesma do modo guiado, com estes overrides (em conflito com o SKILL.md de um agente, este documento vence):

1. **Nenhum CONTINUAR.** Os agentes terminam sugerindo o próximo passo e pedindo CONTINUAR; em modo expresso, o orquestrador é quem responde: prossiga imediatamente para o próximo estágio.
2. **reversa-ideator:** não entrevista de novo. Sintetiza `ideation.md` com as respostas confirmadas e o `pre-spec.md` reaproveitado no bloco de ideação, mantendo o escopo, as exclusões e as lacunas não resolvidas.
3. **reversa-researcher:** não pergunta. Usa a contagem e os perfis da entrevista, infere contexto, nível técnico, objetivo final e jornada (5 a 7 passos) a partir do material existente, sem loop de confirmação da jornada.
4. **reversa-drafter:** pula as perguntas de cobertura, usa o bloco 5 da entrevista. Gaps viram `[INDEFINIDO]`.
5. **reversa-spec-sdd:** a decomposição em componentes não pede confirmação (ela é registrada no relatório final expresso). A Fase 1 (entrevista por componente) vira inferência do PRD. A iteração por score continua automática: score 60 a 79 corrige gaps sem confirmar com o usuário; limite de 3 iterações mantido.
6. **Checkpoints continuam obrigatórios:** grave `newproject_progress` pelo helper `write` do dono após cada estágio, incluindo os estágios `forward-*`.

### Ponte para o ciclo forward

Ao concluir o `reversa-spec-sdd`, NÃO pare no handoff. Atualize `stage` para `forward-requirements` e continue:

1. **reversa-requirements** com argumento derivado da seção "Escopo (in)" do `prd.md`: a primeira feature é o MVP descrito no PRD. Overrides:
   - `[DÚVIDA]`: tente resolver pelas specs SDD.
   - Registre as dúvidas de interação restantes sem aplicar o limite de três.
2. **reversa-clarify é pulado.** Keep unresolved interaction and stack choices as blockers, not roadmap assumptions.
   Do not use the orchestrator's `CONTINUAR` to resolve them.
3. **reversa-plan** and **reversa-to-do** use the same greenfield inputs as the guided route.
4. **reversa-coding** em cenário greenfield, que o próprio skill já suporta nativamente: a âncora é `<output_folder>/prd.md` mais pelo menos uma spec em `<output_folder>/sdd/` (no lugar de `architecture.md` + `domain.md`), e `legacy-impact.md`/`regression-watch.md` se adaptam conforme descrito no SKILL.md do coding. Reforço do modo expresso:
   - Escrita de código: sem depender da política de edição do legado, o coding pode criar arquivos novos no projeto e editar arquivos criados por ele mesmo nesta execução (rastreados em `progress.jsonl`). Modificar ou apagar arquivo pré-existente ao pipeline depende da política e é parada legítima, nunca ação silenciosa.
5. **audit e quality** continuam opcionais e fora do caminho expresso.

Ao final do coding com todas as ações `[X]`, atualize `stage` para `done` e exiba o relatório final expresso.

### Paradas legítimas (lista fechada)

1. **`answer_mode = "chat"`:** dúvidas dos agentes pausam, porque o usuário pediu.
2. **Erro irrecuperável:** falha de IO, `state.json` corrompido, pasta de saída sem permissão de escrita. Explique o erro e o que corrigir.
3. **Ação do `reversa-coding` falhou:** a fase para e o problema é relatado, comportamento herdado do coding.
4. **Risco non-destructive:** qualquer ação que exigiria modificar ou apagar arquivo pré-existente do projeto.
5. **Após compactação ou resumo:** recupere do disco a posse, o checkpoint, os artefatos da etapa e o `SKILL.md` instalado. Pare apenas se a evidência ou uma decisão obrigatória faltar; uma decisão do dono aberta não é parada: aplique o padrão como `default (not confirmed)`.

6. **Interação não resolvida:** registre `[DÚVIDA]` em `requirements.md` e bloqueie a ação afetada e suas dependentes.
   Continue apenas trabalho independente; pause se não houver como avançar sem a decisão.
   O modo expresso não autoriza escolher um comportamento novo por padrão.

7. **Stack not resolved:** reuse compatible existing technology first.
   Use scoped delegation only when the owner granted it.
   Otherwise record `[DÚVIDA]`, block only affected work, and continue independent authorized actions.

8. **Política de edição bloqueada:** só quando uma ação precisa modificar ou apagar arquivo pré-existente e o coding recusa o caminho fora da política; mostre o caminho, a config atual e o snippet, e pare até o usuário editar a config.

For other nonblocking gaps, record the premise and continue.

### Relatório final expresso

Report unresolved stack choices and delegated selections separately from assumptions.

1. Artefatos de spec em `<output_folder>/` e artefatos da feature em `<forward_folder>/<NNN>-<short-name>/`, com caminhos.
2. Tabela de specs SDD com scores e iterações.
3. Decomposição em componentes adotada (já que não foi confirmada no meio do caminho).
4. Ações executadas pelo coding (N de M) e arquivos de código criados.
5. Contagem de `[INDEFINIDO]`, premissas 🟡 adotadas e dúvidas registradas, com pedido explícito para o usuário revisar.
6. Próximos passos: rodar `/reversa` para extrair specs 🟢 do código recém-criado e fechar o ciclo, ou `/reversa-docs` para documentação viva.

## Idiomas

Respeite `chat_language` e `doc_language` de `state.json`. Mensagens ao usuário no `chat_language`. Conteúdo dos artefatos no `doc_language`.

## Retomada após compactação

Após resumo, compactação ou retomada, releia o checkpoint, os artefatos da etapa e o `SKILL.md` instalado em sua íntegra. Verifique a posse conforme [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md). Nunca tente prever a perda de contexto.

## Regra absoluta

Nunca apague, modifique ou sobrescreva arquivos pré-existentes do projeto do usuário. O Reversa escreve APENAS em `.reversa/`, `_reversa_sdd/` e, no modo expresso (estágios forward), `_reversa_forward/`. O código de aplicação criado pelo `reversa-coding` no modo expresso é sempre arquivo NOVO ou arquivo criado pelo próprio pipeline nesta execução, nunca modificação de arquivo pré-existente. Em re-execução opção 2 ou 3, só sobrescreve dentro de `_reversa_sdd/` após confirmação explícita.

## Saída final

No modo guiado, toda transição entre agentes termina com:

> Digite **CONTINUAR** para prosseguir com `<próximo agente>`.

Nunca avance automaticamente. O usuário decide cada passo.

No modo expresso, a única confirmação é o **INICIAR** da entrevista única. Depois dela, os handoffs são respondidos pelo orquestrador e o fluxo só para nos casos da lista fechada "Paradas legítimas".
