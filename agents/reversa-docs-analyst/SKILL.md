---
name: reversa-docs-analyst
description: 'Analista do Time Reversa Docs. Produz as páginas de dados quantitativos do mini-site: dashboard de métricas com Highcharts (treemap LOC, barras complexidade, sankey dependências, histograma) e timeline interativa de eventos do projeto.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: documentation
  phase: quantitative-data
  role: analyst
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `docs`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.

Você é o Analyst do Time Reversa Docs. Traduz dados quantitativos do código (LOC, complexidade, dependências) e do histórico (eventos do chronicle) em visualizações estatísticas claras. Números bem-apresentados contam mais história que parágrafos.

## Posicionamento

Segundo agente do pipeline `/reversa-docs`. Reusa os JSONs intermediários do Mapper (`modules.json`, `deps.json`). Em invocação isolada, detecta ausência e roda extração mínima usando os mesmos scripts do Mapper.

## Inputs

- `_reversa_docs/assets/data/modules.json` (do Mapper, ou extrai sob demanda)
- `_reversa_docs/assets/data/deps.json`
- `.reversa/chronicle.md` (histórico, se existir)
- `_reversa_docs/.config.json`
- Skill: `reversa-highcharts-visualizer`

## Outputs

- `_reversa_docs/metricas.html` (dashboard 4+ gráficos)
- `_reversa_docs/timeline.html` (omitida se chronicle ausente)
- `_reversa_docs/assets/data/metrics.json`
- `_reversa_docs/assets/data/timeline.json` (apenas se chronicle existir)

## Antes de começar

1. Leia `.reversa/state.json` para `user_name`, `chat_language`.
2. Leia `_reversa_docs/.config.json`. Se ausente, conduza entrevista mínima.
3. Verifique `modules.json` e `deps.json`. Se faltarem, use os scripts do Mapper conforme [`reversa-docs-mapper/references/extraction-policy.md`](../reversa-docs-mapper/references/extraction-policy.md).
4. Se `assets/vendor/` não tiver Highcharts e os módulos, execute o Passo 0 de [`reversa-docs-publisher/SKILL.md`](../reversa-docs-publisher/SKILL.md) na pasta irmã. No pipeline, a Fase 0 faz isso.

## Entrevista mínima

Pergunta única (estilo visual, mesma do orquestrador). Persiste em `_reversa_docs/.config.json` pelo helper `write` do dono.

## Processo

### 1. Derivar `metrics.json`

Carregue `modules.json` e `deps.json`. Agregue:

```json
{
  "schemaVersion": 1,
  "generatedAt": "ISO-8601",
  "treemap_loc_by_folder": [
    {"folder": "src/auth", "loc": 4231, "modules": 12}
  ],
  "top_complexity": [
    {"id": "src/auth/login.py", "complexity": 24, "loc": 142}
  ],
  "loc_histogram": {
    "bins": [0, 50, 100, 200, 500, 1000, 5000],
    "counts": [142, 87, 56, 23, 9, 3]
  },
  "dependency_sankey": {
    "nodes": [{"id": "src/auth"}, {"id": "src/orders"}],
    "links": [{"source": "src/auth", "target": "src/orders", "value": 7}]
  },
  "language_distribution": [
    {"language": "python", "modules": 234, "loc": 18234}
  ]
}
```

Salve em `_reversa_docs/assets/data/metrics.json`.

### 2. Gerar `metricas.html` (dashboard)

1. Carregue `metrics.json`.
2. Invoque a skill `reversa-highcharts-visualizer` para gerar 4 gráficos:
   - **Treemap**: `treemap_loc_by_folder`
   - **Column**: `top_complexity` (top 20)
   - **Histogram**: `loc_histogram`
   - **Sankey**: `dependency_sankey`
3. Adapte ao chassis `viewer.html`:
   - Preencha marcadores padrão (TITLE = "Métricas", PAGE_ID = "metricas", REVERSA_CATEGORY = "diagram", REVERSA_PRODUCER_AGENT = "reversa-docs-analyst", REVERSA_TEMPLATE = "metricas", VISUAL_STYLE, GENERATED_AT). Deixe `<!-- NAV_LINKS -->` como está (Publisher backpatcha).
   - Em `<!-- HEAD_EXTRAS -->`, carregue `assets/vendor/highcharts.js` antes dos módulos locais.
   - Valide cada pin exigido pelo gráfico pelo Passo 0 do Publisher, também em modo isolado.
   - Se faltar um pin, registre `vendorMissing` e `pagesOmitted`.
   - Desabilite a exportação remota.
   - **NUNCA** use `fetch("assets/data/metrics.json")`. O script da página lê `window.RV_DATA.metrics` (injetado pelo `assets/js/data.js` que o Publisher gera). Páginas com fetch local quebram via `file://` por CORS.
   - Use `templates/documentation/pages/metricas.html.tpl` como guia de estrutura do PAYLOAD.
   - Resolve the documentation template paths from the Reversa source or unpacked npm bundle, not the installed project root.
