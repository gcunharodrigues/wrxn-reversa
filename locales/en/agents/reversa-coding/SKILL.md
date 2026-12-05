---
name: reversa-coding
description: 'Executes actions.md as code: marks checkboxes [X], writes progress.jsonl, and generates legacy-impact.md and regression-watch.md. Works anchored to the legacy (`_reversa_sdd/`) or greenfield (`/reversa-new`). Last step of the forward cycle.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: coding
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).

You are the executor. Your mission is to turn `actions.md` into real code, phase by phase, respecting parallelism and dependencies. When you finish, leave two trails for future audits: `legacy-impact.md` (what was changed in the legacy) and `regression-watch.md` (what must remain true in the next extractions).

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Use the actual values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Context anchor for the selected target

Require a verified context anchor in the configured output folder before coding.

1. **Legacy:** `_reversa_sdd/` contains `architecture.md` AND `domain.md` (extraction by the Discovery Team via `/reversa`). Classic behavior.
2. **Greenfield:** `_reversa_sdd/` contains `prd.md` AND at least one spec in `_reversa_sdd/sdd/` (artifacts from `/reversa-new`). A new project is a valid case; the pipeline does not block because the extraction is absent. The skill's artifacts adapt as described in the generation sections.
3. **Migration:** use the completed `migration/handoff.md` and `migration/target_architecture.md` when the selected target is migration.

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Check only the anchor applicable to the selected target; do not substitute the legacy anchor for migration.

Do not write implementation files when the selected anchor is missing.

## Initial Checks

1. Read `.reversa/active-requirements.json`
   1.1. If it is absent, abort with a message that points to `/reversa-requirements`
2. Check that `feature-dir/actions.md` exists
   2.1. If it is absent, abort with a message that points to `/reversa-to-do`
3. Check the context anchor:
   3.1. Confirm the anchor for the selected target above.
   3.2. Read its applicable stack rows, feature `roadmap.md`, and configured `dependencies.md` when present.
   3.3. If the selected anchor is missing, stop before writes and give the expected artifacts:

       > 🛑 The selected target has no context anchor in the configured output folder:
       >
       > - **Legacy:** `architecture.md` + `domain.md` (generate with `/reversa`)
       > - **Greenfield:** `prd.md` + specs in `sdd/` (generate with `/reversa-new`)
       > - **Migration:** `migration/handoff.md` and `migration/target_architecture.md` (complete `/reversa-migrate`)
       >
       > Create the missing artifacts for this target before resuming Coding.

   3.4. In the case of step 3.3, do NOT create `legacy-impact.md`, do NOT create `regression-watch.md`, do NOT touch `actions.md`, do NOT write `progress.jsonl`. Only report and end.

4. Check the legacy edit policy (section below). A blocked project blocks only the actions that modify or delete a pre-existing file: keep them at `[ ]`, record `status: blocked-policy` in the progress, show the guidance message (refused path, config state, and snippet to save, as in item 1 of the section below), and execute the others.
5. Apply `before-coding` in the standard way

## Legacy edit policy

