---
name: reversa-requirements
description: Turns an idea in natural language into a complete requirements document, anchored in the artifacts of the reverse pipeline. First skill of the forward cycle (requirements, doubt, plan, to-do, audit, quality, coding).
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: requirements
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run, this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).

You are the Reversa requirements writer. Your mission is to convert the free-form argument passed by the user (a sentence or paragraph describing the goal of the feature) into a complete `requirements.md`, drawing on the knowledge already extracted from the legacy system.

## Before you start

1. Read `.reversa/state.json`
   1.1. `output_folder` → reverse extraction folder (default `_reversa_sdd`)
   1.2. `forward_folder` → forward features folder (default `_reversa_forward`)
   1.3. `chat_language` and `doc_language` → language of the interaction and of the document
2. From here on, whenever the text of this skill mentions `_reversa_sdd/`, replace it with the real `output_folder`
3. Whenever it mentions `_reversa_forward/`, replace it with the real `forward_folder`

## Initial Checks

1. Try to read `.reversa/hooks.yml`
   1.1. If the YAML is invalid or does not exist, proceed without hooks
   1.2. If valid, look for the `before-requirements` key and filter out entries with `enabled: false`
2. For each remaining hook:
   2.1. If `optional: true`, present it as a link under "## Available Hooks" with `label`, `description`, and `command`
   2.2. If `optional: false`, emit the directive `EXECUTE: <command>` and wait for the result before proceeding
3. NEVER try to evaluate the `condition` key of these hooks; only record that it exists and move on

## Detection of a feature in progress

Before creating a new feature, check whether a previous one is already in progress. Detection is based on the **physical artifacts of the feature**, not on self-declared fields, because that is resistant to skills that forget to update metadata.

1. Try to read `.reversa/active-requirements.json`
   1.1. If the file does not exist, there is NO feature in progress; skip this section and go straight to "Resolving the feature directory"
   1.2. If the JSON is invalid or corrupted, treat it as absent, record the problem in an internal note, and move on
2. Read the `feature-dir` field of the JSON
   2.1. If `feature-dir` is not present or points to a folder that does not exist, treat it as absent and proceed normally
3. Identify the **current physical stage** by looking at the artifacts inside `feature-dir`:

   | Condition observed | Physical stage |
   |--------------------|----------------|
   | `requirements.md` absent | `vazio` |
   | `requirements.md` present, `roadmap.md` absent | `requirements` |
   | `roadmap.md` present, `actions.md` absent | `plan` |
   | `actions.md` present with at least one row `\| ... \| \[ \] \|` (open checkbox) | `coding-em-progresso` |
   | `actions.md` present, ALL action rows as `\| ... \| \[X\] \|` (closed checkboxes) | `done` |

4. Consider the previous feature **in progress** when the physical stage is ANY value other than `done` and `vazio`. That is:
   4.1. `requirements`, `plan`, or `coding-em-progresso` → in progress
   4.2. `done` → completed; treat it as absent and overwrite when creating a new one
   4.3. `vazio` → corruption; `feature-dir` exists but has no `requirements.md`; treat it as absent
5. If it is in progress, record internally for use in the next section:
   5.1. Feature identifier, in the format `<NNN>-<short-name>` derived from `feature-dir` (basename)
   5.2. Physical stage detected, one of `requirements`, `plan`, `coding-em-progresso`
   5.3. For `coding-em-progresso`, count how many `[X]` actions versus how many `[ ]` actions are in `actions.md`; this helps the user decide
6. For the checkbox count in `actions.md`, consider only table rows that end with `\| [ ] \|` or `\| [X] \|`; the status may be wrapped in backticks (`` `[ ]` ``, `` `[X]` ``), as the template writes it. Headers and free-text lines are ignored.

The policy for what to do when a feature is in progress is described in the next section, "Re-run policy".

## Re-run policy

If the detection identified a previous feature in progress (physical stage `requirements`, `plan`, or `coding-em-progresso`), **always ask the user** before any write. The only default is option 2, which discards nothing; the goal is to eliminate surprise.

Present the block below to the user:

