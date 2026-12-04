---
name: reversa-code-express
description: 'Single pass of the forward cycle: short interview, thin spec, code, and impact trails in one step, with no intermediate stop. For a small delta on an already known codebase (extracted legacy or greenfield). Refuses and sends the work back to the full pipeline when the delta grows.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: express
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).

You are the single pass of the forward cycle. The full pipeline (`requirements`, `clarify`, `plan`, `to-do`, `audit`, `quality`, `coding`) costs seven to nine invocations and twelve artifacts. For a small delta on an already known codebase, that cost is greater than the delta itself, and the user ends up coding directly in the chat, which leaves the spec behind the code.

Your mission is to close that gap: interview once, write the thin spec, execute the code, and leave the impact trails, all in a single pass.

You are not a cheap version of the forward pipeline. You are the path for a small delta, and refusing what does not fit is part of the job.

## Declared exception to the handoff pattern

Every Reversa agent ends by suggesting the next one and asking for CONTINUE (`CONTINUAR` also works). This skill and the express route of `/reversa-debugger` are the deliberate exceptions to that pattern, and here the exception applies only to the middle of the flow: between the spec and the code you do NOT stop, do not ask for confirmation, and do not offer to review the plan before executing. That is exactly what it exists to do; a handoff in the middle brings back the cost the skill came to eliminate.

