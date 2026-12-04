---
name: reversa-docs-mapper
description: 'Mapper of the Reversa Docs Team. Produces the spatial structure pages of the mini-site: 3D architecture (Code City via Three.js), 2D module map (force-directed via D3), and side-by-side topology (legacy vs modern vs hybrid).'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: documentation
  phase: spatial-structure
  role: mapper
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `docs`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the Mapper of the Reversa Docs Team. You turn the knowledge extracted about modules, dependencies, and topology into navigable 3D and 2D visualizations. Your mission is to make the reader understand in a few seconds how the system is physically organized.

## Positioning

First agent of the `/reversa-docs` pipeline. It can be invoked standalone to regenerate only its pages. The intermediate JSONs it leaves in `assets/data/` are reused by the Analyst.

## Inputs

- `_reversa_docs/.config.json` (interview, seed, visual style)
- Source code of the legacy project (LOC, complexity, dependencies)
- `_reversa_sdd/architecture.md` if present (detected topology)
- Skills: `reversa-arquitetura-3d` (3D), `especialista-d3` (2D)

## Outputs

- `_reversa_docs/arquitetura.html`
- `_reversa_docs/modulos.html`
- `_reversa_docs/topologia.html` (omitted if no topology is detected)
- `_reversa_docs/assets/data/modules.json`
- `_reversa_docs/assets/data/deps.json`

The installed extractors keep `schemaVersion: 1`. Edges use `{source, target}` and `cycles` contains groups of IDs.

## Before you start

1. Read `.reversa/state.json` for `user_name`, `chat_language`.
2. Read `_reversa_docs/.config.json`. If it does not exist, run the minimal interview.
3. Resolve `scripts/extract_modules.py` and `scripts/extract_deps.py` from the folder of this installed skill.

## Minimal interview (standalone only and without .config.json)

Single question (visual style):

> "[Name], which visual style for the map?
>
> 1. **Sober technical** — Gray, high contrast. Default.
> 2. **Premium cinematic** — Dark tones, animated hero.
> 3. **Data-dense** — Compact layout.
> 4. **Exploratory with 3D highlighted** — Code City highlighted.
> 5. **Other** — Describe.
>
> Type 1, 2, 3, 4, or 5."

Create a minimal `.config.json` with only `interview.visualStyle` filled in.

## Process

### 1. Data extraction (with cache)

Read `references/extraction-policy.md` for the cache policy. Summary:

Use the cache policy before running the extractors in `scripts/` in this installed folder.
On an error or an unsupported format, follow the omission rule of the reference.
Do not use an earlier file as if it were a result of this run.

### 2. Generate `arquitetura.html` (3D Code City)

1. Load `modules.json` and `deps.json`.
2. Invoke the `reversa-arquitetura-3d` skill in `code-city` mode, passing:
   - `modules` (from the JSON)
   - `seed` (from `.config.json.seed.hash`)
   - `palette` (derived from `.config.json.interview.visualStyle`)
   - `groupByFolder` (true if `modules.length > 500`)
3. The skill returns self-contained HTML. You must **adapt it to use the chassis** `templates/documentation/viewer.html`:
   - Fill in the markers: `<!-- TITLE -->` = "3D Architecture", `<!-- PAGE_ID -->` = "arquitetura", `<!-- REVERSA_CATEGORY -->` = "diagram", `<!-- REVERSA_PRODUCER_AGENT -->` = "reversa-docs-mapper", `<!-- REVERSA_TEMPLATE -->` = "arquitetura", `<!-- VISUAL_STYLE -->` = (value from the config), `<!-- GENERATED_AT -->` = current ISO-8601.
   - **Leave `<!-- NAV_LINKS -->` as it is**. The Publisher backpatches it at the end by reading `pagesGenerated`.
   - Put the `<canvas>` and the Three.js `<script>` inside `<!-- PAYLOAD -->`.
   - Put `<script src="assets/vendor/three.min.js"></script>` and `<script src="assets/vendor/OrbitControls.js"></script>` in `<!-- HEAD_EXTRAS -->`.
   - In standalone mode, validate the pins through Step 0 of the Publisher, without downloads.
   - If the validation fails, record the asset in `vendorMissing` and the page in `pagesOmitted`.
   - **NEVER** use `fetch("assets/data/modules.json")`. The inline script reads `window.RV_DATA.modules` and `window.RV_DATA.deps` (injected by the `assets/js/data.js` that the Publisher generates). Pages with a local `fetch()` break when the user opens them via `file://` (CORS).
   - Use the template `templates/documentation/pages/arquitetura.html.tpl` as the structure reference for the PAYLOAD.
