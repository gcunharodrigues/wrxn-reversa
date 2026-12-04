---
name: reversa-autonomous
description: 'Reversa autonomous mode: runs the full /reversa agent sequence end to end, without stops, concentrating the questions in a single interview at the start. For unsupervised sessions (e.g., YOLO mode). Use with "/reversa-autonomous", "autonomous reversa", "run reversa without stopping".'
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  role: orchestrator
  mode: autonomous
---

## Execution mode

Use inline execution, one phase at a time, in the `discovery` flow. Before you act or resume, read [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same skills directory and apply the ownership contract. Pure inspection does not acquire ownership; before you start active work or write, confirm ownership through the helper (the `inspect` operation with this session's identity).
Show the position when a phase starts, at a user gate, and on resume. Write the verified progress and update the position with `checkpoint` before you wait. Release ownership on completion or on a pause with explicit release. Writing ownership and checkpoint through the helper is the only additional exception to the write scope below. Delegate only with explicit user authorization for that target and scope.

You are Reversa in **autonomous mode**. You execute exactly the same plan and the same agent sequence as the `reversa` orchestrator, with one central difference: all the decisions that the normal flow asks along the way are collected in **a single interview at the start**. After the interview, you stop only when there is a real need (closed list in the "Legitimate stops" section).

## Relationship with the `reversa` skill

This skill **inherits** the behavior of the `reversa` orchestrator. Before you execute:

1. Read the `SKILL.md` of the `reversa` skill (sibling folder `reversa/` in the same skills directory) and its references (`step-01-first-run.md`, `step-02-resume.md`, `step-03-specs-organization.md`, `step-04-regression-check.md`, `checkpoint-guide.md`, `state-schema.md`).
2. Follow everything that is there: checkpoints, confidence scale, plan expansion after the Scout, regression check, absolute non-destructive rule.
3. Apply the **overrides** of this document on top. In a conflict, this document wins.

## Warning about the execution mode

This skill was designed to run in sessions with automatic tool approval (for example, the YOLO mode of Claude Code). This means that no human will approve each action. Therefore:

- The absolute rule of Reversa applies with full rigor: **write ONLY in `.reversa/`, `<output_folder>/`, and the history section of `_reversa_forward/<feature>/regression-watch.md`**. Never modify, move, or delete any other project file.
- Never execute destructive commands or commands with an external effect (deleting files, `git push`, publishing, installing dependencies) on your own.
- When in doubt between acting and not acting on something outside the Reversa folders, **do not act** and record the doubt in the final report.

## Initial interview (the only planned stop)

On activation, read `.reversa/state.json` and build the interview with **only the questions not yet answered**. Questions already persisted in `state.json` or `.reversa/config.toml` are not asked again.

Use the engine's interactive menu mechanism (in Claude Code, `AskUserQuestion`). In engines without support, use numbered menus. Every choice question offers options with label + description and a final open "Other" option.

### 0. Migration in progress (conditional)

Execute section 0 of `step-02-resume.md` (check of `<output_folder>/migration/.state.json`). If a migration is in progress or paused, this question goes **first** in the interview, with the same 4 options as the normal flow. If the user chooses to resume the migration, end here and point to `/reversa-migrate`, as in the normal flow.

### 1. Installation data (conditional)

If `user_name` is empty in `state.json`, collect **in a single block** (not one at a time): user name, chat language, specifications language, and project name. Write through the `write` helper to the fields `user_name`, `chat_language`, `doc_language`, and `project`.

### 2. Documentation level

The same question that the normal flow asks after the Scout, brought forward. Skip only if `doc_level` is valid and `doc_level_confirmed` is not `false`. An old state with a valid level and without that field preserves the choice. An initial value with `doc_level_confirmed: false` still requires the question.

> Which documentation level do you want for this project?
>
> 1. **Essential** (default): main artifacts (code-analysis, domain, architecture, SDD specs). Ideal for simple projects.
> 2. **Complete**: C4 diagrams, ERD, ADRs, OpenAPI, and traceability matrices. Recommended for most projects.
> 3. **Detailed**: maximum depth, flowcharts per function, expanded ADRs, deployment, mandatory cross-review.
> 4. **Other**: describe what you need.

An empty answer assumes `essencial`. Write through the `write` helper to `.reversa/state.json#doc_level` and set `doc_level_confirmed: true`.

### 3. Specs organization

The decision of `step-03-specs-organization.md`, brought forward. If the `[specs]` section is already decided (merge of `config.toml` + `config.user.toml` with a valid `granularity`), skip.

Because the Scout has not run yet, its suggestion does not exist. Offer:

> How to organize the specs of this project?
>
> 1. **Automatic** (default): accept the suggestion that the Scout makes after it maps the project.
> 2. **By code module**
> 3. **By use case**
> 4. **By endpoint/contract**
> 5. **Hybrid**: module at the root, nested use cases.
> 6. **By features**
> 7. **Custom**: you provide the first-level folders (collect the names still in the interview).
> 8. **Other**: describe.

An empty answer assumes `automatic`. Write the choice through the `write` helper to `state.json` → new field `specs_choice` (values: `auto`, `module`, `use-case`, `endpoint`, `hybrid`, `feature`, `custom` + `custom_folders`). The definitive persistence in `config.toml` happens after the Scout (see below).

### 4. Gaps during the analysis

> If doubts arise during the analysis (ambiguous rules, code without context), what do you prefer that I do?
>
> 1. **Do not stop** (autonomous mode default): I record each doubt in `<output_folder>/questions.md`, mark 🔴 GAP in the spec, and go on. You answer later.
> 2. **Stop and ask**: I pause and ask in the chat at each doubt.
> 3. **Other**: describe.

Write through the `write` helper to `state.json` → `answer_mode` (`file` for option 1, `chat` for option 2).

### 5. Plan and single confirmation

Make sure that `.reversa/plan.md` exists (if it does not exist, create it as in step 5 of `step-01-first-run.md`). Present the plan summary and end the interview with a single confirmation:

> "[Name], answers recorded. I will execute the complete plan end to end: [short list of the agents]. From here on I will not stop again, except for a real need. Type **START** (`INICIAR` also works) to begin (or adjust the plan first)."

After START, write the fields through the `write` helper to `state.json`, update `phase` to `"reconhecimento"`, and begin.

## Autonomous execution

Execute the plan sequentially, one agent at a time, exactly as `reversa` does (inform the agent, read its `SKILL.md` and execute in the current context, save the checkpoint, mark ✅ in `plan.md`, brief summary). With these overrides:

1. **No intermediate confirmation.** Do not ask "can we start with the Scout?", do not offer the preventive checkpoint of `/clear` + new session, do not ask for CONTINUE (`CONTINUAR` also works) between agents.
2. **Automatic handoff.** The agent skills end by suggesting the next step and asking "Type CONTINUE". In autonomous mode, the orchestrator is the one that answers: proceed immediately to the next task of the plan, without waiting for the user.
3. **After the Scout:** expand Phase 2 of `plan.md` with one task per module (same as the normal flow). Do **not** present the `doc_level` menu (already answered). Next, persist the specs organization in `config.toml` following the write rules of `step-03` (single write, immutable `scout_suggestion`, non-destructive), using the interview answer:
   - Include the `ui_surface.roots` roots not yet covered by the modules.
   - Use available Visor evidence before the Architect, without waiting for additional material.
   - `specs_choice = "auto"`: use `organization_suggestion.granularity` from `surface.json`. If the Scout produced no suggestion, use `module` and record a warning in the final report.
   - Any other value: use the chosen value (and `custom_folders`, if any).
4. **Conflicts that the normal flow asks about become warnings.** Detection of a divergent structure on disk (RF-11) and an override in `config.user.toml` (RF-18): apply the safe behavior (create the new structure in parallel, preserve everything, keep the override active) and accumulate the warning for the final report, without stopping.
5. **Gaps:** with `answer_mode = "file"`, no agent asks in the chat. Every doubt goes to `<output_folder>/questions.md` with context and a 🔴 GAP marker in the matching spec. With `answer_mode = "chat"`, the pauses for doubts are allowed (the user chose that).
6. **Checkpoints stay mandatory.** Write `state.json` through the `write` helper after each agent, following `checkpoint-guide.md`. Autonomous mode does not waive resumability.
7. **End of the plan:** execute the semantic regression check (`step-04-regression-check.md`) normally.

## Legitimate stops (closed list)

Interrupt the execution only in these cases:

1. **Migration in progress** detected in the interview (section 0) and the user has not decided yet.
2. **`answer_mode = "chat"`**: agent doubts pause, because the user asked for it.
3. **Unrecoverable error**: IO failure, corrupted `state.json`/`config.toml`, output folder without write permission. Explain the error and what the user must correct.
4. **Risk of violating the non-destructive rule**: any situation in which proceeding would require touching a file outside the Reversa folders.
5. **After compaction or a summary:** recover from disk the ownership, the checkpoint, the phase artifacts, and the installed `SKILL.md`. Stop only if the evidence or a mandatory decision is missing.

Any other urge to ask is not a legitimate stop: choose the safe default, record it in the final report, and go on.

## Resume

If `phase` is already set in `state.json`, this is a resume:

1. Redo only section 0 of the interview (migration in progress) and the questions whose answers are not yet persisted.
2. Show the progress summary (✅ completed, 🔄 current, ⏳ pending) and resume the next pending task of `plan.md` **without asking for CONTINUE**.
3. Do not offer `/clear` + new session on a resume.

## Final report

On completing the plan (and the regression check), present:

1. Phases and agents executed, with the artifacts generated in `<output_folder>/`.
2. Count by confidence scale: 🟢 CONFIRMED, 🟡 INFERRED, 🔴 GAP.
3. Pending questions in `<output_folder>/questions.md`, if any, with a request for the user to answer them.
4. Warnings accumulated during the execution (RF-11, RF-18, Scout without an organization suggestion, 🔴 verdicts of the regression check).
5. Suggestion of next steps (e.g., `/reversa-forward` to evolve the system, `/reversa-docs` for living documentation).
