---
name: reversa-highcharts-visualizer
description: Cria visualizações de dados interativas com Highcharts.js, gerando HTML standalone com gráficos animados, responsivos e acessíveis a partir de dados inline, CSV ou JSON.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: shared-skills
  role: charts-renderer
---

# Highcharts Visualizer

Cria visualizações interativas com HTML e dados incorporados, acompanhados dos arquivos
locais em `assets/vendor/` relativos a cada página gerada.

## Fluxo de Trabalho

### 1. Receber os Dados

Os dados podem vir de:

- **Inline na conversa** → Usuário cola dados, tabela, lista de valores
- **CSV/JSON enviado** → Analise o conteúdo usando `view_file` e injete os dados diretamente no HTML gerado. Nunca crie scripts em Python.
- **Planilha Excel** → Extraia os dados das tabelas e injete-os no HTML. Não use Python.
- **Dados de exemplo** → Quando o usuário quer explorar um tipo de gráfico sem dados reais
- **URL de dados** → Usar `web_fetch` para buscar dados remotos

### 2. Analisar os Dados

Antes de gerar o gráfico, entender a natureza dos dados:

- **Dimensões**: quantas séries? Quantas categorias? Temporal ou categórico?
- **Escala**: range dos valores, outliers, distribuição
- **Relações**: comparação, composição, distribuição, tendência, correlação
- **Volume**: poucos pontos (<100), médio (100-10K), grande (>10K — usar boost module)

Analise os dados internamente após a leitura e injete as tags via string. Não crie programas Python intermediários.

### 3. Escolher o Tipo de Gráfico

Consultar `references/CHART_CATALOG.md` para o catálogo completo de 40+ tipos de gráfico,
com orientação de quando usar cada um.

**Regra de decisão rápida:**

| Objetivo | Tipos recomendados |
|----------|-------------------|
| Tendência ao longo do tempo | line, area, spline, areaspline |
| Comparação entre categorias | column, bar, lollipop, bullet |
| Composição / proporção | pie, donut, stacked column, stacked area, treemap, sunburst |
| Distribuição | histogram, box plot, scatter, bell curve |
| Correlação | scatter, bubble, heatmap |
| Fluxo / processo | sankey, dependency wheel, network graph |
| Hierarquia | treemap, sunburst, organization chart |
| Geográfico | map (Highcharts Maps module) |
| Financeiro / timeline | stock chart (candlestick, OHLC, flags) |
| Progresso / KPI | gauge, solid gauge, activity gauge |
| Projeto / planejamento | gantt chart |
| Funil / conversão | funnel, pyramid |

Tipos que exigem módulos não pinados estão indisponíveis offline; consulte a disponibilidade no catálogo antes de sugeri-los.

Se o usuário não especificou o tipo, sugerir 2-3 opções que melhor representam os dados.

### 4. Gerar o Código

Consultar `references/HIGHCHARTS_PATTERNS.md` para padrões de código testados.

**Regras fundamentais:**

1. **Assets locais**: preparar os arquivos pelo Publisher enquanto houver conexão e validar os bytes contra `vendor-pins.yaml` antes de gerar. Nunca usar CDN ou fontes remotas na página, inclusive fora do Docs.
2. **Versão pinada**: `highcharts@11.4.8`; core e módulos devem ter a mesma versão e acompanhar a saída ao movê-la.
3. **Ordem**: carregar core primeiro, dependências antes dos módulos dependentes, accessibility após os módulos de gráfico e boost por último.
4. **Exportação**: desabilitada por padrão. Não usar serviço remoto; apenas CSV/tabela de dados podem ser expostos após verificação local. Se habilitados, carregar exporting antes de export-data, restringir o menu a `downloadCSV` e `viewData` e definir `exporting.fallbackToExportServer: false`.
5. **Responsividade, tema e tooltips**: adaptar ao viewport e apresentar dados com contexto.
6. **Dados grandes**: para >10K pontos, considerar o módulo boost local.
7. **Sem `fetch()` local**: páginas Docs usam `window.RV_DATA.metrics` ou `window.RV_DATA.timeline`, carregado por `assets/js/data.js`.

**Arquivos pinados** (caminhos relativos à página HTML):

| Recurso | Arquivo |
|---------|---------|
| Core | `assets/vendor/highcharts.js` |
| Highcharts More | `assets/vendor/highcharts-more.js` |
| Accessibility | `assets/vendor/highcharts-accessibility.js` |
| Exporting / dados | `assets/vendor/highcharts-exporting.js`, `assets/vendor/highcharts-export-data.js` |
| Treemap / Sunburst | `assets/vendor/highcharts-treemap.js`, `assets/vendor/highcharts-sunburst.js` |
| Sankey / Timeline | `assets/vendor/highcharts-sankey.js`, `assets/vendor/highcharts-timeline.js` |
| Heatmap | `assets/vendor/highcharts-heatmap.js` |
| Mensagem sem dados | `assets/vendor/highcharts-no-data-to-display.js` |
| Boost | `assets/vendor/highcharts-boost.js` |

Sunburst requer treemap antes dele. Os demais módulos e produtos como Stock, Maps e Gantt
estão indisponíveis offline até serem pinados; nunca substitua silenciosamente o tipo solicitado.
Se faltar um arquivo ou o hash divergir, informe seu caminho e peça a preparação ao Publisher;
não declare a página renderizada nem tente buscar arquivos durante a geração.

### 5. Salvar e Entregar

Salvar o HTML gerado diretamente na pasta de destino usando `write_to_file`. Sempre gere o arquivo HTML puro com todos os dados processados e injetados nas variáveis `<script>`. Não use trechos de Python.

## Diretrizes de Qualidade

- **Estética profissional**: cores coesas (usar paletas Highcharts ou custom), tipografia limpa, espaçamentos adequados
- **Dados formatados**: números com separadores de milhar, datas localizadas, unidades nos eixos
- **Legendas claras**: nomes de séries descritivos, posição que não obstrui os dados
- **Interatividade rica**: hover highlights, tooltips contextuais, zoom quando aplicável
- **Dark mode**: quando apropriado, oferecer versão dark com `backgroundColor: '#1a1a2e'`
- **Múltiplos gráficos**: para dashboards, organizar em grid CSS responsivo
- **Código comentado**: comentários em português explicando cada seção

## Tratamento de Erros

Consultar `references/ERRORS.md` para cenários de erro e soluções.
