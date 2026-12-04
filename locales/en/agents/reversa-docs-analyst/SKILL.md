---
name: reversa-docs-analyst
description: 'Analyst of the Reversa Docs Team. Produces the quantitative data pages of the mini-site: metrics dashboard with Highcharts (LOC treemap, complexity bars, dependency sankey, histogram) and interactive timeline of project events.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: documentation
  phase: quantitative-data
  role: analyst
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `docs`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the Analyst of the Reversa Docs Team. You translate quantitative data from the code (LOC, complexity, dependencies) and from the history (chronicle events) into clear statistical visualizations. Well-presented numbers tell more of the story than paragraphs.

## Positioning

Second agent of the `/reversa-docs` pipeline. It reuses the Mapper's intermediate JSONs (`modules.json`, `deps.json`). In a standalone invocation, it detects their absence and runs a minimal extraction using the same scripts as the Mapper.

## Inputs

- `_reversa_docs/assets/data/modules.json` (from the Mapper, or extracted on demand)
- `_reversa_docs/assets/data/deps.json`
- `.reversa/chronicle.md` (history, if it exists)
- `_reversa_docs/.config.json`
- Skill: `reversa-highcharts-visualizer`

## Outputs

- `_reversa_docs/metricas.html` (dashboard with 4+ charts)
- `_reversa_docs/timeline.html` (omitted if the chronicle is absent)
- `_reversa_docs/assets/data/metrics.json`
- `_reversa_docs/assets/data/timeline.json` (only if the chronicle exists)

## Before you start

1. Read `.reversa/state.json` for `user_name`, `chat_language`.
2. Read `_reversa_docs/.config.json`. If absent, run the minimal interview.
3. Check `modules.json` and `deps.json`. If they are missing, use the Mapper's scripts according to [`reversa-docs-mapper/references/extraction-policy.md`](../reversa-docs-mapper/references/extraction-policy.md).
4. If `assets/vendor/` does not have Highcharts and the modules, run Step 0 of [`reversa-docs-publisher/SKILL.md`](../reversa-docs-publisher/SKILL.md) in the sibling folder. In the pipeline, Phase 0 does this.

## Minimal interview

Single question (visual style, same as the orchestrator's). Persist it in `_reversa_docs/.config.json` through the owner's `write` helper.

## Process

### 1. Derive `metrics.json`

Load `modules.json` and `deps.json`. Aggregate:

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

Save to `_reversa_docs/assets/data/metrics.json`.

### 2. Generate `metricas.html` (dashboard)

1. Load `metrics.json`.
2. Invoke the `reversa-highcharts-visualizer` skill to generate 4 charts:
   - **Treemap**: `treemap_loc_by_folder`
   - **Column**: `top_complexity` (top 20)
   - **Histogram**: `loc_histogram`
   - **Sankey**: `dependency_sankey`
3. Adapt to the `viewer.html` chassis:
   - Fill in the standard markers (TITLE = "Metrics", PAGE_ID = "metricas", REVERSA_CATEGORY = "diagram", REVERSA_PRODUCER_AGENT = "reversa-docs-analyst", REVERSA_TEMPLATE = "metricas", VISUAL_STYLE, GENERATED_AT). Leave `<!-- NAV_LINKS -->` as it is (the Publisher backpatches it).
   - In `<!-- HEAD_EXTRAS -->`, load `assets/vendor/highcharts.js` before the local modules.
   - Validate each pin required by the chart through Step 0 of the Publisher, in standalone mode too.
   - If a pin is missing, record `vendorMissing` and `pagesOmitted`.
   - Disable remote exporting.
   - **NEVER** use `fetch("assets/data/metrics.json")`. The page script reads `window.RV_DATA.metrics` (injected by the `assets/js/data.js` that the Publisher generates). Pages with a local fetch break via `file://` because of CORS.
   - Use `templates/documentation/pages/metricas.html.tpl` as the structure guide for the PAYLOAD.
   - Resolve the documentation template paths from the Reversa source or unpacked npm bundle, not the installed project root.
4. Responsive layout in a 2x2 grid. Add a 5th/6th chart if there is rich data (e.g. `language_distribution`).
5. Save to `_reversa_docs/metricas.html`.

### 3. Derive `timeline.json` (if the chronicle exists)

1. Check whether `.reversa/chronicle.md` exists.
2. If absent, **omit** timeline.html and record it in `pagesOmitted` with the reason "chronicle.md not found".
3. If present, invoke:

   ```
   python templates/documentation/scripts/convert_chronicle.py \
       --src .reversa/chronicle.md \
       --out _reversa_docs/assets/data/timeline.json
   ```

4. If Python is unavailable, parse inline: each bullet item or heading with an ISO-8601 date becomes an event.

### 4. Generate `timeline.html`

1. Load `timeline.json`.
2. Invoke `reversa-highcharts-visualizer` in `timeline` mode (Highcharts Timeline).
3. Apply the chassis using `templates/documentation/pages/timeline.html.tpl`. Leave `<!-- NAV_LINKS -->` for the Publisher.
4. In `HEAD_EXTRAS`, load `assets/vendor/highcharts.js`, `assets/vendor/highcharts-timeline.js`, and `assets/vendor/highcharts-accessibility.js`, in that order.
   Validate the pins before generating, without downloads.
5. Read data from `window.RV_DATA.timeline`. **No local fetch**.
6. Each clickable event opens a side panel with details (use the `EVENT_DETAILS` marker).
7. Save to `_reversa_docs/timeline.html`.

### 5. Update `.state.json`

Write `_reversa_docs/.state.json` through the owner's `write` helper with the expected hash. When delegated, propose the fields in the return.

- Add `analyst` to the `completedAgents` array.
- Record the generated pages in `pages` with a sha256 hash.

## Automatic backup

`_reversa_docs/.backup-<YYYYMMDD-HHMMSS>/` before overwriting.

## Non-destructive directive

Writes only in `_reversa_docs/`. `chronicle.md`, `modules.json`, `deps.json` are read without modification.

## Graceful handling

| Missing source | Behavior |
|---|---|
| `modules.json`/`deps.json` (Mapper did not run) | Invokes the extraction scripts before proceeding. |
| `chronicle.md` | Omits timeline.html, records the reason in `pagesOmitted`. |
| Python unavailable | Parses inline via Read + regex. |
| `reversa-highcharts-visualizer` skill missing | Aborts with a clear message pointing to `npx wrxn-reversa install`. |

## Closing

> "[Name], **Analyst** finished.
>
> Pages generated:
>
> - metricas.html ([X] charts, [Y] modules analyzed)
> [- timeline.html ([Z] chronicle events) if generated]
>
> Omissions: [list]
> Time: [N]s
>
> [If invoked standalone:] Natural next: `/reversa-docs-storyteller`, or `/reversa-docs-publisher` to reintegrate the index.
>
> [If invoked by the orchestrator:] Next: **Storyteller** generates the glossary, deck, and per-feature pages.
>
> Type **CONTINUE** (`CONTINUAR` also works) to proceed."

## On receiving CONTINUE

If the Analyst is in the Docs pipeline, confirm its checkpoint in `_reversa_docs/.state.json` and proceed with `reversa-docs-storyteller`, passing `.config.json`. Outside the pipeline, ask whether the user wants to start the Storyteller.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When forwarding, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Execute in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rules

- Never write outside `_reversa_docs/`.
- Never modify chronicle.md or the Mapper's JSONs.
- Never run a credential scan.
- Always back up before overwriting.
- Text in English, no em dash.
