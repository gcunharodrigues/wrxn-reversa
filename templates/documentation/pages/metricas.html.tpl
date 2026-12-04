<!--
  Template: metricas.html
  Produtor: reversa-docs-analyst
  Skill invocada: highcharts-visualizer
  Page ID: metricas
  Categoria reversa: diagram
  Dados consumidos: assets/data/metrics.json

  Marcadores:
  - HEAD_EXTRAS: scripts locais relativos à página, nesta ordem:
                 assets/vendor/highcharts.js, highcharts-treemap.js,
                 highcharts-sankey.js e highcharts-accessibility.js (todos em
                 assets/vendor/, preparados e validados pelo Publisher, versão 11.4.8).
                 Se o histograma usar séries histogram, ele está indisponível offline
                 até histogram-bellcurve ser pinado; não substituir silenciosamente.
                 Exportação desabilitada; nunca usar serviço remoto.
  - CHART_TREEMAP: container do treemap LOC
  - CHART_COMPLEXITY: container das barras top 20
  - CHART_HISTOGRAM: container do histograma
  - CHART_SANKEY: container do sankey de dependências
  - SCRIPTS: monta os charts a partir de window.RV_DATA.metrics (sem fetch local)
-->

<!-- PAYLOAD_START -->
<section class="reversa-doc-dashboard" data-layout="grid-2x2">
    <article class="reversa-doc-chart">
        <h2>LOC por pasta</h2>
        <div id="chart-treemap"><!-- CHART_TREEMAP --></div>
    </article>
    <article class="reversa-doc-chart">
        <h2>Top 20 complexidade</h2>
        <div id="chart-complexity"><!-- CHART_COMPLEXITY --></div>
    </article>
    <article class="reversa-doc-chart">
        <h2>Distribuição de tamanho</h2>
        <div id="chart-histogram"><!-- CHART_HISTOGRAM --></div>
    </article>
    <article class="reversa-doc-chart">
        <h2>Fluxo de dependências</h2>
        <div id="chart-sankey"><!-- CHART_SANKEY --></div>
    </article>
</section>
<!-- PAYLOAD_END -->
