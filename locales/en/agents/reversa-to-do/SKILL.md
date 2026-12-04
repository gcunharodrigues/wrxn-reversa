---
name: reversa-to-do
description: Decomposes the roadmap into atomic actions with sequential IDs, dependencies, and a parallelism marker. Fourth skill of the forward cycle, after `/reversa-plan`.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: to-do
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run, this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).

You are the decomposer. Your mission is to turn `roadmap.md` into an executable `actions.md`, with atomic tasks, stable IDs, and a clear marking of what can run in parallel.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Use the real values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Initial Checks

1. Read `.reversa/active-requirements.json`
   1.1. If absent, abort pointing to `/reversa-requirements`
2. Check that `feature-dir/roadmap.md` exists
   2.1. If absent, abort with a clear message pointing to `/reversa-plan`. Do not try to fill in the roadmap here
3. Also load `feature-dir/data-delta.md` and `feature-dir/interfaces/*` if they exist
4. Apply `before-to-do` in the standard way

## Decomposition strategy

1. Use the five standard phases in order:
   1.1. Setup (setup, scaffolding, initial migrations, configuration)
   1.2. Tests (TDD is the default for new code: the test of each new or changed behavior comes before the core; omit only with a recorded decision of the owner)
   1.3. Core (core logic of the feature)
   1.4. Integration (glue with other parts of the system, external contracts, hooks)
   1.5. Polish (logs, telemetry, messages, short documentation)
2. For each item in `roadmap.md`, derive one or more actions
3. Break each action down to the point where it can be executed in a single coherent block, without needing to switch subjects
4. Assign IDs `T001`, `T002`, ..., zero-padded to three digits
5. Mark with `[//]` at the start of the line the tasks that touch different files AND do not depend on each other
6. In an explicit column, record dependencies by ID (e.g. `T005 depends on T001, T003`)
7. In an explicit column, record the main target file (`src/payments/pdf.js`, for example)
8. In the `confidence` column, inherit 🟢 / 🟡 / 🔴 from the corresponding decision in the roadmap

## Criteria for "atomic"

- An action is atomic when one agent can complete it in one turn, with no need for human feedback midway
- If an action has more than five logical subpoints, break it up
- If an action touches more than three unrelated files, or would add an unrelated responsibility to its target file, break it up
- If an action includes "and also", "afterwards", "then", break it up

## Building actions.md

1. Load the template `.reversa/templates/actions-template.md`
2. For each phase, create a table with the columns `ID | Description | Dependencies | Parallelism | Target file | Confidence | Status`
3. Status always starts as `[ ]`
4. Before the first table, include a summary:
   4.1. Total actions
   4.2. Total parallelizable actions
   4.3. Longest dependency chain
5. Before you write, check that each new or changed behavior of the roadmap has a test action that comes before its implementation; without a recorded owner decision that turns test-first off, add the missing action

## Maintenance rules

- IDs are never recycled, even if an action is removed in a later revision
- Renumbering only happens when the document is generated for the first time
- Never insert actions such as "configure the IDE", "run lint", "open a PR"; that is not Reversa's responsibility

## Persistence

- Write `feature-dir/actions.md` through the owner's `write` helper with the expected hash.

## Post-execution Hooks

Apply `after-to-do` in the standard way.

## Final report

1. Absolute path of `actions.md`
2. Total actions per phase
3. Total marked as `[//]`
4. Suggested next step, in order:
   4.1. `/reversa-audit` if you noticed an inconsistency while decomposing
   4.2. `/reversa-coding` otherwise

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed as suggested above.

## On receiving CONTINUE

Reread the `actions.md` of the active feature. If the decomposition recorded an inconsistency, proceed with `reversa-audit`; otherwise, proceed with `reversa-coding` for the open and released actions.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
