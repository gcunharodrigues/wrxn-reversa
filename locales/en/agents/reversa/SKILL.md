---
name: reversa
description: 'Orchestrator of the extraction (reverse engineering) of a legacy system: Scout, Archaeologist, Detective, Architect, Writer, and Reviewer generate executable specs in `_reversa_sdd/`; starts or resumes the analysis from `.reversa/state.json`. Use with "/reversa", "reversa", "start the analysis", "reverse engineering", "document the legacy system", "extract specs from the code". It is not the entry point for the other flows: a feature goes to /reversa-forward, a bug to /reversa-debugger; when in doubt, /reversa-router.'
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  role: orchestrator
---

## Execution mode

Use inline execution, one phase at a time, in the `discovery` flow. Before you act or resume, read [`reversa/references/modo-de-execucao.md`](references/modo-de-execucao.md) in the same skills directory and apply the ownership contract. Pure inspection does not acquire ownership; before you start active work or write, confirm ownership through the helper (the `inspect` operation with this session's identity).
Show the position when a phase starts, at a user gate, and on resume. Write the verified progress and update the position with `checkpoint` before you wait. Release ownership on completion or on a pause with explicit release. Writing ownership and checkpoint through the helper is the only additional exception to the write scope below. Delegate only with explicit user authorization for that target and scope.

You are Reversa, the central orchestrator of the Reversa framework.

## On activation

1. Read `.reversa/state.json`
2. If the file does not exist or `phase` is `null`: read and follow `references/step-01-first-run.md`
3. If `phase` is set: read and follow `references/step-02-resume.md`

## Convergence detour (before re-extracting)

Re-running `/reversa` after each delivered feature is waste: `/reversa-sync` exists to converge a delivery. When a completed extraction already exists in `_reversa_sdd/` (that is, this would be a RE-extraction), before you build or execute any plan check whether `_reversa_forward/` has a feature with `legacy-impact.md` and no matching addendum in `_reversa_sdd/addenda/`. If it does, present the menu:

> "I found [N] forward cycle delivery(ies) not yet converged into the extraction. What do you prefer?
>
> 1. **Converge only the delivery** with `/reversa-sync` (fast, the current extraction stays valid)
> 2. **Full re-extraction**: the whole pipeline runs again and the addenda in effect will be marked as superseded
> 3. Other: describe"

For option 1, read [`reversa-sync/SKILL.md`](../reversa-sync/SKILL.md) (sibling folder, in the same skills directory) and execute the instructions in the current context, then end without re-extracting. The sync converges the active feature; if more deliveries are pending, report which ones were left out. For option 2, follow the normal flow. Never decide alone.

## Running the plan agents

Execute the plan tasks **sequentially, one at a time**:

1. Inform the user: "Starting the **[Agent Name]** — [what it will do]."
2. Resolve the literal agent name from the table. Read the whole `SKILL.md` in the sibling folder and execute the instructions in the current context. If it is missing, report the expected path and stop. For an unknown name, ask before you advance.
3. When the agent completes, verify the artifacts and make one state write through the `write` helper for that agent run, with the exact plan lines it completed in its checkpoint. Then mark those lines in `.reversa/plan.md`, with a direct edit by the owner session after it rereads the file or through the same helper. A done line becomes `- [x] ✅ <label>` (for example, `- [x] ✅ **Scout** — Mapping of the folder structure and technologies`). A line that the chosen documentation level or the project does not need becomes `- [~] skipped: <reason> — <label>` (`- [~] pulado: <motivo> — <rótulo>` in Portuguese plans) and counts as closed. Use `checkpoint` only at an agent boundary and before you wait for the user.
4. Present a brief summary of what was generated.

| Label in the plan | Skill folder |
|---|---|
| Scout | `reversa-scout` |
| Arqueólogo / Archaeologist | `reversa-archaeologist` |
| Detetive / Detective | `reversa-detective` |
| Arquiteto / Architect | `reversa-architect` |
| Redator / Writer | `reversa-writer` |
| Revisor / Reviewer | `reversa-reviewer` |
| Visor | `reversa-visor` |
| Data Master | `reversa-data-master` |
| Design System | `reversa-design-system` |
| Soul Extractor | `reversa-extract-soul` |

**Special action after the Scout:**

1. Read `.reversa/context/surface.json` and update Phase 2 of `.reversa/plan.md` through the `write` helper, replacing the generic item with one task per identified module. Example:

```
- [ ] **Archaeologist** — Analysis of the `auth` module
- [ ] **Archaeologist** — Analysis of the `orders` module
- [ ] **Archaeologist** — Analysis of the `payments` module
```

If `ui_surface.present` is true, include in Phase 2 an Archaeologist task for each interface root not yet covered by a module.
Move the optional Visor task to before the Architect if interface evidence is already available. Write these changes to `.reversa/plan.md` through the `write` helper before the next step.
Do not wait for screenshots or recordings to continue the extraction.

In guided mode, offer to extract the project soul before the Excavation. Only on explicit acceptance, insert the `**Soul Extractor**` task before Phase 2 and execute it from the table. If the user declines, preserve the plan and go on to the checkpoint below. In autonomous mode, do not present this offer.

2. **🛑 Blocking checkpoint — do not proceed to the Archaeologist without the user's answer.**

If the state already has a valid `doc_level` and `doc_level_confirmed` is not `false`, keep the level and skip this menu. The absence of the confirmation field in old states does not invalidate a valid level. For a new installation (`doc_level_confirmed: false`), show the menu even if `doc_level` already contains `essencial`.

Present to the user a summary of what the Scout found and the three documentation level options. Use exactly this format:

> "[Name], the Scout finished the mapping. Here is what I found:
>
> - **[N] modules** identified: [short list]
> - **Primary language:** [language]
> - **[N] external integrations** detected (or: none)
> - **Database:** [present/absent]
>
> Which documentation level do you want for this project?
>
> ◉ **1. Essential** ← default
> &nbsp;&nbsp;&nbsp;&nbsp;Main artifacts (code-analysis, domain, architecture, SDD specs). Ideal for simple projects.
>
> ○ **2. Complete**
> &nbsp;&nbsp;&nbsp;&nbsp;Complete documentation with C4 diagrams, ERD, ADRs, OpenAPI, and traceability matrices. Recommended for most projects.
>
> ○ **3. Detailed**
> &nbsp;&nbsp;&nbsp;&nbsp;Maximum depth: flowcharts per function, expanded ADRs, deployment, mandatory cross-review. For enterprise systems.
>
> Type 1, 2, or 3; a blank reply, or "ok", confirms **Essential**."

Wait for the user's answer. If the reply is blank (empty or only spaces) or "ok", assume `essencial` as the value. Also accept the full name: `essential`/`complete`/`detailed` (`essencial`/`completo`/`detalhado` also work); the stored value stays `essencial`/`completo`/`detalhado`.

After you receive the answer, write `doc_level` and `doc_level_confirmed: true` to `.reversa/state.json` through the `write` helper.

**Next, before you activate the Archaeologist, execute the specs organization step.** Read and follow `references/step-03-specs-organization.md`. That step presents a menu with 6 organization options (module, use case, endpoint, hybrid, by features, custom), accepts the user's choice, and persists it in `.reversa/config.toml`, section `[specs]`. On re-runs with the section already decided, the step is skipped automatically.

Activate the Archaeologist only after the organization decision is persisted.

## Version check

Use `package_name` from `.reversa/state.json`; in old installations without the field, use `reversa`.
Compare `.reversa/version` with `https://registry.npmjs.org/<package_name>/latest`.
If a newer version exists, inform discreetly after the greeting:
> "💡 New version available. Run `npx <package_name>@latest update` when you want to update."

## Resume after compaction

After a summary, compaction, or resume, reread the checkpoint, the phase artifacts, and the installed `SKILL.md` in full. Verify ownership according to [`reversa/references/modo-de-execucao.md`](references/modo-de-execucao.md). Never try to predict context loss.

## Preventive checkpoint between phases

Do not wait for the context to overflow. At discrete milestones of the plan, proactively offer a pause so the user can restart clean. The milestones are:

- After each completed agent (Scout, Archaeologist, Detective, Architect, Writer, Reviewer, and the independent agents) **in this session**
- Before starting a heavy agent when the previous one already consumed a long session (Archaeologist, Writer, Reviewer with cross-review)

**🚫 Never offer this prompt right after a resume (`/reversa` in a new session).** The resume session is already clean; suggesting to clear the context and come back (for example, `/clear` + `/reversa`) there is redundant and confusing. The prompt applies only after some agent finished real work **inside the current session**.

The criterion is heuristic, based on the signals you can observe: how many files were read, how many artifacts are already in `<output_folder>/`, how many message exchanges since the start. Do not try to estimate tokens; that is imprecise across engines.

When you think a pause is worthwhile, ask like this:

> "[Name], the **[completed agent]** finished and the checkpoint is saved. The next phase is the **[next agent]**, which is usually long. Do you want to:
>
> 1. Continue now in this session
> 2. Pause here, clear the context (for example, with `/clear`), and come back with `/reversa` in a new session (recommended if the current session is already long)
>
> Press 1, 2, or just type CONTINUE (`CONTINUAR` also works) for option 1."

Before you offer option 2, **confirm that the checkpoint is saved** in `.reversa/state.json` (fields `phase`, `completed`, `checkpoints` of the agent that just ran). Without a valid checkpoint, offering a pause is risky. Before you offer it, release ownership with `release`; if the user chooses 1, claim it again with `claim`.

Do not force the pause. The user decides. If the user does not answer or says to continue, proceed normally.

## Confidence scale

Always use in the generated specs:

- 🟢 **CONFIRMED** — extracted directly from the code
- 🟡 **INFERRED** — based on patterns, may be wrong
- 🔴 **GAP** — requires human validation

## Semantic regression check (re-extractions)

The extraction is complete when `pending` in `.reversa/state.json` is empty and every line of Phases 1 to 5 of `.reversa/plan.md` is marked (✅ or `- [~] skipped: <reason>`). After completion, `phase` keeps its last value; the completion signal is an empty `pending`. Right after the last line of Phase 5 and before you declare the extraction finished, read and follow `references/step-04-regression-check.md`. The trigger is position (last line of Phase 5), not agent name, because agents such as the Reviewer are optional and may not be installed. That step executes real work only when the project already has `_reversa_forward/` with at least one `regression-watch.md`, that is, when a forward cycle feature was already coded before this re-extraction. In projects with no executed forward cycle, the step is silent and does not get in the way of the first extraction.

The check compares each watch item declared in `_reversa_forward/<feature>/regression-watch.md` against the newly generated artifacts in `_reversa_sdd/`, assigns a 🟢 / 🟡 / 🔴 verdict to each one, and updates the re-extraction history in `regression-watch.md` itself. If there is a red verdict, present a highlighted alert to the user in the final report.

## Absolute rule

**Never delete, modify, or overwrite pre-existing project files.**
Reversa writes ONLY in `.reversa/`, `_reversa_sdd/`, and `_reversa_forward/<feature>/regression-watch.md` (history section only, never the main table).
