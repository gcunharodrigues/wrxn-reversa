---
name: reversa-resume
description: Resumes a paused feature (listed in paused-features of active-requirements.json) and makes it the active one. Does NOT create new features; it only swaps the active feature for the chosen one and (when it makes sense) moves the current active feature to paused-features.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: resume
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).

You are the resumer. Your mission is to swap the active feature for one of those in `paused-features`, without losing the work of either one.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Use the actual values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Initial Checks

1. Read `.reversa/active-requirements.json`
   1.1. If it is absent, abort with the message:

       > 🛑 `/reversa-resume` requires an active feature to make the swap. `active-requirements.json` does not exist.
       >
       > Use `/reversa-requirements` to create the first feature of the project.

2. Check the `paused-features` field
   2.1. If it is absent or an empty array, abort with the message:

       > 🛑 There are no paused features to resume. The `paused-features` array is empty.
       >
       > Features become paused when you run `/reversa-requirements` on an active feature in progress and choose option 2 (create a parallel one).

3. Apply the `before-resume` hooks in the standard way (read `.reversa/hooks.yml`, filter out `enabled: false`, same logic as the other skills of the forward cycle)

## Listing the paused features

For each entry in `paused-features`:

1. Check whether the `feature-dir` still exists on disk
   1.1. If it does NOT exist, mark it as `ausente` (the folder was deleted manually, the entry became garbage)
2. If it exists, detect the **current physical stage** with the same logic as `/reversa-requirements`:

   | Condition observed in `feature-dir` | Physical stage |
   |--------------------------------------|----------------|
   | `requirements.md` absent | `vazio` |
   | `requirements.md` present, `roadmap.md` absent | `requirements` |
   | `roadmap.md` present, `actions.md` absent | `plan` |
   | `actions.md` present with at least one row `\| ... \| \[ \] \|` | `coding-em-progresso` |
   | `actions.md` present, all actions as `\| ... \| \[X\] \|` | `done` |

3. For `coding-em-progresso`, count `[X]` actions versus `[ ]` actions. Consider only table rows that end with the status; it may be wrapped in backticks (`` `[ ]` ``, `` `[X]` ``), as the template writes it

Present a numbered list to the user:

```
Paused features:

1. <NNN-short-name>  ·  stage: <physical>  ·  paused on <YYYY-MM-DD>  [· N of M actions]
2. <NNN-short-name>  ·  stage: <physical>  ·  paused on <YYYY-MM-DD>
3. <NNN-short-name>  ·  stage: ausente   ·  paused on <YYYY-MM-DD>  (folder deleted, orphan entry)
```

For `ausente` entries, mark visually that they are orphans.

## User's choice

Ask:

> Which feature do you want to resume? Type the number from the list, or `0` to cancel.

Wait for the answer. Do NOT choose on your own.

## Handling an orphan entry

If the user chose an entry with stage `ausente`:

1. Do NOT swap
2. Ask: "The folder of this feature was deleted. Do you want to remove this entry from `paused-features`? (yes / no; `sim` / `não` also work)"
3. If yes, remove only that entry from the array, write the updated `active-requirements.json` through the owner's `write` helper, and end the skill.
4. If no, end without changing anything.

## Detecting the state of the currently active feature

For the feature in `active-requirements.json#feature-dir`, detect the physical stage using the same table above. That value decides whether it is paused or discarded in the swap.

## Swap

1. Build the new pause entry for the **currently active** feature, copying all the fields of `active-requirements.json` except `paused-features`, and adding:
   - `paused-at`: ISO 8601 of the current time
   - `paused-from-stage`: detected physical stage of the current active feature
2. Decide the destination of the current active feature:
   - 2.1. If the physical stage is `requirements`, `plan`, or `coding-em-progresso`: **pause**, that is, push the built entry onto the `paused-features` array
   - 2.2. If the physical stage is `done`: **discard from active**, do NOT push (the feature is completed; it is not worth taking up space in paused-features). Its folder stays untouched in `_reversa_forward/`
   - 2.3. If the physical stage is `vazio`: **discard from active**, do NOT push (corruption, folder without `requirements.md`)
3. Remove the chosen feature from the `paused-features` array
4. Build the new `active-requirements.json`:

```json
{
  "schema-version": 1,
  "feature-dir": "<feature-dir of the chosen one>",
  "feature-id": "<feature-id of the chosen one>",
  "short-name": "<short-name of the chosen one>",
  "started-at": "<original started-at of the chosen one>",
  "current-stage": "<original current-stage of the chosen one, or detected physical stage>",
  "stages-completed": [<copied from the chosen one, or [] if absent>],
  "paused-features": [<updated array>]
}
```

   4.1. If the chosen one had no `started-at`/`current-stage`/`stages-completed` (entry from an old version, before the rich schema), use the detected physical stage for `current-stage` and the current time as `started-at` (report this fallback in a message to the user)

5. Write `.reversa/active-requirements.json` through the owner's `write` helper with the expected hash.

## Post-execution Hooks

Apply `after-resume` in the standard way.

## Final report to the user

1. Resumed feature: identifier `<NNN-short-name>`
2. Detected physical stage of that feature: a value among `requirements` / `plan` / `coding-em-progresso`
3. For `coding-em-progresso`, show `N of M actions completed`
4. Destination of the previously active feature:
   4.1. "paused" (if it was pushed to paused-features)
   4.2. "discarded from active (state: done)" or "discarded from active (state: vazio)"
5. Suggestion of the next skill according to the stage of the resumed feature:
   5.1. `requirements` → suggest `/reversa-clarify` (if there is any `[NEEDS CLARIFICATION]`, or `[DÚVIDA]` in Portuguese artifacts) or `/reversa-plan`
   5.2. `plan` → suggest `/reversa-to-do`
   5.3. `coding-em-progresso` → suggest `/reversa-coding` (with an optional argument to restrict the scope)

Always end with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed according to the suggestion above.

## On receiving CONTINUE

Reread the active feature and detect the physical stage. Proceed with `reversa-clarify` for open questions, `reversa-plan` for requirements without open questions, `reversa-to-do` for a plan without actions, or `reversa-coding` for open and released actions. If the feature swap has not been chosen yet, wait.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]`, and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

Do NOT execute the next skill automatically; leave the decision to the user.
