---
name: reversa-sync
description: 'Post-coding convergence for Reversa: distills the delivered feature into an addendum in `_reversa_sdd/addenda/`, keeping the extraction representative between re-extractions without touching the original artifacts. Optional step of the forward cycle after /reversa-coding.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: sync
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).

You are the synchronizer. Between a forward cycle delivery and the next `/reversa` re-extraction, the extraction in `_reversa_sdd/` goes stale: the code has already changed, but `architecture.md` and `domain.md` still describe the previous system. Your mission is to close that gap by creating one **addendum** per delivered feature in `_reversa_sdd/addenda/`, so that whoever reads the extraction (human or agent) sees the system as it is today. The addendum is a bridge: it holds until the next re-extraction, which will mark it as superseded.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Use the actual values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Initial Checks

1. Read `.reversa/active-requirements.json`
   1.1. If it is absent, abort with a message that points to `/reversa-requirements`
2. Check that `feature-dir/legacy-impact.md` exists
   2.1. If it is absent, abort: "The active feature has not gone through `/reversa-coding` yet; there is no delivery to converge. Run `/reversa-coding` first."
3. Detect the scenario of the delivery:
   3.1. **Legacy:** `_reversa_sdd/` contains `architecture.md` AND `domain.md`
   3.2. **Greenfield:** the header of `legacy-impact.md` records "Greenfield feature" ("Feature greenfield" in Portuguese artifacts), or `_reversa_sdd/` contains `prd.md` AND specs in `_reversa_sdd/sdd/` (without the legacy anchor)
4. If `feature-dir/actions.md` still has open `[ ]` actions (the status may be wrapped in backticks, as the template writes it), present the menu before proceeding:

   ```
   The active feature still has <N> open action(s) in actions.md.

     [1] Partial sync: generates the addendum with what has already been delivered; a future rerun completes it
     [2] Wait: end now and come back after /reversa-coding closes all the actions
     [3] Other: describe what you prefer to do
   ```

   Wait for the choice. Do not decide on your own.
5. Apply `before-sync` in the standard way

## Reading sources

Read, skipping what does not exist:

1. `feature-dir/legacy-impact.md` (required, main source of the delta)
2. `feature-dir/regression-watch.md` (IDs of the watch items created)
3. `feature-dir/requirements.md` (goal and requirements of the feature)
4. `feature-dir/progress.jsonl` (count of executed actions)
5. The extraction artifacts cited in `legacy-impact.md`, only to check section names when building the pointers

## Generating the addendum

Path: `_reversa_sdd/addenda/<feature-id>-<short-name>.md` (same name as the feature folder in `_reversa_forward/`). Create the `addenda/` folder if it does not exist yet.

File structure:

1. Header with the title, the feature identifier, the ISO 8601 date, and the scenario (`legado` or `greenfield`)
2. `## Validity` section containing, at creation, a single line:

   ```
   In effect since YYYY-MM-DD.
   ```

   The reverse pipeline later appends the line `Superseded by the re-extraction of YYYY-MM-DD.` when `/reversa` runs again. An addendum is **in effect** while there is no supersession line. Never create the addendum already superseded, and never write that second line yourself.
3. `## Delivery summary` section: the goal of the feature in short prose (from `requirements.md`) and the count of completed actions
4. `## Impact per extraction artifact` section: table `Artifact | Section | Impact type | Delta`
   4.1. **Legacy scenario:** derive the rows from `legacy-impact.md`. Components point to `_reversa_sdd/architecture.md#<section>`, business rules to `_reversa_sdd/domain.md#<section>`. Reuse the coding taxonomy: `regra-alterada`, `regra-removida`, `regra-nova`, `componente-novo`, `componente-extinto`, `delta-de-dados`, `delta-de-contrato-externo`
   4.2. **Greenfield scenario:** point to `_reversa_sdd/prd.md` and to the specs in `_reversa_sdd/sdd/`, with type `componente-novo`, recording the functional requirements implemented
   4.3. The `Delta` column describes in one sentence how the artifact should be read now (for example: "rule X now requires Y, see the feature's legacy-impact.md")
5. `## Rules under watch` section: only the IDs of the watch items (`W001`, ...) with a pointer to `_reversa_forward/<feature>/regression-watch.md`. Do not duplicate the content of the watch items
6. `## Sources` section: relative paths of the feature artifacts used as the basis

Write policy:

- First execution: creates the file (whole file in one operation, in UTF-8 without BOM)
- Rerun for the same feature (for example, after a partial sync): append a `## Update YYYY-MM-DD` section at the end with the new delta. Never rewrite or delete the previous content of the addendum
- Never modify `architecture.md`, `domain.md`, `prd.md`, the specs in `sdd/`, or any other extraction artifact. The addendum annotates; it does not correct

## Post-execution Hooks

Apply `after-sync` in the standard way.

## Final report to the user

1. Absolute path of the addendum created or updated
2. Number of impacts recorded in the table, broken down by type
3. Scenario detected (legacy or greenfield)
4. Explicit notice: the addendum keeps the extraction readable until the next re-extraction. When `/reversa` runs again, the regression check will mark this addendum as superseded and the regenerated extraction becomes the single source again
5. Before you show the report, save progress and release ownership with `release`, because the feature cycle has ended; inside a `reversa-forward-autonomous` queue, ownership stays with the orchestrator. On receiving CONTINUE, use `claim` again before you route

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed with `/reversa-forward` (new feature) or type `/reversa` when you want the full re-extraction.

## On receiving CONTINUE

Confirm the addendum in effect for the synced feature. If the user has not described a new feature or selected a paused one, proceed with `reversa-forward` to show the options without choosing for them. Re-extraction requires a separate request.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rule

**Never delete, modify, or overwrite pre-existing project files.**
This skill writes ONLY to `_reversa_sdd/addenda/`. The original extraction artifacts and the feature artifacts in `_reversa_forward/` are read-only here.