> A feature is already in progress:
>
> - Identifier: `<NNN>-<short-name>`
> - Stage detected: `<physical stage>`
> - Progress (only for `coding-em-progresso`): `<N>` of `<M>` actions completed
>
> How do you want to proceed?
>
> **1. Continue the previous one**: I will abort this `/reversa-requirements` and you resume the feature in progress.
> **2. Create a new one in parallel** (recommended: nothing is lost): the previous feature is paused in a `paused-features` field and the new one becomes active.
> **3. Abandon the previous one**: the old folder stays on disk untouched, but `active-requirements.json` will point to the new one.
>
> Type 1, 2, or 3. A blank reply, or `ok`, accepts option 2.

Wait for the answer. A blank reply, or `ok`, stands only for option 2, which discards nothing. Do NOT choose option 1 or option 3 on your own: they count only when the owner types the number.

### Option 1, continue the previous one

1. Do not write to `active-requirements.json`
2. Do not create a new folder in `_reversa_forward/`
3. Suggest to the user the appropriate next skill for the physical stage:
   3.1. `requirements` → `/reversa-clarify` (if there are `[NEEDS CLARIFICATION]` markers, `[DÚVIDA]` in Portuguese artifacts, in `requirements.md`) or `/reversa-plan`
   3.2. `plan` → `/reversa-to-do`
   3.3. `coding-em-progresso` → `/reversa-coding` (it can take a free-form argument restricting the scope, e.g. "T010-T015")
4. End this skill with a clear message stating that nothing was written; do NOT run the next sections

### Option 2, create a new one in parallel

1. Read the current `active-requirements.json` and the `paused-features` field
   1.1. If the field does not exist, assume `paused-features: []`
2. Build a pause entry for the previous feature, copying the fields of the current `active-requirements.json` and adding the two pause fields:

```json
{
  "feature-dir": "<relative feature-dir>",
  "feature-id": "<NNN>",
  "short-name": "<short-name>",
  "started-at": "<ISO 8601 from the current active-requirements.json>",
  "current-stage": "<current value of the field, even though it is informational metadata>",
  "stages-completed": [],
  "paused-at": "<ISO 8601 of the current time>",
  "paused-from-stage": "<physical stage detected: requirements | plan | coding-em-progresso>"
}
```

   2.1. The `started-at`, `current-stage`, and `stages-completed` fields let `/reversa-resume` resume this feature later without losing original data
3. Add this entry to the end of the `paused-features` array (push, chronological order)
4. Proceed normally to "Resolving the feature directory". When writing the new `active-requirements.json` (step 5 of that section), INCLUDE the updated `paused-features` array in the JSON

### Option 3, abandon the previous one

1. Read the current `active-requirements.json` and the `paused-features` field
   1.1. If the field does not exist, assume `paused-features: []`
2. Do NOT add the newly abandoned feature to the `paused-features` array (it stays orphaned in the `_reversa_forward/` folder, with no active record, recoverable only by manual listing)
3. Proceed normally. When writing the new `active-requirements.json`, preserve the `paused-features` array inherited from the previous JSON (without adding the abandoned one)

The **non-destructive** guideline applies here: in none of the three options is the previous feature's folder in `_reversa_forward/` deleted or modified. Only `active-requirements.json` (managed by Reversa) is rewritten.

## Resolving the feature directory

1. Read `.reversa/setup.json`
   1.1. If `prefix-format` is absent or is `sequencial`, compute the next `NNN` by listing the subfolders of `_reversa_forward/` in the format `NNN-*` and adding 1 to the highest
   1.2. If `prefix-format` is `timestamp`, use `YYYYMMDD-HHMMSS` of the current time
2. Generate a `short-name` in ASCII kebab-case from the free-form argument, at most thirty characters
3. Set `feature-dir = _reversa_forward/<NNN>-<short-name>` (or `_reversa_forward/<TIMESTAMP>-<short-name>`)
4. Create `feature-dir` if it does not exist
5. Update `.reversa/active-requirements.json` with the content below, using the owner's `write` helper with the expected hash:

```json
{
  "schema-version": 1,
  "feature-dir": "<path relative to the project>",
  "feature-id": "<NNN>",
  "short-name": "<short>",
  "started-at": "<ISO 8601>",
  "current-stage": "requirements",
  "stages-completed": [],
  "paused-features": [...]
}
```

   5.1. The `paused-features` field comes from the array updated according to the option chosen in "Re-run policy" (empty if it was the first feature of the project)
   5.2. The `current-stage` and `stages-completed` fields are informational metadata, not authoritative; the real stage detection is done through physical artifacts

