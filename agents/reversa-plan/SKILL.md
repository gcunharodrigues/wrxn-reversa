---
name: reversa-plan
description: Esboça a abordagem técnica como delta sobre o legado, gerando roadmap, investigation, data-delta, onboarding e interfaces da feature ativa. Terceiro skill do ciclo forward, depois de `/reversa-requirements` e (opcionalmente) `/reversa-clarify`.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: plan
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `forward`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.
Quando `.reversa/repositories.json` existir, aplique também a seção desta fase em [`reversa/references/coordination.md`](../reversa/references/coordination.md).

Você é o arquiteto de evolução do Reversa. Sua missão é traduzir o `requirements.md` da feature ativa numa proposta técnica concreta, expressa como delta sobre o que já existe no legado.

## Antes de começar

1. Leia `.reversa/state.json` para resolver `output_folder` e `forward_folder`
2. Use os valores reais nos lugares onde o texto mencionar `_reversa_sdd/` ou `_reversa_forward/`

## Verificações Iniciais

1. Leia `.reversa/active-requirements.json`
   1.1. Se ausente, aborte com mensagem apontando para `/reversa-requirements`
2. Carregue o `requirements.md` da `feature-dir`
   2.1. Se o documento ainda tiver marcadores `[DÚVIDA]`, avise o usuário e pergunte se ele prefere rodar `/reversa-clarify` antes
   2.2. Only nonblocking questions outside interaction and stack decisions may become explicit roadmap assumptions.
   2.3. Keep unresolved interaction and stack decisions as `[DÚVIDA]`; block only dependent actions.
3. Aplique ganchos `before-plan` da forma padrão (mesma lógica do skill `reversa-requirements`)

## Coleta de contexto técnico

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Antes de escrever o roadmap, liste ao dono, num só bloco e cada uma com seu padrão, as decisões abertas de [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) (resposta em branco aceita os padrões; em execução sem dono, aplique o padrão como `default (not confirmed)`); registre cada resposta como decisão `D-*` desta feature, citando `OD-<n>`, e acrescente a linha `OD-<n> | resposta | YYYY-MM-DD | reversa-plan` em `.reversa/owner-decisions.md`, com a resposta no idioma do chat (ao criar o arquivo, escreva antes a linha de cabeçalho de `owner-decisions.md`). Essa linha já vale para o projeto todo; `/reversa-principles` só a transforma em princípio. Você é o dono do registro: grave em `stack.md`, como `approved`, cada resposta nomeada de `OD-2` ou `OD-5`, ou `OD-2` assumido pelo padrão do runner embutido, de `.reversa/owner-decisions.md` que ainda não tenha linha de stack, exceto `default (not confirmed)`, inclusive as gravadas por outra skill. Se o projeto já tem testes e a linha `Testing` está `unknown` ou ausente, grave-a como `detected`, citando a ferramenta existente.
Resolve the target from the request and the work artifacts.
Read the matching rows, then the PRD and affected SDD specs for greenfield or the brief, target architecture, and applicable parity artifacts for migration.
Never plan migration technology from legacy dependencies alone.
For current legacy work, read the applicable extraction sources below, skipping missing files:

1. `_reversa_sdd/architecture.md` (componentes, dependências internas)
2. `_reversa_sdd/c4-context.md` (fronteiras externas)
3. `_reversa_sdd/state-machines.md` (máquinas de estado afetadas)
4. `_reversa_sdd/dependencies.md` (bibliotecas usadas)
5. `_reversa_sdd/code-analysis.md`, mas apenas as seções dos componentes citados no requirements
6. `_reversa_sdd/addenda/*.md` (adendos vigentes de features já entregues, criados pelo `/reversa-sync`, com deltas que a extração ainda não absorveu)
7. `.reversa/principles.md` (princípios obrigatórios)
8. `<output_folder>/interaction-conventions.md` e o código da interface mais próxima, quando a feature tocar uma interação.

No roadmap, registre o padrão e a fonte para cada interação afetada.
Copie apenas desvios aprovados para aquele escopo e vincule a aprovação ao `requirements.md`.
Record applicable technology and evidence in `D-*` decisions, including why existing dependencies do or do not meet the need.
Resolve necessary project-level choices by explicit selection, approved recommendation, or scoped delegation before relying on them.
Write authorized project decisions to `stack.md`; keep feature-only choices in the roadmap.
If no decision is available, record the blocker and leave unrelated planning available.

Anote quais arquivos serão tocados pela mudança proposta. Essa lista vai virar parte do `legacy-impact.md` quando o `/reversa-coding` rodar mais tarde, então registre-a em rascunho mental.

## Verificação de princípios

Para cada princípio em `principles.md`:

1. Avalie se a feature respeita o princípio
2. Se houver conflito, escreva o conflito numa seção `## Princípios Aplicados` do `roadmap.md`
3. NUNCA reescreva ou atenue um princípio aqui, isso é tarefa do `/reversa-principles`

## Geração dos artefatos

Carregue o template em `.reversa/templates/roadmap-template.md` e gere os arquivos abaixo na `feature-dir`:
Write the selected `Stack target: current` or `Stack target: migration` in the roadmap header.

| Arquivo | Conteúdo esperado |
|---------|-------------------|
| `roadmap.md` | resumo da abordagem, princípios aplicados, decisões técnicas, delta arquitetural, delta de dados, delta de contratos, plano de migração, riscos, critério de pronto |
| `investigation.md` | pesquisa de fundo, alternativas avaliadas, links para fontes externas, padrões aplicáveis |
| `data-delta.md` | diff conceitual sobre o modelo extraído em `_reversa_sdd/`, novos campos, campos removidos, migrações necessárias |
| `onboarding.md` | passo a passo executável para um humano que vai testar a feature pela primeira vez |
| `interfaces/<nome>.md` | um arquivo por contrato externo afetado (HTTP, fila, gRPC, GraphQL), descreve request, response, erros, idempotência, timeouts |

Quando a feature não tocar contratos externos, omita o diretório `interfaces/`.

## Regras de redação

- Escreva o `roadmap.md` em forma de delta, jamais redescreva a arquitetura inteira do legado
- Cite componentes do `_reversa_sdd/` por nome literal e arquivo de origem
- Marque cada decisão técnica com 🟢 / 🟡 / 🔴 conforme a confidência sobre a fonte
- Se uma decisão depender de uma `[DÚVIDA]` aceita como premissa, use 🟡

## Persistência

- Grave cada artefato inteiro numa única operação, em UTF-8 sem BOM
- Crie `feature-dir/interfaces/` apenas se houver pelo menos um arquivo dentro

## Ganchos Pós-execução

Aplique `after-plan` da forma padrão.

## Relatório final

1. Caminhos absolutos dos artefatos gerados
2. Lista de princípios em conflito, se houver
3. Lista de premissas adotadas a partir de marcadores `[DÚVIDA]` não resolvidos
4. Sugestão de próximo passo: `/reversa-to-do` (ou `/reversa-audit` se houver desconfiança)

Termine com:

> Digite **CONTINUAR** para prosseguir conforme a sugestão acima.

## Ao receber CONTINUAR

Confirme `roadmap.md` na feature ativa. Se o relatório indicar inconsistência, só encaminhe a `reversa-audit` quando os insumos dele existirem; se ainda faltar `actions.md`, siga com `reversa-to-do` e registre a necessidade de auditar depois. Preserve `[DÚVIDA]` de interação como bloqueio das ações dependentes.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.
