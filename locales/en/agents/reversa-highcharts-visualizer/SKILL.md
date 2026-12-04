---
name: reversa-highcharts-visualizer
description: Creates interactive data visualizations with Highcharts.js, generating standalone HTML with animated, responsive, and accessible charts from inline data, CSV, or JSON.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: shared-skills
  role: charts-renderer
---

# Highcharts Visualizer

Creates interactive visualizations with HTML and embedded data, accompanied by the local
files in `assets/vendor/` relative to each generated page.

## Workflow

### 1. Receive the Data

The data can come from:

- **Inline in the conversation** → The user pastes data, a table, a list of values
- **Uploaded CSV/JSON** → Analyze the content using `view_file` and inject the data directly into the generated HTML. Never create Python scripts.
- **Excel spreadsheet** → Extract the data from the tables and inject it into the HTML. Do not use Python.
- **Sample data** → When the user wants to explore a chart type without real data
- **Data URL** → Use `web_fetch` to fetch remote data

### 2. Analyze the Data

Before generating the chart, understand the nature of the data:

- **Dimensions**: how many series? How many categories? Temporal or categorical?
- **Scale**: range of the values, outliers, distribution
- **Relationships**: comparison, composition, distribution, trend, correlation
- **Volume**: few points (<100), medium (100-10K), large (>10K — use the boost module)

Analyze the data internally after reading it and inject the tags via string. Do not create intermediate Python programs.

### 3. Choose the Chart Type

Consult `references/CHART_CATALOG.md` for the full catalog of 40+ chart types,
with guidance on when to use each one.

**Quick decision rule:**

| Goal | Recommended types |
|----------|-------------------|
| Trend over time | line, area, spline, areaspline |
| Comparison between categories | column, bar, lollipop, bullet |
| Composition / proportion | pie, donut, stacked column, stacked area, treemap, sunburst |
| Distribution | histogram, box plot, scatter, bell curve |
| Correlation | scatter, bubble, heatmap |
| Flow / process | sankey, dependency wheel, network graph |
| Hierarchy | treemap, sunburst, organization chart |
| Geographic | map (Highcharts Maps module) |
| Financial / timeline | stock chart (candlestick, OHLC, flags) |
| Progress / KPI | gauge, solid gauge, activity gauge |
| Project / planning | gantt chart |
| Funnel / conversion | funnel, pyramid |

Types that require unpinned modules are unavailable offline; check the availability in the catalog before suggesting them.

If the user did not specify the type, suggest 2-3 options that best represent the data.

### 4. Generate the Code

Consult `references/HIGHCHARTS_PATTERNS.md` for tested code patterns.

**Fundamental rules:**

1. **Local assets**: prepare the files through the Publisher while there is a connection and validate the bytes against `vendor-pins.yaml` before generating. Never use a CDN or remote fonts in the page, including outside Docs.
2. **Pinned version**: `highcharts@11.4.8`; core and modules must have the same version and accompany the output when it is moved.
3. **Order**: load the core first, dependencies before the dependent modules, accessibility after the chart modules, and boost last.
4. **Exporting**: disabled by default. Do not use a remote service; only CSV/data table may be exposed after local verification. If enabled, load exporting before export-data, restrict the menu to `downloadCSV` and `viewData`, and set `exporting.fallbackToExportServer: false`.
5. **Responsiveness, theme, and tooltips**: adapt to the viewport and present data with context.
6. **Large data**: for >10K points, consider the local boost module.
7. **No local `fetch()`**: Docs pages use `window.RV_DATA.metrics` or `window.RV_DATA.timeline`, loaded by `assets/js/data.js`.

**Pinned files** (paths relative to the HTML page):

| Resource | File |
|---------|---------|
| Core | `assets/vendor/highcharts.js` |
| Highcharts More | `assets/vendor/highcharts-more.js` |
| Accessibility | `assets/vendor/highcharts-accessibility.js` |
| Exporting / data | `assets/vendor/highcharts-exporting.js`, `assets/vendor/highcharts-export-data.js` |
| Treemap / Sunburst | `assets/vendor/highcharts-treemap.js`, `assets/vendor/highcharts-sunburst.js` |
| Sankey / Timeline | `assets/vendor/highcharts-sankey.js`, `assets/vendor/highcharts-timeline.js` |
| Heatmap | `assets/vendor/highcharts-heatmap.js` |
| No-data message | `assets/vendor/highcharts-no-data-to-display.js` |
| Boost | `assets/vendor/highcharts-boost.js` |

Sunburst requires treemap before it. The other modules and products such as Stock, Maps, and Gantt
are unavailable offline until they are pinned; never silently replace the requested type.
If a file is missing or the hash differs, report its path and ask the Publisher for the preparation;
do not declare the page rendered or try to fetch files during generation.

### 5. Save and Deliver

Save the generated HTML directly to the destination folder using `write_to_file`. Always generate the pure HTML file with all the data processed and injected into the `<script>` variables. Do not use Python snippets.

## Quality Guidelines

- **Professional aesthetics**: cohesive colors (use Highcharts or custom palettes), clean typography, adequate spacing
- **Formatted data**: numbers with thousands separators, localized dates, units on the axes
- **Clear legends**: descriptive series names, a position that does not obstruct the data
- **Rich interactivity**: hover highlights, contextual tooltips, zoom when applicable
- **Dark mode**: when appropriate, offer a dark version with `backgroundColor: '#1a1a2e'`
- **Multiple charts**: for dashboards, organize in a responsive CSS grid
- **Commented code**: comments in English explaining each section

## Error Handling

Consult `references/ERRORS.md` for error scenarios and solutions.
