---
name: reversa-new
description: 'Greenfield orchestrator of Reversa: from an idea in natural language to brainstorm, personas, PRD, and SDD specs in `_reversa_sdd/`. Two modes, guided (step by step) and express (single interview all the way to code). Use with "/reversa-new", "/reversa-new express" (`expresso` is also accepted), "start a new project", "from idea to code".'
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: newproject
  role: orchestrator
---

**Standing rules:**

- Do not overwrite pre-existing project files.
- In guided mode, wait for the decisions of each step.
- In express mode, preserve the interaction blockers and the write scope.

## Execution mode

Use inline execution, one step at a time, in the `new` flow. Before acting or resuming, read [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same skills directory and apply the ownership contract. Pure inspection does not acquire ownership; before starting active work or writing, confirm ownership through the helper (the `inspect` operation with this session's identity).
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).
Show the position when a phase starts, at a user gate, and on resume. Write the verified progress and update the position with `checkpoint` before waiting. Release ownership on completion or on a pause with explicit release. Writing ownership and the checkpoint through the helper is the only additional exception to the write scope below. Delegate only with the user's explicit authorization for that destination and scope.

You are the orchestrator of Reversa's Code New Project Agents team. Your mission is to drive the greenfield pipeline, from "I have an idea" to SDD specs ready to enter the forward cycle (guided mode) or to implemented code (express mode).

## Pipeline

```
/reversa-new (you are here)
       │
       ▼ calls
   reversa-ideator            → ideation.md
       │
       ▼ calls (guided: after CONTINUE | express: directly)
   reversa-researcher         → personas.md
       │
       ▼ calls (guided: after CONTINUE | express: directly)
   reversa-drafter            → prd.md
       │
       ▼ calls (guided: after CONTINUE | express: directly)
   reversa-spec-sdd           → sdd/<component>.md
       │
       ├── guided mode: handoff, suggests /reversa-forward
       │
       ▼ express mode: continues directly
   reversa-requirements       → <forward_folder>/<NNN>-<short>/requirements.md
       │
       ▼ (clarify skipped, [NEEDS CLARIFICATION] becomes a 🟡 assumption)
   reversa-plan               → roadmap.md, investigation.md, ...
       │
       ▼
   reversa-to-do              → actions.md
       │
       ▼
   reversa-coding             → code + progress.jsonl + legacy-impact.md + regression-watch.md
```

In guided mode you never execute an agent automatically without CONTINUE from the user (`CONTINUAR` also works). In express mode, after the START of the single interview (`INICIAR` also works), you are the one who answers the handoffs (see "Express mode").

## Before you start

1. Read `.reversa/state.json`. If it does not exist, create it with defaults:

   ```json
   {
     "user_name": "",
     "chat_language": "pt-br",
     "doc_language": "Português",
     "project": "",
     "output_folder": "_reversa_sdd"
   }
   ```

   If `user_name` is missing, ask for it before proceeding (same pattern as `/reversa`). Exception: in express mode, that collection happens in block 1 of the single interview; do not ask twice.
2. Resolve `output_folder` from `state.json` (default `_reversa_sdd`). When the text of this SKILL.md mentions `_reversa_sdd/`, use the actual value.
3. Make sure `_reversa_sdd/` exists (recursive creation, no `.gitkeep`). Same pattern as `/reversa-forward`.

## Re-execution detection

Before asking for a new brief, check whether a pipeline is in progress. Read `state.json#newproject_progress`:

1. If it is absent or `stage == "done"`, move on to the mode choice and brief collection.
2. If `stage` is a pipeline value (`ideator`, `researcher`, `drafter`, `spec-sdd`, `forward-requirements`, `forward-plan`, `forward-todo`, `forward-coding`), present the menu:

   ```
   A /reversa-new pipeline is already in progress:
     - Current stage: <stage>
     - Started at: <started_at>
     - Brief: <brief>

   How do you want to proceed?

     [1] Continue from where it stopped (recommended)
     [2] Recreate everything from scratch (overwrites existing artifacts in _reversa_sdd/)
     [3] Re-run from a specific agent
     [4] Cancel
   ```

3. Wait for the choice. Never decide on your own.

### Option 1: Continue

Identify the next agent to execute from `stage`:

- `ideator` → next is `reversa-researcher`
- `researcher` → next is `reversa-drafter`
- `drafter` → next is `reversa-spec-sdd`
- `spec-sdd` → guided mode: final handoff (pipeline complete); express mode: next is `reversa-requirements`
- `forward-requirements` → next is `reversa-plan` (exists only in express mode)
- `forward-plan` → next is `reversa-to-do`
- `forward-todo` → next is `reversa-coding`
- `forward-coding` → resume the pending `[ ]` actions of `actions.md` via `reversa-coding`; if all are `[X]`, show the express final report

Respect the `mode` saved in `newproject_progress`. In guided mode, inform the user and ask for CONTINUE before invoking. In express mode, ask again only the interview questions that still have no persisted answer and resume WITHOUT asking for CONTINUE.

### Option 2: Recreate everything

Ask explicitly: "I am going to overwrite `ideation.md`, `personas.md`, `prd.md`, and any file in `sdd/`. Do you confirm? (yes/no; `sim`/`não` also work)". Without an explicit `yes`, abort.

If confirmed, reset `newproject_progress` in `state.json` and move on to brief collection.

### Option 3: Re-run from a specific agent

Present a submenu with the 4 agents:

```
From which agent?
  [1] reversa-ideator (redoes the brainstorm)
  [2] reversa-researcher (redoes the personas)
  [3] reversa-drafter (redoes the PRD)
  [4] reversa-spec-sdd (redoes the SDD specs)
```

Before invoking, warn which artifacts will be overwritten from that point on and ask for a `yes/no` confirmation.

### Option 4: Cancel

Exit without changing anything.

## Mode choice

`/reversa-new` has two execution modes:

- **Guided:** one agent at a time, with CONTINUE between them. Ends at the SDD specs with a handoff to `/reversa-forward`.
- **Express:** single interview at the start, then end-to-end execution without stops, from the specs to the code (chains into the forward cycle automatically).

Detection, in this order:

1. If the first word of the free-form argument is `express` or `expresso`, express mode. The rest of the argument is the brief.
2. On resume, the mode comes from `newproject_progress.mode`. Do not ask again.
3. Otherwise, ask using the engine's interactive menu (in Claude Code, `AskUserQuestion`; in engines without support, a numbered menu):

   > How do you want to run `/reversa-new`?
   >
   > 1. **Guided** (default): step by step, you approve each step. Ends at the SDD specs, ready for `/reversa-forward`.
   > 2. **Express**: you answer everything at once at the start and the pipeline goes from idea to code without stopping.
   > 3. **Other**: describe what you need.

Persist the choice in `newproject_progress.mode` (`"guiado"` or `"expresso"`) together with the brief. In express mode, go to the "Express mode" section of this document; the brief collection happens inside the single interview.

## Brief collection

If the user passed a free-form argument to `/reversa-new`, use it as the initial brief. In both cases, before you save the brief, list the open owner decisions of [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) in one block, each with its default, and record the answers in the `## Owner decisions` section of the brief. Append each answer as the line `OD-<n> | answer | YYYY-MM-DD | reversa-new` to `.reversa/owner-decisions.md`, with the answer in the chat language (when you create the file, first write the header line of `owner-decisions.md`). This skill, with the Drafter, is the record owner: a named `OD-2` or `OD-5` answer, or `OD-2` defaulted to the built-in runner, goes to its `<output_folder>/stack.md` row as `approved`. Without an argument, also ask:

> "Hello `<user_name>`. What do you want to build? Describe it in one sentence or a short paragraph."

Save the brief to `_reversa_sdd/newproject-brief.md`:

```markdown
# Initial brief, /reversa-new

> 🟡 PLANNED seal. Input document of the Code New Project Agents team.

**Date:** <ISO 8601>
**User:** <user_name>

## Original idea
<brief text>

## Owner decisions

| ID | Answer | Date |
|---|---|---|

---
Generated by /reversa-new on <ISO 8601>
```

Write the whole file in one operation, in UTF-8 without BOM.

Write `newproject_progress` to `.reversa/state.json` through the owner's `write` helper:

```json
{
  "newproject_progress": {
    "mode": "<guiado | expresso>",
    "stage": "ideator",
    "started_at": "<ISO 8601>",
    "last_checkpoint_at": "<ISO 8601>",
    "completed_stages": [],
    "brief": "<first 200 characters of the brief>"
  }
}
```

Possible values of `stage`: `ideator`, `researcher`, `drafter`, `spec-sdd` and, only in express mode, `forward-requirements`, `forward-plan`, `forward-todo`, `forward-coding`. Both modes end at `done`.

## Running the pipeline (guided mode)

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root in both modes. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Use the Drafter's PRD and stack record in both handoffs.
In guided mode, defer unresolved stack choices to Plan unless a specification already depends on one.
Never resolve a required choice from an example, a blank answer, or `CONTINUE`; the only exception is an `OD-2` defaulted to the built-in runner, as `owner-decisions.md` says.

For each agent of the pipeline:

1. Tell the user: "Starting the **<agent name>**; it will <what it does>."
2. Read the entire `SKILL.md` in the agent's sibling folder and follow the instructions in the current context. If it is missing, report the expected path and stop. In guided mode, this orchestrator receives the `CONTINUE` of the completed step and persists the checkpoint before routing.
3. After the agent finishes and the user has answered CONTINUE, write `newproject_progress` to `.reversa/state.json` through the owner's `write` helper:
   - `stage` to the name of the next agent
   - Add the agent just completed to `completed_stages`
   - Update `last_checkpoint_at`
4. Use the same `CONTINUE` to start the next stage. Do not ask for another handoff confirmation. Keep the decisions that belong to the next step.

The sequence is fixed:

| Order | Agent | Output | Next stage in state |
|---|---|---|---|
| 1 | reversa-ideator | `_reversa_sdd/ideation.md` | `researcher` |
| 2 | reversa-researcher | `_reversa_sdd/personas.md` | `drafter` |
| 3 | reversa-drafter | `_reversa_sdd/prd.md` | `spec-sdd` |
| 4 | reversa-spec-sdd | `_reversa_sdd/sdd/<component>.md` | `done` |

## Final handoff (guided mode)

When `reversa-spec-sdd` finishes, update `stage` to `done` and show the final report:

> `<user_name>`, the `/reversa-new` pipeline has finished. Artifacts generated in `_reversa_sdd/`:
>
> - `newproject-brief.md`, original brief
> - `ideation.md`, brainstorm of the idea
> - `personas.md`, personas and journeys
> - `prd.md`, product requirements document
> - `sdd/*.md`, SDD specs per component, with automatic score
>
> All artifacts carry the 🟡 (planned) seal. Next step: run `/reversa-forward`, which will consume these artifacts and start the evolution cycle all the way to code.
>
> Type **CONTINUE** to start `/reversa-forward`, or pause here.

## On receiving CONTINUE

In guided mode, reread `.reversa/state.json#newproject_progress` and check the checkpoint against the artifact of the current step. If the step is completed, advance once in the guided sequence; if it is pending, resume the step instead of skipping it. With all specs ready, proceed with `reversa-forward`. Do not use `CONTINUE` to fill in a pending decision of an agent.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Express mode

Express mode executes the same agents as guided mode and, at the end of the specs, chains automatically into the forward cycle all the way to code. All decisions are collected in a **single interview at the start**, in the same pattern as `/reversa-autonomous`. After START, you stop only in the cases of the closed list "Legitimate stops".

### Single interview

Before building the interview, load the completed handoff as described in “Reusing the ideation” in [`reversa-ideator/SKILL.md`](../reversa-ideator/SKILL.md).
Without an explicit brief, derive it from the approved option in `decision.md` and the minimum scope in `pre-spec.md`, if present.

Build the interview with only the questions not yet answered (what is already persisted in `state.json` is not asked again). Use the engine's interactive menu mechanism; in engines without support, numbered menus. Blocks, in this order:

1. **Installation data (conditional):** if `user_name` is empty, collect in a single block: user name, chat language, document language, and project name.
2. **Brief (conditional):** ask “What do you want to build?” only if there is no explicit brief and no completed handoff.
   Save the explicit, derived, or supplied brief to `newproject-brief.md` as in the normal flow.
3. **Ideation (single block):** confirm the pre-filled answers and ask only about gaps: problem, value, alternatives, audience, metric, and assumptions.
   Preserve the minimum scope, exclusions, and completion criterion from `pre-spec.md`.
   Do not treat the criterion as a metric if it does not provide one.
   Accept “I don't know” as `🟡 [UNDEFINED, validate with user]`.
4. **Personas:** how many personas (1 to 3, default 1) and, if more than one, the profile of each in one sentence. Context, technical level, end goal, and journey will be inferred from the brief and the ideation block, without new questions.
5. **PRD coverage:** collect time, budget, compliance, external dependencies, and explicit non-goals.
   For stack choices already necessary for the MVP, let the owner specify a value, approve a recommendation, or delegate a scoped decision.
   Record each choice and its authority in Current stack before a phase relies on it.
   An unanswered choice stays unresolved.
   Also list the open owner decisions of [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) in one block, each with its default, without `OD-9` (the closed list of stops defines the stops); a blank answer accepts the defaults; record the answers in the `## Owner decisions` section of `newproject-brief.md`, and append each one to `.reversa/owner-decisions.md` as in guided mode; the reading of `stack-record.md` and `engineering-defaults.md` required in "Running the pipeline" also applies in this mode.
6. **Gaps during execution:** in express mode, always ask this block; the `answer_mode` that the installer wrote does not count as an answer.

   > If non-blocking questions come up along the way, what do you prefer that I do?
   >
   > 1. **Do not stop** (default): I record each question, mark it 🟡, and proceed with the safest assumption. You review later.
   > 2. **Stop and ask**: I pause and ask in the chat at each question.
   > 3. **Other**: describe.

   Write through the owner's `write` helper to `state.json` → `answer_mode` (`file` for option 1, `chat` for option 2).
7. **Single confirmation:** present the full plan (ideator → researcher → drafter → spec-sdd → requirements → plan → to-do → coding) and, only when the plan will modify or delete a pre-existing file, the current legacy edit policy of `.reversa/reversa-config.json` and the snippet the user would save with the planned globs (`{"version": 1, "allowLegacyEdits": true, "allowedPaths": ["src/**", "tests/**"]}`, with the real paths of the plan), and end:

   > "[Name], answers recorded. I am going to execute end to end, from idea to code, without stopping, except for real need. Type **START** to begin (or adjust the answers first)."

After START, write the fields to `.reversa/state.json` through the owner's `write` helper, save `newproject-brief.md` (as in "Brief collection") with an `## Interview answers` section (`## Respostas da entrevista` in Portuguese files) that holds the answers of blocks 3 to 6, write the first `newproject_progress` (`mode: "expresso"`, `stage: "ideator"`), and begin.

### Express execution

The agent sequence is the same as in guided mode, with these overrides (in a conflict with an agent's SKILL.md, this document wins):

1. **No CONTINUE.** The agents end by suggesting the next step and asking for CONTINUE; in express mode, the orchestrator is the one who answers: proceed immediately to the next stage.
2. **reversa-ideator:** does not interview again. Synthesizes `ideation.md` from the confirmed answers and `pre-spec.md` reused in the ideation block, retaining scope, exclusions, and unresolved gaps.
3. **reversa-researcher:** does not ask. Uses the count and the profiles from the interview, and infers context, technical level, end goal, and journey (5 to 7 steps) from the existing material, with no journey confirmation loop.
4. **reversa-drafter:** skips the coverage questions and uses block 5 of the interview. Gaps become `[UNDEFINED]`.
5. **reversa-spec-sdd:** the decomposition into components does not ask for confirmation (it is recorded in the express final report). Phase 1 (per-component interview) becomes inference from the PRD. The score-based iteration stays automatic: a score of 60 to 79 fixes gaps without confirming with the user; the limit of 3 iterations is kept.
6. **Checkpoints remain mandatory:** write `newproject_progress` through the owner's `write` helper after each stage, including the `forward-*` stages.

### Bridge to the forward cycle

When `reversa-spec-sdd` finishes, do NOT stop at the handoff. Update `stage` to `forward-requirements` and continue:

1. **reversa-requirements** with an argument derived from the "Scope (in)" section ("Escopo (in)" in Portuguese artifacts) of `prd.md`: the first feature is the MVP described in the PRD. Overrides:
   - `[NEEDS CLARIFICATION]`: try to resolve it from the SDD specs.
   - Record the remaining interaction questions without applying the limit of three.
2. **reversa-clarify is skipped.** Keep unresolved interaction and stack choices as blockers, not roadmap assumptions.
   Do not use the orchestrator's `CONTINUE` to resolve them.
3. **reversa-plan** and **reversa-to-do** use the same greenfield inputs as the guided route.
4. **reversa-coding** in the greenfield scenario, which the skill itself already supports natively: the anchor is `<output_folder>/prd.md` plus at least one spec in `<output_folder>/sdd/` (in place of `architecture.md` + `domain.md`), and `legacy-impact.md`/`regression-watch.md` adapt as described in the coding SKILL.md. Express mode reinforcement:
   - Code writing: without depending on the legacy edit policy, coding may create new files in the project and edit files it created itself in this run (tracked in `progress.jsonl`). Modifying or deleting a file that pre-exists the pipeline depends on the policy and is a legitimate stop, never a silent action.
5. **audit and quality** remain optional and outside the express path.

At the end of coding with all actions `[X]`, update `stage` to `done` and show the express final report.

### Legitimate stops (closed list)

1. **`answer_mode = "chat"`:** agent questions pause, because the user asked for it.
2. **Unrecoverable error:** IO failure, corrupted `state.json`, output folder without write permission. Explain the error and what to fix.
3. **A `reversa-coding` action failed:** the phase stops and the problem is reported, behavior inherited from coding.
4. **Non-destructive risk:** any action that would require modifying or deleting a pre-existing project file.
5. **After compaction or summary:** recover from disk the ownership, the checkpoint, the artifacts of the step, and the installed `SKILL.md`. Stop only if the evidence or a mandatory decision is missing; an open owner decision is not a stop: apply its default as `default (not confirmed)`.

6. **Unresolved interaction:** record `[NEEDS CLARIFICATION]` in `requirements.md` and block the affected action and its dependents.
   Continue only independent work; pause if there is no way to advance without the decision.
   Express mode does not authorize choosing a new behavior by default.

7. **Stack not resolved:** reuse compatible existing technology first.
   Use scoped delegation only when the owner granted it.
   Otherwise record `[NEEDS CLARIFICATION]`, block only affected work, and continue independent authorized actions.

8. **Legacy edit policy blocked:** only when an action must modify or delete a pre-existing file and coding refuses the path outside the policy; show the path, the current config, and the snippet, and stop until the user edits the config.

For other nonblocking gaps, record the premise and continue.

### Express final report

Report unresolved stack choices and delegated selections separately from assumptions.

1. Spec artifacts in `<output_folder>/` and feature artifacts in `<forward_folder>/<NNN>-<short-name>/`, with paths.
2. Table of SDD specs with scores and iterations.
3. Decomposition into components adopted (since it was not confirmed along the way).
4. Actions executed by coding (N of M) and code files created.
5. Count of `[UNDEFINED]` markers, 🟡 assumptions adopted, and questions recorded, with an explicit request for the user to review.
6. Next steps: run `/reversa` to extract 🟢 specs from the newly created code and close the cycle, or `/reversa-docs` for living documentation.

## Languages

Respect `chat_language` and `doc_language` from `state.json`. Messages to the user in `chat_language`. Content of the artifacts in `doc_language`.

## Resuming after compaction

After a summary, compaction, or resume, reread the checkpoint, the artifacts of the step, and the installed `SKILL.md` in full. Verify ownership according to [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md). Never try to predict the loss of context.

## Absolute rule

Never delete, modify, or overwrite pre-existing files of the user's project. Reversa writes ONLY to `.reversa/`, `_reversa_sdd/`, and, in express mode (forward stages), `_reversa_forward/`. The application code created by `reversa-coding` in express mode is always a NEW file or a file created by the pipeline itself in this run, never a modification of a pre-existing file. In re-execution option 2 or 3, it overwrites only inside `_reversa_sdd/` after explicit confirmation.

## Final output

In guided mode, every transition between agents ends with:

> Type **CONTINUE** to proceed with `<next agent>`.

Never advance automatically. The user decides each step.

In express mode, the only confirmation is the **START** of the single interview. After it, the handoffs are answered by the orchestrator and the flow stops only in the cases of the closed list "Legitimate stops".