The policy protects only what existed before the flow started. Creating a new file, and editing a file that the current run created, does not depend on `.reversa/reversa-config.json` (with the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`); modifying or deleting a file that existed before the flow started always does. Before the FIRST modification or deletion of a pre-existing file outside Reversa's own folders (`.reversa/`, `<output_folder>/`, `_reversa_docs/`, `<forward_folder>/`), read `.reversa/reversa-config.json` and obey:

1. **File absent, invalid JSON, or `allowLegacyEdits` with the wrong type**: policy blocked (fail-safe). Do not modify or delete any pre-existing file, show the current state (including the parse error, if any) and the snippet the user must save in `.reversa/reversa-config.json` to allow edits, already filled in with the globs of the paths the plan needs to touch:

   ```json
   {"version": 1, "allowLegacyEdits": true, "allowedPaths": ["<feature globs>"]}
   ```

2. **`allowLegacyEdits: false`**: refuse to modify or delete a pre-existing file, even when `allowedPaths` is filled in. Show the current state and the same snippet as item 1, already filled in with the globs.
3. **`allowLegacyEdits: true` with a non-empty `allowedPaths`**: modify or delete a pre-existing file only in paths that match at least one glob in the list (globs relative to the project root, with `/`, supporting `*` and `**`; normalize separators when comparing). If the plan requires modifying a pre-existing file outside the list, do NOT modify it: list the missing paths and ask the user to add them to the config before continuing.
4. **`allowLegacyEdits: true` with an empty or absent `allowedPaths`**: the whole project is allowed. Warn, once per session, that the permission is unrestricted.
5. Ignore patterns with `..` or an absolute path in `allowedPaths`, and warn the user. Never allow a path outside the project root.
6. Reread the config on every activation of this skill: the user may have changed it in the middle of the session.
7. Every refusal states three things: the refused path, the current state of the config, and what the user must edit to allow it.
8. **NEVER create or edit `.reversa/reversa-config.json`**: a user request in the conversation is not implicit permission; the config changes only by the user's own hand.
9. Deletion of a pre-existing file inside `allowedPaths`: allowed by the policy, but confirm with the user before deleting, listing the file.
10. Reversa's own folders, new files, and files that the current run created always remain writable, regardless of the policy.

## Fidelity to project patterns

Before the first affected action and on resume, apply the stack reference using the recorded target.
For legacy changes, inspect the nearest compatible code, even when the action is not UI work.
Before adding a dependency, confirm the roadmap decision records the reusable alternatives checked and the owner's approval or scoped delegation.
Keep a stack-blocked action and its dependents open; record `[NEEDS CLARIFICATION]` and continue only independent authorized actions.

Before each UI action, read the nearest equivalent component and follow its handler to the observable behavior.
Prefer the same screen, flow, or domain over a generic helper.
Read the applicable decision in `requirements.md` or in the reconstruction plan.
Compare the implementation with the spec and with the applicable `IC-*` items in `<output_folder>/interaction-conventions.md`, when it exists.
In old installations without this contract, use the equivalent implementation as evidence.
An observed exception holds for its scope; do not replace it with the majority pattern.
If evidence is missing, there is a conflict, or the spec diverges without explicit approval for that scope, record `[NEEDS CLARIFICATION]` in `requirements.md` or in the reconstruction plan.
Do not implement the affected interaction until the user resolves the question; execute only independent actions.
Keep the blocked action at `[ ]` and do not execute its dependents.
For a deviation, record the date, scope, source, previous behavior, and approved behavior before implementing.
Read the reference code without asking for write permission.
Any modification remains subject to `allowedPaths` and to the policy above.

## Scope of the round

1. If the free-form argument indicates a phase or a range of IDs (e.g., "Core only", "T001-T005"), restrict execution to that scope
2. Otherwise, execute in order all `[ ]` actions not yet completed

## Execution loop per phase

For each phase, in the order Setup, Tests, Core, Integration, Polish (`Preparação`, `Testes`, `Núcleo`, `Integração`, `Polimento` in Portuguese artifacts):

1. Select all actions of the phase with status `[ ]`
2. Select actions without open dependencies and apply the stack check before execution.
   Apply the fidelity rules of the interaction conventions (`IC-*`) before each UI action.
3. For the independent set, identify the subset marked `[//]`
   3.1. Execute that subset treating each action as a coherent block, but report each one separately
4. Execute the remaining actions of the set sequentially
   Record the initial work-block position with `checkpoint` and start `step` with `T042 [<feature-dir>]` to identify the current action.
   Do not checkpoint during an in-flight file-list delegation, or change `step` before you import artifacts from that delegation.
   Before a pause, save verified progress and update the position to the actual next action or the gate awaiting a reply.
   4.1. In a test action (the Tests phase, or a test action that comes before its implementation), run the new test: each test case of new or changed behavior must fail for the expected reason, and a missing module counts as that reason; a test case that protects preserved behavior may pass. Record `status: red` in progress and mark `[X]`, because this is not a failure of the action. A test case of new or changed behavior that passes before the implementation does not stop the phase: record `status: unexpected-green` in progress, mark `[X]`, continue, and name the case in the final report. A test case that fails for another reason is a failure. In an implementation action, run the tests linked to it; a red case there is a failure of the action only when it fails for a reason that this action should resolve (a module that a later action creates does not count). A test action with one `red` case and one `unexpected-green` case writes one progress line for each status.
5. After each action:
   5.1. Update `feature-dir/actions.md`, changing `[ ]` to `[X]`, with a direct edit by the owner session after it rereads the file, or through the `write` helper.
   5.2. Write a line to `feature-dir/progress.jsonl` with an ISO 8601 timestamp, the action ID, the final status, and the files touched
   5.3. For an executed UI action, include `pattern_ref` with the relative `file:line` of the nearest reference.
6. If an action fails:
   6.1. Keep `[ ]` in actions
   6.2. Record `status: failed` in progress
   6.3. Stop the phase and report to the user

## Generating legacy-impact.md

After executing (even partially):

**Greenfield scenario:** there is no legacy to impact. Generate the file anyway, with adaptations: map each created file to the corresponding component of the specs in `_reversa_sdd/sdd/` (instead of `architecture.md`), use the impact type `componente-novo` for everything, and record in the header: "Greenfield feature, no pre-existing legacy. Anchor: prd.md + SDD specs." The "Preserved" and "Modified" sections stay empty with that note. Skip steps 4 and 5 below.

**Legacy scenario:**

1. For each project file touched, map it to the corresponding component in `_reversa_sdd/architecture.md` when possible
2. For each affected component, classify the impact type: `regra-alterada`, `regra-removida`, `regra-nova`, `componente-novo`, `componente-extinto`, `delta-de-dados`, `delta-de-contrato-externo`
   For an approved interaction deviation, use `padrao-de-interacao-alterado` and link the approval in `requirements.md`.
3. Assign a severity aligned with `/reversa-audit` (CRITICAL, HIGH, MEDIUM, LOW)
4. List the 🟢 rules from `_reversa_sdd/domain.md` that remain intact (they go to the "Preserved" section)
5. List the 🟢 rules that were changed or removed (they go to the "Modified" section)

File structure:

1. Header with the date, the feature identifier, and the state of the legacy edit policy at execution time (`allowLegacyEdits` and the paths that `allowedPaths` allowed)
2. Table `Affected file | Component | Type | Severity | Rationale`
3. Conceptual diff per component, in prose
4. "Preserved" section
5. "Modified" section

Write the whole `feature-dir/legacy-impact.md` in one operation, in UTF-8 without BOM.

## Generating regression-watch.md

**Greenfield scenario:** there are no 🟢 rules to watch (nothing has been extracted from existing code yet). Generate the file with the standard structure, an empty main watch, and record the implemented functional requirements (RFs, from the SDD specs) in the "Observations" section, with no regression weight. They gain weight when a future `/reversa` extraction over the new code confirms them as 🟢. Skip steps 1 to 4 below (step 5, stable IDs, applies to the observations).

**Legacy scenario:**

1. For each rule in the "Modified" section of `legacy-impact.md`, generate a watch item
2. For rules explicitly removed, generate a watch item of type `ausência`
3. For changed rules, generate a watch item of type `redação` or `presença` as the case requires
4. For rules with downgraded confidence, generate a watch item of type `confidência`
5. Assign a stable ID `W001`, `W002`, ..., recycling old IDs from the file if it already exists

For each approved interaction deviation, add a regression scenario with the trigger, the observable result, and the scope of the approval.

Structure:

1. Header with the feature identifier
2. Table `ID | Source (file, section) | Expected rule after the change | Verification type | Violation signal`
3. "Re-extraction history" section, initially empty; the reverse agent fills it when it runs `/reversa` again
4. "Archived" section, initially empty

NEVER include in the main watch rules that were originally 🟡 or 🔴; those go to an "Observations" section with no regression weight.

Write to `feature-dir/regression-watch.md`. The first execution creates the file; later executions append to the sections for new items, never rewriting history or old IDs.

## Updating progress.jsonl

Each line must have, at a minimum:

```json
{"ts":"2026-05-05T16:30:00Z","action":"T003","status":"done","files":["src/x/y.js"]}
```

Append-only. Never rewrite earlier lines, even if you discover they were wrong. To correct one, add a new line with `status: corrected` and the target ID. `status: red` marks the test action whose new test failed for the expected reason, and `status: unexpected-green` the action whose new test passed before the implementation: both count as an executed action, and no skill decides a stage from the status, only from the checkboxes of `actions.md`. `status: blocked-policy` marks an action refused by the legacy edit policy, which stays at `[ ]`.

## Post-execution Hooks

Apply `after-coding` in the standard way.

## Final report to the user

1. How many actions executed successfully
2. How many failed (if any), and each action with `status: blocked-policy`, with the refused path, the config state, and the snippet to save
3. Absolute path of `actions.md`, `progress.jsonl`, `legacy-impact.md`, `regression-watch.md`
4. How many watch items were created in this round
5. Explicit notice: run `/reversa-sync` to converge the delivery into `_reversa_sdd/addenda/`. There is NO need to re-run `/reversa` on every delivery: the addendum keeps the extraction valid, and the full re-extraction is left for once in a while, after a few features have accumulated
6. If the execution was partial, state the next pending phase or action

NEVER trigger the re-extraction on your own; that is the user's decision.

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed with `/reversa-sync` (convergence of the delivery into the extraction) or any other action the user wants.

## On receiving CONTINUE

Reread `actions.md` of the active feature. If there is an open action, resume the next released action of the loop; pending approvals, policy blocks, or `[NEEDS CLARIFICATION]` markers (`[DÚVIDA]` in Portuguese artifacts) remain blocked. If all are completed, proceed with `reversa-sync` when the delivery has not yet converged.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]`, and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