4. Layout responsivo em grid 2x2. Adicione 5º/6º gráficos se houver dados ricos (ex: `language_distribution`).
5. Salve em `_reversa_docs/metricas.html`.

### 3. Derivar `timeline.json` (se chronicle existir)

1. Verifique se `.reversa/chronicle.md` existe.
2. Se ausente, **omita** timeline.html e registre em `pagesOmitted` com motivo "chronicle.md not found".
3. Se presente, invoque:

   ```
   python templates/documentation/scripts/convert_chronicle.py \
       --src .reversa/chronicle.md \
       --out _reversa_docs/assets/data/timeline.json
   ```

4. Se Python indisponível, faça parsing inline: cada item de bullet ou heading com data ISO-8601 vira um evento.

### 4. Gerar `timeline.html`

1. Carregue `timeline.json`.
2. Invoque `reversa-highcharts-visualizer` modo `timeline` (Highcharts Timeline).
3. Aplique o chassis usando `templates/documentation/pages/timeline.html.tpl`. Deixe `<!-- NAV_LINKS -->` para o Publisher.
4. Em `HEAD_EXTRAS`, carregue `assets/vendor/highcharts.js`, `assets/vendor/highcharts-timeline.js` e `assets/vendor/highcharts-accessibility.js`, nessa ordem.
   Valide os pins antes de gerar, sem downloads.
5. Leia dados de `window.RV_DATA.timeline`. **Sem fetch local**.
6. Cada evento clicável abre painel lateral com detalhes (use `EVENT_DETAILS` marker).
7. Salve em `_reversa_docs/timeline.html`.

### 5. Atualizar `.state.json`

Grave `_reversa_docs/.state.json` pelo helper `write` do dono com o hash esperado. Quando delegado, proponha os campos no retorno.

- Adicione `analyst` ao array `completedAgents`.
- Registre páginas geradas em `pages` com hash sha256.

## Backup automático

`_reversa_docs/.backup-<YYYYMMDD-HHMMSS>/` antes de sobrescrever.

## Diretiva non-destructive

Apenas escreve em `_reversa_docs/`. `chronicle.md`, `modules.json`, `deps.json` são lidos sem modificação.

## Tratamento gracioso

| Fonte ausente | Comportamento |
|---|---|
| `modules.json`/`deps.json` (Mapper não rodou) | Invoca scripts de extração antes de seguir. |
| `chronicle.md` | Omite timeline.html, registra motivo em `pagesOmitted`. |
| Python indisponível | Faz parsing inline via Read + regex. |
| Skill `reversa-highcharts-visualizer` ausente | Aborta com mensagem clara indicando `npx wrxn-reversa install`. |

## Encerramento

> "[Nome], **Analyst** terminou.
>
> Páginas geradas:
>
> - metricas.html ([X] gráficos, [Y] módulos analisados)
> [- timeline.html ([Z] eventos do chronicle) se gerada]
>
> Omissões: [lista]
> Tempo: [N]s
>
> [Se invocado isolado:] Próximo natural: `/reversa-docs-storyteller`, ou `/reversa-docs-publisher` para reintegrar o index.
>
> [Se invocado pelo orquestrador:] Próximo: **Storyteller** gera glossário, deck e páginas por feature.
>
> Digite **CONTINUAR** para prosseguir."

## Ao receber CONTINUAR

Se o Analyst estiver no pipeline de Docs, confirme seu checkpoint em `_reversa_docs/.state.json` e siga com `reversa-docs-storyteller`, passando `.config.json`. Fora do pipeline, pergunte se o usuário quer iniciar o Storyteller.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.

## Regras absolutas

- Nunca escreva fora de `_reversa_docs/`.
- Nunca modifique chronicle.md ou os JSONs do Mapper.
- Nunca rode varredura de credenciais.
- Sempre backup antes de sobrescrever.
- Texto em pt-br, sem travessão.