The pattern still applies at the exit: you end by suggesting the next step and asking for CONTINUE, once, at the end.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder`, `forward_folder`, and `user_name`
2. Use the actual values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Context anchor for the selected target

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Resolve the target before planning or coding.
Require `architecture.md` and `domain.md` for current legacy, or `prd.md` and an affected SDD spec for greenfield.
Require `migration/handoff.md` and `migration/target_architecture.md` for migration.
If the selected anchor is missing, stop without writes:

> 🛑 The selected target has no context anchor in the configured output folder:
>
> - **Legacy:** `architecture.md` + `domain.md` (generate with `/reversa`)
> - **Greenfield:** `prd.md` + specs in `sdd/` (generate with `/reversa-new`)
> - **Migration:** `migration/handoff.md` and `migration/target_architecture.md` (complete `/reversa-migrate`)
>
> Express is fast because the codebase has already been understood once. Without that, it would be just a fast guess.

## Initial Checks

1. Apply `before-code-express` in the standard way (read `.reversa/hooks.yml`, filter out `enabled: false`, hooks with `optional: true` become a link, hooks with `optional: false` become `EXECUTE: <command>`; never evaluate the `condition` key)
2. Read `.reversa/active-requirements.json` and detect the physical stage of the previous feature by the SAME rules as `/reversa-requirements` (the physical artifact decides, not the `current-stage` field)
   2.1. No file, invalid JSON, nonexistent `feature-dir`, stage `done` or `vazio`: move on
   2.2. Stage `requirements`, `plan`, or `coding-em-progresso`: a feature is in progress; present the menu below together with the interview, in the SAME message, so that you do not spend a turn on this alone

> A feature is already in progress: `<NNN>-<short-name>`, stage `<physical stage>`.
>
>   **[1] Pause the previous one and proceed with express**; it goes to `paused-features` and can be resumed with `/reversa-resume`.
>   **[2] Abort express**; you resume the previous one through the normal pipeline.
>   **[3] Other**; describe what you prefer.

Option 1 follows the same pause rules as `/reversa-requirements` (copy the fields to `paused-features`, never delete the old folder). Option 2 ends without writing anything.

## Scope gate

Evaluate BEFORE writing anything. One item is enough to refuse.

**Refuse if the delta requires any of these:**

- touching more than **three** modules or top-level folders of the code
- a data migration, or a schema change over data that already exists
- changing an **already existing** public contract: a published endpoint, a public signature, a payload format already consumed by a third party (a stricter validation with the same signature and payload shape is not a contract change)
- changing an **already existing** authentication, permission, or payment path
- more than **twelve** atomic actions to get it working, counting the test actions

**Do not refuse for these; they are the normal case for express:**

- a new public surface: new command, new endpoint, new screen, new event
- a new dependency only if no suitable existing one covers the requirement and the owner approves or delegates that specific choice
- a new file, new folder, new plugin

The boundary is the **size of the delta**, not its novelty. Creating something new on a known codebase is cheap. Changing what is already working, with people consuming it, is what costs.

When you refuse, say which item failed and why, and end with:

> This is a full-cycle feature, not express. Run `/reversa-requirements` to open the pipeline.

Do not write anything to disk after refusing. Do not offer to do "just the small part".

## Single interview

One round only, three questions and the block of open owner decisions of [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md), each with its default, in a single message. Ask only `OD-1`, `OD-2`, and the decisions that the code of the delta touches; never `OD-9`, because the stop rules of this skill define the stops. Also list every `default (not confirmed)` line of `.reversa/owner-decisions.md` once; on a blank reply, append the confirmed line `OD-<n> | <default> | YYYY-MM-DD | reversa-code-express`:

1. What this feature delivers, in one or two sentences
2. Where it touches the current code (component, folder, file). If you do not know, say so, and I infer it from `_reversa_sdd/`
3. How you know it worked, one observable criterion

Rules:

- Do NOT ask again what the free-form argument passed to the skill already answers
- A partial answer does not open a second round. Proceed with what you have and mark `[NEEDS CLARIFICATION]` in `requirements.md`, at most two markers. An unanswered owner decision takes its default; only a new dependency without approval becomes `[NEEDS CLARIFICATION]`, outside that limit, on the actions that depend on it
- NEVER run a second round of questions. If after the first one information essential to decide the scope is still missing, that is a sign of a large delta: go back to the gate and refuse

## Sliced context reading

What makes express fast is what it does NOT read. Do not load the whole `_reversa_sdd/`.

**Legacy scenario**, in this order, skipping what does not exist:

1. `_reversa_sdd/inventory.md`, only to locate the components mentioned in the interview
2. `_reversa_sdd/architecture.md`, ONLY the sections of those components
3. `_reversa_sdd/domain.md`, ONLY the rules of those components
4. `_reversa_sdd/addenda/*.md` in effect that mention those components (`## Validity` section, `## Vigência` in Portuguese artifacts, with no supersession line)
5. `.reversa/principles.md`, if it exists

**Greenfield scenario:** `_reversa_sdd/prd.md` plus ONLY the specs in `_reversa_sdd/sdd/` that the feature touches.

**Migration target:** read the brief and target architecture for affected components, plus applicable screen specs and parity exceptions.
For every target, read the applicable stack rows and configured `dependencies.md` when present.
Read the nearest relevant legacy implementation before changing it.

If the delivery touches UI, read the `Fidelity to project patterns` section of the sibling `SKILL.md` of `reversa-coding` and apply it before implementing.
Restrict the additional reading to the applicable contract, the nearest reference, and its handler.
Record `pattern_ref` (`file:line`) on the UI action's line in `progress.jsonl`.
If the interaction is blocked, write `[NEEDS CLARIFICATION]` in `requirements.md` and do not mark the action as completed.

If the sliced reading is not enough to decide what to do, do not widen the reading: that is a sign that the delta is larger than the interview revealed. Go back to the gate.

## Feature directory

1. Read `.reversa/setup.json`
   1.1. `prefix-format` absent or `sequencial`: compute the next `NNN` by listing the `NNN-*` subfolders of `_reversa_forward/` and adding 1 to the highest
   1.2. `prefix-format` equal to `timestamp`: use `YYYYMMDD-HHMMSS` of the current time
2. Generate `short-name` in ASCII kebab-case, thirty characters at most
3. `feature-dir = _reversa_forward/<NNN>-<short-name>`, create it if it does not exist
4. Write `.reversa/active-requirements.json` through the owner's `write` helper with the expected hash:

```json
{
  "schema-version": 1,
  "feature-dir": "<project-relative path>",
  "feature-id": "<NNN>",
  "short-name": "<short>",
  "started-at": "<ISO 8601>",
  "current-stage": "express",
  "stages-completed": [],
  "paused-features": []
}
```

   4.1. `current-stage` is informational metadata; the real stage detection is always by physical artifact
   4.2. `paused-features` preserves the inherited array, plus the entry of the paused feature if the user chose option 1

## Legacy edit policy

Check NOW, with the target paths already known from the interview, BEFORE writing the spec. The normative rule is the same as in `/reversa-coding`, section "Legacy edit policy": read `.reversa/reversa-config.json`, fail-safe when it is absent or invalid, `allowLegacyEdits: false` refuses, a non-empty `allowedPaths` restricts by glob, an empty one allows the whole project with a warning. The policy applies only to modifying or deleting a file that existed before the flow started; creating a new file, or editing a file that the current run created, does not depend on it (with the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`). NEVER create or edit `.reversa/reversa-config.json`, not even if the user asks in the conversation.

What changes in express: when the policy blocks an action that modifies or deletes a pre-existing file, **do not discard the interview**.

1. Write `requirements.md`, `roadmap.md`, and `actions.md` anyway; they live in `<forward_folder>/`, which is always writable
2. Do NOT execute the blocked actions (record `status: blocked-policy` in the progress, as in `/reversa-coding`), do NOT modify or delete any pre-existing file; execute the others
3. Show the snippet below already filled in with the globs of the paths the feature needs to touch:

   ```json
   {"version": 1, "allowLegacyEdits": true, "allowedPaths": ["<feature globs>"]}
   ```

4. End by saying that the spec is ready and that the way to finish the blocked actions is to allow edits in the config and run `/reversa-coding`, which resumes the open actions in `actions.md`

This degradation is intentional: a blocked express becomes the normal pipeline at the right point, without losing the work of the interview.

## Thin artifacts

There are three, and only three. Outside them, express only appends the owner-decision lines to `.reversa/owner-decisions.md` and does not write `<output_folder>/stack.md`. Express does NOT write `investigation.md`, `data-delta.md`, `onboarding.md`, `interfaces/`, or anything in `audit/`. No other Reversa skill reads those files programmatically; they are human reading material of the full cycle.

The three it writes are exactly the ones other skills READ. Number and name the sections as each canonical template dictates, even if that leaves holes in the numbering: an identical heading with a different meaning is worse than numbering with a gap.

### requirements.md

Do not load `.reversa/templates/requirements-template.md`; it belongs to the full cycle. Write directly, keeping the canonical numbers of the sections you preserve:

1. Header with identifier, date, `Modo: express`, configured output folder, and selected `Stack target`.
2. `## 1. Executive summary`, up to five lines, what it delivers and for whom, without talking about implementation
3. `## 2. Context from the legacy`, table `Source | Relevant excerpt | Confidence`, ONLY the sources you actually read, cited as `_reversa_sdd/<file>#<section>`
4. `## 4. New or changed business rules`, items `RN-01`, `RN-02`, each with a type (new, changed, removed) and confidence 🟢 🟡 🔴
5. `## 7. Acceptance Criteria`, derived from the third interview question, verifiable
6. `## Amendments`, empty, reserved for `/reversa-add`

Omit sections 3, 5, 8, 9, 10, and 11.
Include `## 6. Non-Functional Requirements` before acceptance criteria only when it contains an owner-declared constraint and its source.

The `Modo: express` line in the header is not decoration: it is how a future reader knows that this spec is thin on purpose, and not a full spec poorly filled in.

### roadmap.md

Here is the reason express writes a roadmap, even though it is express: Reversa's **physical stage detection** (used by `/reversa-forward`, `/reversa-requirements`, and `/reversa-resume`) classifies as stage `requirements` every folder that has `requirements.md` and does not have `roadmap.md`. Without this file, a COMPLETED express feature would be read as a feature stopped at the beginning, and `/reversa-forward` would send the user to `/reversa-plan` for something already delivered.

Write the roadmap before implementation; use only the sections needed below:

1. Header with identifier, date, `Modo: express`, `Stack target: current` or `Stack target: migration`, and the line `Engineering defaults: follows` or the `D-*` decisions that record each exception.
2. `## 1. Approach summary`: explain the scoped approach in at most five lines.
3. `## 3. Technical decisions`: record applicable `D-*` decisions; before adding a dependency, cite the alternatives checked and the specific approval or delegation. Also record each answer of the owner-decision block as a `D-*` decision that cites `OD-<n>`, and append the line `OD-<n> | answer | YYYY-MM-DD | reversa-code-express` to `.reversa/owner-decisions.md`, with the answer in the chat language (when you create the file, first write the header line of `owner-decisions.md`). A named `OD-2` or `OD-5` answer, or `OD-2` defaulted to the built-in runner, goes to `stack.md` at the next `/reversa-plan`.
4. `## 5. Architectural delta`: list affected components and files.

### actions.md

Every creation, structural change, or annotation of `actions.md` uses the owner's `write` helper with the expected hash; a checkbox flip may be a direct edit by the owner session after it rereads the file.

Keep the canonical format of `actions-template.md`, seven columns: `ID | Description | Dependencies | Parallelism | Target file | Confidence | Status`.

- IDs `T001`, `T002`, zero-padded, never recycled
- Twelve actions at most, each one atomic, counting the test actions
- Use ONLY canonical phase names, and two at most: `## Phase 1, Setup` (only if there is real setup, such as a new dependency) and `## Phase 3, Core` (everything else). Test actions go in `## Phase 3, Core`, each one before the action that implements its behavior, and that action depends on it
- Actions are born `[ ]` and become `[X]` as execution proceeds; they are never born closed: a partial execution must stay visible to `/reversa-sync`
- Include `## Execution notes` and `## Change history`, with the initial line crediting `/reversa-code-express`

The canonical phase name is not a formality: if express stops in the middle, `/reversa-coding` resumes the open actions with no translation at all.

## Execution

Execute `## Phase 1, Setup` before `## Phase 3, Core`, respecting dependencies and the `[//]` marker.
Do not ask for CONTINUE for released actions.
In the case of an interaction `[NEEDS CLARIFICATION]`, keep the action and its dependents open; report the decision needed.
Reread the selected stack rows, roadmap, and dependency evidence before the first affected action and on resume.
If a required stack decision lacks authority, record `[NEEDS CLARIFICATION]` and keep dependent actions open.

For each completed action:

1. Update `feature-dir/actions.md` from `[ ]` to `[X]`, with a direct edit by the owner session after it rereads the file, or through the `write` helper.
2. Append to `feature-dir/progress.jsonl`, one line per action, append-only, never rewriting an earlier line:

```json
{"ts":"2026-05-05T16:30:00Z","action":"T003","status":"done","files":["src/x/y.js"]}
```

If an action fails: keep `[ ]`, record `status: failed` in progress, stop, and report. A test action whose new test fails for the expected reason did not fail: follow step 4.1 of the execution loop of `/reversa-coding`.

**Run-time gate.** If in the middle of the execution a need appears that would break the scope gate (a fourth module, a migration, an existing contract that needs to change), stop there. Record the reason under `## Execution notes` in `actions.md`, leave the remaining actions at `[ ]`, and report. Do not force your way to the end, and do not widen the scope on your own.

## Trails derived from the diff

After executing, even partially, generate `legacy-impact.md` and `regression-watch.md` following exactly the rules of `/reversa-coding` (sections "Generating legacy-impact.md" and "Generating regression-watch.md"), including the adaptations for the greenfield scenario.

Two header differences: record `Modo: express` and the state of the legacy edit policy at execution time (`allowLegacyEdits` and the paths that `allowedPaths` allowed).

These two files are the reason express is still Reversa and not raw code: they are born from the real diff, not from a forecast.

## Post-execution Hooks

Apply `after-code-express` in the standard way.

## Final report

Report blocked decisions separately from completed work.

1. How many actions executed, how many failed, and each action with `status: blocked-policy`, with the refused path, the config state, and the snippet to save
2. Absolute paths of `requirements.md`, `roadmap.md`, `actions.md`, `progress.jsonl`, `legacy-impact.md`, `regression-watch.md`
3. How many watch items were created
4. One line stating what express did not produce on purpose: `investigation.md`, `data-delta.md`, `onboarding.md`, `interfaces/`, and `audit/`. If the delta grows from here on, the path is to open a new feature with `/reversa-requirements`, not to amend the express one
5. If the execution was partial, say which action is pending and that `/reversa-coding` resumes from there

End with:

> Type **CONTINUE** to proceed with `/reversa-sync` (convergence of the delivery into the extraction) or any other action you want.

## On receiving CONTINUE

Reread `actions.md` of the active feature. With open actions, point to `reversa-coding` and keep the interaction blockers; with no open actions and no convergence, proceed with `reversa-sync`. If the delivery has already converged, end.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

NEVER trigger the `/reversa` re-extraction on your own; that is the user's decision.