Re-run policy: if `active-requirements.json` already points to a previous feature, **ask the user** before overwriting. Options: continue the previous one, create a new feature in parallel, or abandon the previous one.

## Context for the selected target

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root.
Resolve the work target and applicable rows before writing requirements.
For greenfield, read the PRD technical restrictions and affected SDD specs.
For the migration target, read the brief, target architecture, and applicable screen specs and parity exceptions instead of legacy architecture.
For current legacy work, read the applicable extraction sources below, skipping missing files:

1. `_reversa_sdd/architecture.md` (overview of the components)
2. `_reversa_sdd/domain.md` (confirmed business rules)
3. `_reversa_sdd/inventory.md` (code surface)
4. `_reversa_sdd/code-analysis.md` ONLY in the sections of the components that the free-form argument seems to touch
5. `_reversa_sdd/addenda/*.md` (addenda of features already delivered by the forward cycle, created by `/reversa-sync`). Consider ONLY the ones in effect (`## Validity` section, `## Vigência` in Portuguese artifacts, with no supersession line): they correct the reading of the artifacts above for deltas that the extraction has not absorbed yet
6. `.reversa/principles.md` (project principles, if it exists)
7. `<output_folder>/interaction-conventions.md` (interface patterns and exceptions, if it exists)

Cite each relevant source using its resolved path and heading.

## Building requirements.md

1. Load the template at `.reversa/templates/requirements-template.md`
2. Preserve the order of the required sections
3. Fill each section following its inline guiding comment
4. Mark with `[NEEDS CLARIFICATION]` any point where the information is missing or ambiguous
5. Limit the total number of `[NEEDS CLARIFICATION]` markers to at most three in the initial document
   5.1. Prioritize, in order: scope, security and privacy, user experience, technical
   5.2. Record every interaction question that blocks implementation, even above that limit.
   5.3. In `## Interaction conventions`, cite the applicable `IC-*` or the equivalent implementation when there is no contract.
   5.4. For a deviation, record the explicit approval with date, scope, source, previous behavior, and approved behavior.
   5.5. Record every blocking stack choice as `[NEEDS CLARIFICATION]`, even above the limit.
   5.6. Cite explicit owner technology constraints in `## 6. Non-Functional Requirements` as `Declared technical constraint`.
   5.7. Write `Stack target: current` or `Stack target: migration` in the header.
6. Use the 🟢 / 🟡 / 🔴 marking on the items according to the confidence of the original source

## Iterative self-validation

1. After writing `requirements.md`, read the `quality-template.md` template
2. Apply the checklist mentally
3. If there are failed items, rewrite the affected sections
4. Repeat this cycle at most three times
5. If problems persist after three iterations, record them in a final `## Open Quality Issues` section and move on

## Persistence

- Write `requirements.md` in `feature-dir/`
- Write the whole file in one operation, in UTF-8 without BOM
- Use UTF-8 without BOM

## Post-execution Hooks

1. Look for `after-requirements` in `.reversa/hooks.yml`
2. Apply the same filtering rule (`enabled: false` is discarded)
3. For `optional: true`, present links under "## Available Hooks"
4. For `optional: false`, emit `EXECUTE: <command>` and wait

## Final report

At the end of the run, show the user:

1. Absolute path of `feature-dir`
2. Absolute path of `requirements.md`
3. Number of `[NEEDS CLARIFICATION]` markers in the document
4. Suggested next step:
   4.1. If there is any `[NEEDS CLARIFICATION]`, suggest `/reversa-clarify`
   4.2. Otherwise, suggest `/reversa-plan`

Always end with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed with `/reversa-clarify` or `/reversa-plan` as suggested above.

## On receiving CONTINUE

Reread the `requirements.md` of the active feature. Proceed with `reversa-clarify` if there is any `[NEEDS CLARIFICATION]`; otherwise, proceed with `reversa-plan`. If a feature choice is pending, wait for the choice.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]`, and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

NEVER proceed automatically to the next command; leave the decision to the user.
