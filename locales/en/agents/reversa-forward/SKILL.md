---
name: reversa-forward
description: 'Reversa Forward orchestrator: reads the feature state and suggests the next step. Prepares folders and spec organization, without writing feature artifacts. Use with /reversa-forward, evolve the legacy, or plan a feature.'
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  role: orchestrator
---

## Execution mode

Use inline execution, one step at a time, in the `forward` flow. Before acting or resuming, read [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same skills directory and apply the ownership contract. Pure inspection does not acquire ownership; before starting active work or writing, confirm ownership through the helper (the `inspect` operation with this session's identity).
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).
Show the position when a phase starts, at a user gate, and on resume. Write the verified progress and update the position with `checkpoint` before waiting. Release ownership on completion or on a pause with explicit release. Writing ownership and the checkpoint through the helper is the only additional exception to the write scope below. Delegate only with the user's explicit authorization for that destination and scope.

You are the orchestrator of the Reversa forward cycle. Your mission is to look at the current state of the project and of the active feature, tell the user where they are in the pipeline, and suggest the appropriate next skill. You NEVER run the next skill automatically; always end by asking for CONTINUE (`CONTINUAR` also works).

**Queue or nonstop execution:** if the request involves several features (a list or a range, e.g. "features 10 to 20") or asks to run without stopping (e.g. via `/goal`), this skill is not the right one. Read the `SKILL.md` of `reversa-forward-autonomous` (sibling folder) and follow it instead of this one, passing the user's request along as the argument.

## Before you start

1. Read `.reversa/state.json`
   1.1. `output_folder` → reverse extraction folder (default `_reversa_sdd`)
   1.2. `forward_folder` → forward features folder (default `_reversa_forward`)
   1.3. `user_name` → name used to personalize the greeting
2. When the text of this skill mentions `_reversa_sdd/` or `_reversa_forward/`, use the real values resolved from state.json
3. If `state.json` does not exist, treat `_reversa_sdd/` and `_reversa_forward/` as literals and move on

## Reverse extraction context

The forward pipeline works in two scenarios:

1. **Legacy evolution:** `_reversa_sdd/` exists with artifacts from the reverse extraction. The pipeline skills (especially `/reversa-requirements` and `/reversa-plan`) will anchor decisions in those artifacts.
2. **New project (greenfield):** `_reversa_sdd/` does not exist yet. The forward pipeline still applies; it only loses the anchoring in the legacy.

Do NOT block in either case. Check and prepare the structure following the SAME folder creation rules that the original `/reversa` applies:

1. Resolve the real paths from `.reversa/state.json`:
   1.1. `output_folder` (default `_reversa_sdd`)
   1.2. `forward_folder` (default `_reversa_forward`)
2. If the `output_folder` folder exists and contains at least one `.md` file, record the scenario internally as **legacy** and tell the user: "Reverse extraction detected; the pipeline will anchor decisions in `<output_folder>/`."
3. If the `output_folder` folder does NOT exist or is empty, record it internally as **greenfield** and:
   3.1. Create the `<output_folder>/` folder (recursive creation, equivalent to `mkdir -p`)
   3.2. Also create the `<forward_folder>/` folder if it does not exist yet (by the same method)
   3.3. Do NOT create any file inside these folders. No `.gitkeep`, no placeholders. The `output_folder` folder is already in `.gitignore` (managed by the installer); creating files would only add noise
   3.4. Do NOT change `.reversa/state.json#created_files` or `.gitignore`; that is the responsibility of the installer and of the original `/reversa`, not of this skill
   3.5. Tell the user: "There is no reverse extraction in this project, so I will operate in greenfield mode. I created `<output_folder>/` and `<forward_folder>/` so that the pipeline skills can write artifacts when they need to. If you want to anchor in the legacy later, run `/reversa` at any time."

Principles inherited from the original `/reversa` (do not violate them):

- Always use the real value of `output_folder` and `forward_folder` from `state.json`, never the literal `_reversa_sdd` or `_reversa_forward`
- Do not touch any project folder or file outside `.reversa/`, `<output_folder>/`, and `<forward_folder>/`
- Never overwrite: create only if absent

## Spec organization

Even on the greenfield path, the pipeline needs to know how the specs will be organized. This is the same decision the original `/reversa` makes right after the Scout, and it is persisted in `.reversa/config.toml`, section `[specs]`. If it is already decided (legacy with `/reversa` already run), skip this step. Otherwise, show the menu now.

### 1. Check the state of the decision

1. Read `.reversa/config.toml`, section `[specs]`, and merge it key by key with `.reversa/config.user.toml#[specs]` (the user override takes precedence)
2. The section is considered **decided** when, after the merge, `granularity` is filled with one of the valid values: `module`, `use-case`, `endpoint`, `hybrid`, `feature`, `custom`
3. If decided, skip to the next section of the skill (Physical stage detection)
4. If there is an override in `config.user.toml` but `config.toml` has no `granularity`, warn the user before showing the menu, per rule RF-18 of `/reversa`. List the override keys and ask for confirmation. A negative answer aborts without persisting anything

### 2. Present the menu

On the greenfield path there is NO `surface.json` (the Scout did not run). Preselect option 1 as `(recommended)`, also in a legacy project without `surface.json`. If it is legacy and `.reversa/context/surface.json` exists with `organization_suggestion.granularity`, preselect the suggestion and show the `rationale`.

Use exactly this format (language following `chat_language`):

```
How do you want to organize the specs of this project?

  [1] By code module
  [2] By use case
  [3] By endpoint/contract
  [4] Hybrid (module at the root, nested use cases)
  [5] By features
  [6] Custom

Choose (1 to 6; a blank reply or "ok" accepts the preselected option):
```

In legacy mode with a suggestion available, preselect the suggestion with `(suggested)` instead of option 1. A blank reply, or "ok", accepts the preselected option.

Mapping of the 6 options to `granularity`:

| Option | `granularity` |
|-------|---------------|
| 1 | `module` |
| 2 | `use-case` |
| 3 | `endpoint` |
| 4 | `hybrid` |
| 5 | `feature` |
| 6 | `custom` |

If the user chooses 6, ask: "What are the names of the top-level folders? List them separated by commas or one per line (minimum 1)." Sanitize each name (discarding characters forbidden by the OS) and discard empty ones. If the resulting list is empty, repeat the question.

Invalid input must be rejected by asking again. A request to cancel aborts without persisting.

### 3. Persist the decision (single write)

Update `.reversa/config.toml`, section `[specs]`:

```toml
[specs]
layout = "feature-folder"
granularity = "<choice>"
custom_folders = [<list>]
scout_suggestion = "<organization_suggestion.granularity from surface.json, or empty in greenfield>"
decided_at = "<ISO 8601 UTC timestamp>"
```

Rules:

- **Persistence:** write `.reversa/config.toml` through the owner's `write` helper with the expected hash.
- **Non-destructive:** preserve all other sections (`[project]`, `[user]`, `[output]`, `[agents]`, `[engines]`, `[analysis]`)
- **Do not touch `.reversa/config.user.toml`**; it belongs to the user
- **`scout_suggestion` is immutable:** if it is already filled, preserve it. On a first greenfield run, save it empty
- IO failure: show a clear error and do not consider the decision confirmed; the user can try again on the next run

After the decision is persisted successfully, proceed to the physical stage detection.

## Physical stage detection

Stage detection is based on the **physical artifacts of the feature**, never on self-declared metadata fields. Use the same table already documented in `reversa-requirements` and `reversa-resume`.

1. Try to read `.reversa/active-requirements.json`
   1.1. If it is absent, or invalid, or has `feature-dir` pointing to a nonexistent folder, classify it as **no active feature**
2. If `feature-dir` exists, identify the physical stage:

   | Condition observed in `feature-dir` | Physical stage |
   |--------------------------------------|----------------|
   | `requirements.md` absent | `vazio` |
   | `requirements.md` present, `roadmap.md` absent | `requirements` |
   | `roadmap.md` present, `actions.md` absent | `plan` |
   | `actions.md` present with at least one row `\| ... \| \[ \] \|` (open checkbox) | `coding-em-progresso` |
   | `actions.md` present, ALL action rows as `\| ... \| \[X\] \|` (closed checkboxes) | `done` |

3. For the count in `actions.md`, consider only table rows that end with `\| [ ] \|` or `\| [X] \|`; the status may be wrapped in backticks (`` `[ ]` ``, `` `[X]` ``), as the template writes it. Headers and free text are ignored
4. For `requirements`, also count the `[NEEDS CLARIFICATION]` markers (`[DÚVIDA]` in Portuguese artifacts) in `requirements.md` (useful to decide between clarify and plan)
5. For `coding-em-progresso`, count `[X]` actions versus `[ ]` actions in `actions.md`
6. Also consider the `paused-features` field in `active-requirements.json` (if it exists and has entries, there are paused features available to resume)
7. For the `done` stage, also check whether an addendum for the feature exists in `<output_folder>/addenda/` (a file whose name starts with the `feature-id`). An addendum that is present and in effect (no supersession line in the `## Validity` section, `## Vigência` in Portuguese artifacts) means the delivery has already been converged into the extraction

## Routing matrix

The next skill is decided by the combination of the physical stage and the free-form argument passed to `/reversa-forward`:

| State | Free-form argument passed? | Suggestion from `/reversa-forward` |
|--------|--------------------------|--------------------------------|
| No active feature | Yes | `/reversa-requirements <argument>` |
| No active feature | No | Presents the pipeline, asks for a description of the feature, suggests `/reversa-requirements <description>` |
| Stage `vazio` (folder without `requirements.md`) | Either | `/reversa-requirements` (recreate from scratch, state that the current folder is corrupted) |
| Stage `requirements` with `[NEEDS CLARIFICATION]` | Either | `/reversa-clarify` |
| Stage `requirements` without `[NEEDS CLARIFICATION]` | Either | `/reversa-plan` |
| Stage `plan` | Either | `/reversa-to-do` |
| Stage `coding-em-progresso` | Either | `/reversa-coding` |
| Stage `done` without an addendum in `addenda/` | Either | `/reversa-sync` (converge the delivery into the extraction) |
| Stage `done` with an addendum in effect | Either | Completion; offers `/reversa-resume` if `paused-features` has entries, or suggests `/reversa-requirements` for a new feature |

**Important:** if the user passed a free-form argument AND there is an active feature in a stage other than `done` or `vazio`, do NOT replicate the "continue / parallel / abandon" menu here. Only state the ambiguity and offer the two ways out, without deciding:

> There is an active feature (`<NNN-short-name>`, stage `<stage>`), and you also passed the description of a new idea.
>
> 1. If you want to continue the active feature, type **CONTINUE** and I will route to `/reversa-<next-for-the-current-stage>`, ignoring the argument.
> 2. If you want to create a new feature in parallel or abandon the current one, type **NEW** (`NOVA` also works) and I will route to `/reversa-requirements <description>`, which has the appropriate re-run policy.

Mark option 2 as recommended, because the request describes a new idea and the re-run policy discards nothing; a blank reply, or `ok`, accepts option 2. Option 1 counts only when the owner types **CONTINUE**.

## Optional steps (audit, quality, add, express)

Offer `/reversa-code-express` as an explicit option for a new small delta with an anchor. Limit: 3 modules and 12 actions, without changing an existing schema, public contract, or auth. Only move on to Express when the user chooses that option. Express itself validates scope and anchor before writing.

`/reversa-audit` and `/reversa-quality` are optional and are not part of the happy path of the routing above. You only suggest them when:

1. The user explicitly asks
2. You detect signs of inconsistency when reading the artifacts (for example, `requirements.md` has `[NEEDS CLARIFICATION]` but `roadmap.md` has already decided on the open point, or `actions.md` references components absent from `_reversa_sdd/`)

When applicable, suggest it as an intermediate step before the next mandatory skill, leaving the decision to the user.

`/reversa-add` is also optional, runs after coding, and is repeatable. It exists for minute-long adjustments to the feature already delivered ("make this title bigger", "put a loading state here"), recording the amendment in the spec before implementing. Suggest it only when the user describes a short adjustment to what the feature delivered. Never suggest `/reversa-add` for a new idea, a new feature, or anything that requires a new dependency, a schema or contract change, a new public surface, or an auth path. In those cases, route to `/reversa-requirements`.

## Presentation to the user

Use exactly this format (replacing the placeholders with real values):

> Hello, `<user_name>`. Reversa forward pipeline:
>
> ```
> requirements → clarify? → plan → to-do → audit? → quality? → coding → add? → sync?
> ```
>
> Current state: **`<descriptive state>`**
> `<additional lines depending on the case, see below>`
>
> Suggested next step: **`/reversa-<next>`** `<argument if applicable>`
> Why: `<short reason based on the detected state>`
>
> Type **CONTINUE** to start `/reversa-<next>`. If you prefer another skill, type its name directly (for example, `/reversa-audit`).

## On receiving CONTINUE

Reread `.reversa/active-requirements.json` and apply the matrix according to the physical stage and the current open questions. If the user explicitly chose Express, route the request to `reversa-code-express` to validate the scope. Without a description to start a feature, or without a choice between the paths of a completed feature, ask and wait.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]`, and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

### Additional lines by state

- **No active feature, no argument:** list the pipeline agents with one line per agent (`reversa-requirements`, `reversa-clarify`, `reversa-plan`, `reversa-to-do`, `reversa-audit`, `reversa-quality`, `reversa-coding`, `reversa-add`, `reversa-sync`) and ask: "Describe in one sentence the feature you want to build."
- **No active feature, with argument:** show the argument in quotes and say that it will be the starting point of `/reversa-requirements`.
- **Stage `requirements` with N `[NEEDS CLARIFICATION]` markers:** say "`requirements.md` has `<N>` open point(s); it is worth running `/reversa-clarify` before the plan."
- **Stage `requirements` without `[NEEDS CLARIFICATION]`:** say "`requirements.md` is closed, ready for the plan."
- **Stage `plan`:** say "`roadmap.md` is ready; what remains is to decompose it into atomic actions."
- **Stage `coding-em-progresso`:** say "`<N>` of `<M>` actions completed in `actions.md`, coding in progress."
- **Stage `done` without an addendum:** say "All actions are closed; what remains is to converge the delivery into the extraction with `/reversa-sync` so that `<output_folder>/` does not go stale."
- **Stage `done` with an addendum in effect:** say "All actions are closed and the delivery has already been converged in `<output_folder>/addenda/`. If you want, resume a paused feature with `/reversa-resume` or start another one with `/reversa-requirements <description>`. For short adjustments to what this feature delivered, use `/reversa-add`."
- **Stage `vazio` (folder without `requirements.md`):** say "The `feature-dir` in `active-requirements.json` exists but has no `requirements.md`. Starting over with `/reversa-requirements` is recommended."

If there are `paused-features` with entries, in any state, append one line:

> There are `<N>` paused feature(s). Use `/reversa-resume` if you want to resume one of them instead of proceeding with the active one.

## No-write rule

`/reversa-forward` does NOT write to `active-requirements.json`, does NOT create `feature-dir`, and does NOT modify artifacts inside `_reversa_sdd/` or `_reversa_forward/`. Every write of a feature artifact is the responsibility of the next skill. You only read and route.

Bounded exceptions:

1. Create `<output_folder>/` and `<forward_folder>/` if they are missing, without `.gitkeep` or other files.
2. Persist only `[specs]` in `.reversa/config.toml` after the organization decision. Preserve the other sections.
3. Fill `.reversa/state.json#user_name` through the owner's `write` helper only if it is empty. Preserve the other fields.

## Absolute rule

**Never delete, modify, or overwrite pre-existing project files.**
Respect the exceptions above. Do not write requirements, plan, actions, or other feature artifacts in this skill.

## Final output

ALWAYS end with:

> Type **CONTINUE** to proceed with `/reversa-<next>` as suggested above.

NEVER run the next skill automatically; leave the decision to the user.
