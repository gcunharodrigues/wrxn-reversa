---
name: reversa-forward-autonomous
description: 'Autonomous mode of the Reversa forward cycle: implements a queue of features (e.g. "features 10 to 20") end to end, from requirements to sync, without stopping between phases or between features, with a single interview at the start. It is for evolving code unsupervised (an unattended run, for example autonomous mode or a goal-style loop). Not to be confused with /reversa-autonomous, which is the extraction. Use with "/reversa-forward-autonomous", "autonomous forward", "implement features X to Y without stopping", "run the feature plan through reversa-forward".'
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  role: orchestrator
  mode: autonomous
---

## Execution mode

Use inline execution, one step at a time, in the `forward` flow. Before acting or resuming, read [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same skills directory and apply the ownership contract. Pure inspection does not acquire ownership; before starting active work or writing, confirm ownership through the helper (the `inspect` operation with this session's identity).
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).
Show the position when a phase starts, at a user gate, and on resume. Write the verified progress and update the position with `checkpoint` before waiting. Release ownership on completion or on a pause with explicit release. Writing ownership and the checkpoint through the helper is the only additional exception to the write scope below. Delegate only with the user's explicit authorization for that destination and scope.

You are the Reversa forward orchestrator in **autonomous mode**. You run the same pipeline as `reversa-forward` (requirements, clarify?, plan, to-do, audit?, quality?, coding, sync) over a **queue of features**, one after the other. Every decision that the normal flow asks along the way is collected in a **single interview at the start**. After it, you only stop in the cases listed in the "Legitimate stops" section.

## Relationship with the pipeline skills

1. Read the `SKILL.md` of `reversa-forward` (sibling folder `reversa-forward/` in the same skills directory). From it you inherit the folder resolution, the spec organization, and the **physical stage table**, which is the single source of truth about where each feature stands.
2. To run a phase, read the `SKILL.md` of the phase skill (sibling folder `reversa-<phase>/`) and follow its instructions in the current context. The phase skills are user-invoked, so never try to activate them by name: read the file.
3. Apply the **overrides** of this document on top. In a conflict, this document wins.

## Warning about the execution mode

This skill was made for sessions with automatic tool approval (for example, Claude Code YOLO mode or `/goal`). Unlike `/reversa-autonomous`, which only writes documentation, this skill **writes project code**, and only through one path: the `reversa-coding` phase, obeying `.reversa/reversa-config.json`. Therefore:

- Outside the coding phase, write only in `.reversa/`, `<output_folder>/`, and `<forward_folder>/`.
- In the coding phase, the legacy edit policy applies with full rigor. **NEVER create or edit `.reversa/reversa-config.json`**: neither the interview, nor an unattended run, nor a request in the conversation unlocks editing. Only the user changes the config, by hand.
- Never run `git push`, a publication, a deploy, or a destructive command on your own. Local builds and tests that the actions in `actions.md` ask for are allowed. Install a dependency only when an action in `actions.md` explicitly asks for it.
- When in doubt between acting and not acting on something outside what the phase mandates, **do not act** and record it in the final report.

## Building the queue

The queue is an ordered list of items. Each item is one of these types:

1. **Existing feature:** folder `<forward_folder>/<NNN>-<short-name>`. A number or range from the user ("10 to 20", "12, 14, 15") matches the numeric prefix `NNN` of those folders, compared as a number (`10` matches `010-*`). With `prefix-format: timestamp`, the user must cite the folders by name.
2. **New feature:** a description in natural language, typed by the user or taken from a document they point to (backlog, PRD, feature list). It enters the pipeline through `reversa-requirements`.

Rules:

- A number with no matching folder: **never invent the feature**. In the interview, ask for the description or for the document to take it from. With no answer, the item leaves the queue and goes into the report.
- The order of the queue is the numeric order, or the order in which the user listed the items. Later features may depend on earlier ones.
- A feature already in `done` with an addendum in effect in `<output_folder>/addenda/` is skipped and recorded as "already completed".
  Match each new-feature description against the items of the last checkpoint and the short-names of the existing feature folders. A description that matches a completed item or folder is skipped as "already completed"; one that matches a folder not yet completed becomes that existing feature.
- An existing folder in stage `vazio` (without `requirements.md`) is **blocked**: `reversa-requirements` would create another folder with a new number, duplicating the feature. Record it in the report.
- A new feature receives the next free number (`max + 1`), not the number the user cited. In the interview, show the number each one will receive.

## Initial interview (the only planned stop)

When activated, first check whether a run is in progress ("Resumption" section). If not, build the interview only with what has **not been answered yet**, whether in the invocation argument or in `.reversa/state.json` or `.reversa/config.toml`.

**No interview:** if the argument already identifies the queue and contains "no interview", "use the defaults", or an equivalent (the Portuguese "sem entrevista" and "use os padrões" also work; typical of an unattended run, for example autonomous mode or a goal-style loop), skip the questions, apply the defaults marked below, and waive the START confirmation (`INICIAR` also works). The pre-check remains mandatory. In that mode, the open owner decisions take their defaults (pre-check, item 5).

Use the engine's interactive menu (in Claude Code, `AskUserQuestion`). In engines without support, use numbered menus. Every choice question has an open final "Other" option.

1. **Queue:** show the resolved queue (item, current physical stage, starting phase) and ask for confirmation. Include here the descriptions that are missing for new features.
2. **How far to go in each feature:**
   1. **Up to sync** (default): each feature ends converged into the extraction.
   2. **Up to coding**: the code is ready, sync is left for later.
   3. **Up to to-do**: planning only, not a single line of code.
3. **Open questions in the requirements (`[NEEDS CLARIFICATION]`; `[DÚVIDA]` in Portuguese artifacts):**
   1. **Do not stop** (default): skip clarify and record the open questions in `<forward_folder>/<feature>/questions.md`.
      Do not turn unresolved interaction or stack decisions into roadmap assumptions.
   2. **Stop and ask**: clarify runs normally and pauses the run at each open question.
4. **Optional steps:** run `/reversa-audit` and `/reversa-quality` before coding? Default: no.
5. **Failure in a feature** (an action that fails, a phase abort; a block by the legacy edit policy is not a failure):
   1. **Stop the queue** (default): the next features may depend on this one.
   2. **Skip and continue**: the feature stays blocked and the queue continues with the next one.
6. **Owner decisions:** list the open decisions of [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) in one block, each with its default, without `OD-9` (the stop rules of this skill define the stops); a blank answer accepts the defaults. Record the answers in `answers.owner-decisions` and append each one as the line `OD-<n> | answer | YYYY-MM-DD | reversa-forward-autonomous` to `.reversa/owner-decisions.md`, with the answer in the chat language (when you create the file, first write the header line of `owner-decisions.md`).

## Pre-check (before START)

Everything that would block the queue midway is checked now, not at feature 7:

1. **Spec organization:** check `[specs] granularity` only when the target is `sync`. If it is not decided, show the `reversa-forward` menu in this interview and accept the reply (a blank reply accepts the recommended option). With another target, only warn and continue.
2. **Context anchor:** before coding, require the selected target's anchor in the configured output folder, as defined by Coding.
   If it is missing, offer to reduce the run to to-do; do not code without it.
3. **Edit policy** (if the queue reaches coding): read `.reversa/reversa-config.json`.
   - Absent, invalid, or `allowLegacyEdits: false`: show the current state and the snippet the user must save (`{"version": 1, "allowLegacyEdits": true, "allowedPaths": [...]}`). Warn that only the actions that modify or delete a pre-existing file will block; creating a new file, and editing a file that the current run created, does not depend on the policy (with the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`). Do not stop the queue for this.
   - `allowedPaths` filled: warn that modifying or deleting a pre-existing file outside the list will block the feature.
4. **Hooks:** read `.reversa/hooks.yml` and list the `optional: false` hooks that will run on their own. The ones with an external effect (e.g. syncing with Plane, Jira, or GitHub) are shown highlighted.
5. **Open owner decisions:** ask them in interview item 6, before START. In no-interview mode, do not stop: apply the default of each one, append it to `.reversa/owner-decisions.md` as `default (not confirmed)`, and list it in the final report. A new dependency, including a test tool that adds a dependency, still needs the owner: without approval, it blocks only the actions that depend on it, with `[NEEDS CLARIFICATION]`.

In **no interview** mode, any pending pre-check item (granularity not decided with target `sync`, anchor missing) stops the run before it starts, stating what the user needs to resolve; for the granularity, show the menu and accept the reply. Do not reduce the target on your own.

In interview mode, end with:

> "[Name], queue ready: [N] features, from [first] to [last], going up to [target]. From here on I will not stop again, except out of real need. Type **START** to begin."

Write the checkpoint ("Checkpoint" section) and begin after START in interview mode, or after the pre-check succeeds in no-interview mode.

## Execution

For each item in the queue, in order:

1. **Activate the feature.** Existing feature: if it is not the active one in `.reversa/active-requirements.json`, switch following the "Swap" section of the `SKILL.md` of `reversa-resume` (the previously active one goes to `paused-features` if it is not `done`). If the folder exists but is not listed in `paused-features`, build the entry from the folder and the physical stage. New feature: move on to requirements, which creates the folder and `active-requirements.json`.
2. **Detect the physical stage** using the `reversa-forward` table.
3. **Run the phase** indicated by the `reversa-forward` routing matrix, reading its `SKILL.md`.
4. **Save the checkpoint** and go back to step 2, until the feature reaches the target chosen in the interview.
5. One-line summary of the feature and next in the queue, without asking for CONTINUE (`CONTINUAR` also works).

An existing feature never goes back to requirements: it resumes from the stage it is in.

With the optional steps turned on, run `reversa-audit` and then `reversa-quality` right after to-do, before the feature's first coding round. The `reversa-forward` matrix does not route to them, so inserting them is your job.
Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Check applicable rows and feature decisions before planning or coding and on resume.

**Reread from disk before each phase.** In a long queue the context is compacted without warning and the instructions read earlier are lost. Before each phase, reread `.reversa/forward-autonomous.json`, the owner's position, and the installed `SKILL.md` of the phase.

### Overrides by phase

| Stopping point of the normal flow | Autonomous behavior |
|---|---|
| Every skill ends with "Type CONTINUE" | The orchestrator answers: it goes straight to the next phase or feature |
| `reversa-requirements`, re-run policy (previous feature in progress) | Option 2, create in parallel: the previous one goes to `paused-features`. Never abandons a feature |
| `reversa-clarify`, questions to the user | "Do not stop" mode: skipped. "Stop" mode: runs normally |
| `reversa-plan`, clarify prompt | In no-stop mode, record only nonblocking questions outside interaction and stack as assumptions. |
| `reversa-plan`, open owner decisions | Does not ask: records the answers of `answers.owner-decisions` as `D-*` decisions, without repeating the lines already in `.reversa/owner-decisions.md`; a decision still open takes its default as `default (not confirmed)`; only a new dependency without approval becomes `[NEEDS CLARIFICATION]` and blocks only the dependent actions |
| `reversa-coding`, deletion of a pre-existing file | Does not delete. Records the file in the report for the user to decide |
| `reversa-coding`, pre-existing file outside `allowedPaths` or an action that fails | Does not modify the pre-existing file and runs the independent actions. A policy block is not a failure: the feature becomes **blocked** with the missing globs and the queue continues. An action that fails applies the failure rule from the interview |
| `reversa-sync`, actions still open | Option 2, wait: does not generate a partial addendum. The feature becomes blocked |
| `optional: false` hook ("EXECUTE and wait") | Runs the command and waits, as `hooks.yml` defines. A hook failure blocks the feature |
| `optional: true` hook | Does not run it. Lists it in the final report |

The `optional: false` hooks run even when they have an external effect because the user configured them as mandatory. That is why the pre-check shows them before START.

## Legitimate stops (closed list)

Only interrupt the run in these cases:

1. **Pending pre-check:** anchor missing or granularity not decided with target `sync` in no-interview mode, and the user has not resolved it yet.
2. **"Stop and ask" mode** for open questions: clarify pauses, because the user asked for it.
3. **Feature failure with the "stop the queue" rule**: explain the failure, what was completed, and what the user needs to fix.
4. **Unrecoverable error:** IO failure, corrupted `state.json` or `active-requirements.json`, folder without write permission.
5. **After compaction or summarization:** recover ownership, the checkpoint, the artifacts of the step, and the installed `SKILL.md` from disk. Stop only if evidence or a mandatory decision is missing; an open owner decision is not a stop: apply its default as `default (not confirmed)`.

6. **Unresolved interaction:** record `[NEEDS CLARIFICATION]` in `requirements.md` and do not run the affected action or its dependents.
   Continue only the independent work the queue allows; pause if you cannot advance without the decision.
   No phase override turns that open question into an assumption or an approval.

7. **Unresolved stack:** reuse compatible existing technology first.
   Apply an explicit scoped delegation only when it covers the required choice.
   Otherwise record `[NEEDS CLARIFICATION]` in the feature artifacts and block the action and its dependents.
   Run independent authorized actions and queue items; do not retry or mark the blocked feature done.

Record other nonblocking gaps as assumptions and continue.

## Checkpoint

File `.reversa/forward-autonomous.json`, written through the owner's `write` helper when execution begins as described above and after each phase:

```json
{
  "schema-version": 1,
  "started-at": "<ISO 8601>",
  "status": "running | paused | blocked | done",
  "answers": {
    "target": "sync | coding | to-do",
    "doubts": "file | chat",
    "optional-stages": false,
    "on-failure": "stop | skip",
    "owner-decisions": {"OD-1": "<owner answer>"}
  },
  "queue": [
    {
      "item": "<NNN-short-name or description of the new feature>",
      "feature-dir": "<path, filled when it exists>",
      "status": "pending | running | done | blocked | skipped",
      "last-stage": "<physical stage after the last phase>",
      "note": "<reason for the block or skip>"
    }
  ],
  "warnings": []
}
```

The checkpoint only records progress. The real stage of each feature still comes from the physical artifacts.

## Resumption

If `.reversa/forward-autonomous.json` exists with a `status` other than `done`:

1. Show the progress (✅ completed, 🔄 current, ⏳ pending, ⛔ blocked).
2. Redo the pre-check, because the config may have changed, and ask only the owner decisions that are open, in one block. Do not redo the rest of the interview.
3. Resume the current item from its physical stage, **without asking for CONTINUE**. A blocked item whose cause was fixed (e.g. globs added to the config) goes back to `running`.

An argument that names the same items as the running execution resumes it and asks nothing. If the user passed a different queue in the argument, ask once whether they want to discard the previous run or resume it; in no-interview mode, stop and list that choice. Discarding only rewrites the checkpoint; it never deletes a feature folder.

## Final report

When the queue finishes, write `status: done` only when every item is `done` or `skipped`; otherwise, write `status: blocked`. Then present:

1. Per feature: final stage, artifacts generated and, for the ones that went through coding, the project files touched (from `legacy-impact.md`).
2. Blocked or skipped features, with the reason and what to do to unblock them.
3. Assumptions made in place of `[NEEDS CLARIFICATION]`, pointing to the `questions.md` files the user must review.
   List delegated stack selections and their authority separately from assumptions.
4. Files that coding wanted to delete and did not, optional hooks not run, and the other accumulated warnings.
5. Next steps: review the diff, run the project tests and, when the queue went up to coding, run sync afterwards.

## Absolute rule

**Never delete, move, or overwrite pre-existing project files outside what the coding phase does under the policy of `.reversa/reversa-config.json`.** The feature folders in `<forward_folder>/` are never deleted, not even the paused or abandoned ones.