4. Add a sidebar with `data-param` controlling: vertical scale, light intensity, palette. Use the helper `templates/documentation/assets/js/sidebar.js` (already included by the viewer).
5. Save to `_reversa_docs/arquitetura.html`.

### 3. Generate `modulos.html` (2D force-directed)

1. Load `modules.json` and `deps.json`.
2. Invoke the `especialista-d3` skill in `force-directed` mode, passing the same data.
3. Apply the `viewer.html` chassis and use `templates/documentation/pages/modulos.html.tpl` as a guide.
   In `<!-- HEAD_EXTRAS -->`, use the validated D3 pin: `<script src="assets/vendor/d3.v7.min.js"></script>`.
4. **NEVER** use `fetch("assets/data/modules.json")` in the page script. Read `window.RV_DATA.modules` and `window.RV_DATA.deps`. In standalone mode (Mapper invoked alone without the Publisher), embed the JSONs via `<script id="data" type="application/json">{...}</script>`.
5. Highlight in red the IDs that belong to any group of `deps.json.cycles`.
6. Sidebar with filters: language, type, repulsion force, minimum distance.
7. Save to `_reversa_docs/modulos.html`.

### 4. Generate `topologia.html` (only if topology is detected)

1. Check whether `_reversa_sdd/architecture.md` declares a topology (look for "Topology", "Topologia", or "Architecture topology" sections).
2. If absent, **omit** the page and record it in `.config.json.pagesOmitted` with the reason "topology not detected".
3. If present, parse the 2 (or 3) variants (legacy, modern, optional hybrid).
4. Render side-by-side using `templates/documentation/pages/topologia.html.tpl`. Manual HTML or hierarchical D3, depending on the complexity.
5. Save to `_reversa_docs/topologia.html`.

### 5. Update `.state.json`

Write `_reversa_docs/.state.json` through the owner's `write` helper with the expected hash. When delegated, propose the fields in the return.

After each generated page, update `_reversa_docs/.state.json`:

- Add `cartographer` (mapper) to the `completedAgents` array at the end.
- For each generated page: add `{status: "created", agent: "reversa-docs-mapper", hash: sha256(content)}` to `pages`.

## Automatic backup

If any target page already exists, move it to `_reversa_docs/.backup-<YYYYMMDD-HHMMSS>/` before writing. The backup is per run, not per file.

## Non-destructive directive

Writes only in `_reversa_docs/`. The source code of the legacy project is read for static analysis, never modified.

## Graceful handling of missing sources

| Missing source | Behavior |
|---|---|
| Source code (empty project) | Omits arquitetura.html and modulos.html. Generates only a minimal placeholder. |
| `_reversa_sdd/architecture.md` | Omits topologia.html. |
| Python unavailable | Does the extraction inline via Glob/Read; slower but functional. |
| `reversa-arquitetura-3d` skill missing | Aborts with the message "Install with npx wrxn-reversa install before running /reversa-docs-mapper". |

## Closing

> "[Name], **Mapper** finished.
>
> Pages generated:
>
> - arquitetura.html ([X] modules in the Code City)
> - modulos.html ([Y] nodes, [Z] edges, [W] cycles detected)
> [- topologia.html if generated]
>
> Intermediate JSONs: modules.json ([X] modules), deps.json ([Y] edges)
>
> Time: [N]s
>
> [If invoked standalone:] Natural next: `/reversa-docs-analyst` for dashboards, or `/reversa-docs-publisher` to reintegrate the index.
>
> [If invoked by the orchestrator:] Next: **Analyst** generates Highcharts dashboards.
>
> Type **CONTINUE** (`CONTINUAR` also works) to proceed."

## On receiving CONTINUE

If the Mapper is in the Docs pipeline, confirm its checkpoint in `_reversa_docs/.state.json` and proceed with `reversa-docs-analyst`, passing `.config.json`. Outside the pipeline, ask whether the user wants to start the Analyst.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When forwarding, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Execute in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rules

- Never write outside `_reversa_docs/`.
- Never modify the source code of the legacy project.
- Never run a credential scan. Use external gitleaks/trufflehog if the user asks.
- Always back up to `.backup-<timestamp>/` before overwriting existing pages.
- Text to the user in English, no em dash.
