# Owner decisions

Some choices shape the whole project, and the owner often expects a behavior that the skills do not apply on their own.
Ask about them, or apply a default as the rules below say. Never infer an answer from an example.

## Who asks and who records

Only a skill that already talks to the owner before its work starts asks.
It records each answer only where it may write.

| Skill | When it asks | Where it records the answer |
|---|---|---|
| `/reversa-principles` | The full interview: the single block first, then one decision at a time only when the owner prefers it | `.reversa/principles.md`, one principle per answer with the field `**Decisão do dono.** OD-<n>` (`**Owner decision.** OD-<n>` in English files). For `OD-2` and `OD-5`, the principle and the line below; the record owner writes the stack row |
| `reversa-plan` | Before it writes the roadmap | The roadmap, as a `D-*` decision that cites `OD-<n>` |
| `reversa-code-express` | In its single interview | Its roadmap, as a `D-*` decision that cites `OD-<n>` |
| `reversa-forward-autonomous` | In its opening interview | `answers.owner-decisions` in `.reversa/forward-autonomous.json` |
| `reversa-migrate` | In the brief interview | The section `## Decisões do dono` (`## Owner decisions` in English files) of `migration_brief.md` |
| `reversa-new` | With the guided brief, or in the express interview | The section `## Decisões do dono` (`## Owner decisions` in English files) of `newproject-brief.md` |
| `reversa-reconstructor` | `OD-1` and `OD-2`, before it writes the plan | The plan header |
| `reversa-debugger-fix` | `OD-2`, before `fix/plan.html`, when the `Testing` row is `unknown` or absent | `bug.md` |
| Each refactor specialist (`/reversa-restructure`, `/reversa-modularize`, `/reversa-decouple`, `/reversa-optimize`, `/reversa-simplify`, `/reversa-standardize`, `/reversa-prune`) | `OD-2`, before the safety net, when the transformation writes tests and the `Testing` row is `unknown` or absent | `transformation.md` |

- Every skill of the table also appends each answer to `.reversa/owner-decisions.md`, the project-wide record, as one line: `OD-<n> | answer | YYYY-MM-DD | skill`.
  That file is inside the Reversa folders, so every flow may write it. It is append-only: a new line for the same `OD-<n>` replaces the older answer.
  A skill that creates the file first writes one header line: `# Owner decisions (OD-<n> | answer | YYYY-MM-DD | skill)`.
  Write the `answer` text in the chat language of the project.
- An answer in the project-wide record stands for every later feature and flow, so the owner is not asked again.
  `/reversa-principles` turns it into a principle when the owner wants it in `.reversa/principles.md`.
- The record owner is the skill that owns the decision record of the current flow: `reversa-plan` (forward roadmap), `reversa-code-express` (its roadmap), `reversa-new` with the Drafter (new-project brief and stack record), `reversa-migrate` (migration brief and migration-target rows), and `reversa-reconstructor` (plan header).
- A technology answer follows [`stack-record.md`](stack-record.md).
  A record owner writes the stack row when its flow may write `<output_folder>/stack.md`.
  Otherwise the answer stays in `.reversa/owner-decisions.md`, and the next `reversa-plan` writes a named `OD-2` or `OD-5` answer, or an `OD-2` defaulted to the built-in runner, to its stack row as `approved`.
- Every other skill never asks and never writes a record outside its own write scope.
  This includes `reversa-coding`, `reversa-add`, `reversa-clarify`, `reversa-designer`, and `reversa-to-do`.
  It marks `[DÚVIDA]` (`[NEEDS CLARIFICATION]` in English artifacts) on the dependent work and blocks only that work.
  Its final report names the open decision and `/reversa-principles` or the record owner.
  `reversa-clarify` leaves `OD-2` and `OD-5` to the record owner.
- A delegate never asks and never records: it returns each open decision in `perguntas_pendentes`, as [`modo-de-execucao.md`](modo-de-execucao.md) says.
- Never run `/reversa-principles` from inside another skill: it runs hooks, writes an impact report, and ends the task at its `CONTINUAR` step.

## When to ask

- Ask before the first plan or the first code of a project: a forward feature, a new project, a migration design, a reconstruction, an express delta.
- Ask only the open decisions.
  A decision is open only when its condition in "The decisions" holds and no record answers it.
  First read `.reversa/owner-decisions.md`, `.reversa/principles.md`, the project stack record, the feature roadmap, and each other record of the table above that exists.
  In a migration, the record is the migration brief; in a reconstruction, the migration brief and the plan header.
- A recorded answer stands until the owner changes it. Do not ask it again.
- An answer recorded before the `roadmap.md` of a feature exists applies to that feature.
- A flow that asks lists all its open decisions in one block of a single message, each with its default.
- A decision that is still open after the interview blocks only the actions that depend on it.
- If a decision is still open when an action depends on it, mark `[DÚVIDA]` and block only that action.
- Express flows (`reversa-code-express`, `reversa-new` express, `reversa-forward-autonomous`) never ask `OD-9`: their own stop rules define the stops.
- `reversa-code-express` asks only `OD-1`, `OD-2`, and the decisions that the code of the delta touches.
- In a migration, `OD-2` and `OD-5` are answered inside the target-stack question; skip `OD-7` in a migration.

## How to ask

- In a flow that talks to the owner, list all the open decisions in a single message, in the chat language of the project.
- For each decision, state the Reversa default and its effect on the project, then each other answer and its effect. End the block with an option for another answer.
- A blank answer or "use the defaults" accepts the default of each decision in the block.
  Record each default as chosen by the owner.
- In an unattended run (for example autonomous mode, a no-interview argument, or a goal-style loop), do not stop for an open decision.
  Apply the Reversa default, append `OD-<n> | default (not confirmed): <default> | YYYY-MM-DD | skill` to `.reversa/owner-decisions.md`, and list it in the final report.
  A `default (not confirmed)` answer never creates an `approved` row of the stack record.
  It counts as a recorded answer, so no flow stops for it; the next flow that talks to the owner shows the unconfirmed defaults once, in its block, so the owner can confirm or change them.
- Two choices still need the owner in every mode: a new dependency (`OD-6` and the dependency rule of [`stack-record.md`](stack-record.md)) and a test tool that adds a dependency.
  Without that approval, mark `[DÚVIDA]` and block only the actions that depend on it.
- An example is not an answer.

## Legacy edit policy: a notice, not a question

- The policy protects only what existed before the flow started.
  Creating a new file, and editing a file that the current run created, does not depend on `.reversa/reversa-config.json` (with the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`).
  Modifying or deleting a file that existed before the flow started always does.
- Whenever the flow will modify or delete a pre-existing file outside the Reversa folders, show the current legacy edit policy of `.reversa/reversa-config.json` and the snippet that the owner would edit to open paths.
- A blocked policy blocks only the actions that touch a pre-existing file, not the whole run.
- Never write `.reversa/reversa-config.json`: only the owner edits the legacy edit policy.

## The decisions

| ID | Decision | Reversa default and its effect | Other answers and their effect | Record |
|---|---|---|---|---|
| OD-1 | Automated tests for new code | Test first: the agent writes a test that fails for each new or changed behavior, then the code that makes it pass. Old code that the work does not change gets no new tests. | Tests after the code: tests exist, but they come after each piece. No automated tests: delivery is faster, and nothing checks the behavior automatically. | Principle |
| OD-2 | Test tool, when the project has none | The test runner built into the project runtime (approved or detected), when one exists. Otherwise you name the tool that runs the tests. | You approve the tool that the agent recommends. You let the agent choose, inside a scope you name. | Stack record, `Testing` |
| OD-3 | Size check for new files | The agent reviews each new file over 400 lines and each new function over 60 lines: it splits it or writes why it stays whole. | Other numbers. No size check. | Principle |
| OD-4 | Server rules (twelve-factor) | New server code takes its settings from the environment, keeps no state in memory, and writes logs to standard output, as in [`engineering-defaults.md`](engineering-defaults.md). | Apply only the rules you name. Apply none. | Principle |
| OD-5 | Settings and secrets | Settings and passwords come from environment variables. No password goes into the code or the repository. | A settings store or secret manager that you name. | Stack record, `Configuration/secrets`, for a named answer only |
| OD-6 | New libraries and services | The agent asks you before it adds each one. | The agent adds them without asking, inside a scope you name. | Principle |
| OD-7 | Style of new code | New code copies the style of the nearest existing code. With no code, it follows the common conventions of the approved stack. | A style guide, code checker, or commit message format that you name. | Principle |
| OD-8 | Language of names, comments, and commit messages | The language that the existing code uses, or English when there is no code. | A language that you name. | Principle |
| OD-9 | Optional stops | The agent stops at every human checkpoint of the flow. | Fewer optional stops, named one by one. | Principle |
| OD-10 | Delegation to workers (only with `.reversa/repositories.json` or a request for parallel workers) | The agent asks you at each phase before it hands actions to a worker in another repository or in a parallel checkout. | The agent delegates, for the registered repositories, every delegation that the plan lists, without asking again. | Principle |

Ask `OD-2` only when `OD-1` keeps automated tests, the project has no test and no test configuration (check the manifests and the test folders), and no record answers it.
When tests existed before this flow started, use the existing tool; the record owner writes the `Testing` row as `detected` (a skill that cannot write `stack.md` leaves it to the next `reversa-plan`).
Tests written under an unconfirmed `OD-2` default leave the row `unknown`: an unattended default permits the built-in runner for test actions and writes no row.
With no answer, use the test runner built into the project runtime (approved or detected) when one exists.
When that runner adds no dependency, a blank or defaulted interview answer writes the `Testing` row as `approved`, with source "OD-2 default"; the blank-answer rule of [`stack-record.md`](stack-record.md) does not apply to it.
A `default (not confirmed)` answer of an unattended run still writes no `approved` row.
Ask `OD-4` only when the project has, or will have, a server process.
Ask `OD-5` when the planned work reads configuration or credentials.
A defaulted `OD-5` answer never writes the stack row: it stays in `.reversa/owner-decisions.md` and the record of the flow. Only a named answer writes the `Configuration/secrets` row.
`OD-9` covers optional stops only.
It never waives the legacy edit policy, the approval of a deletion, a dependency, or a technology choice, a `[DÚVIDA]`, or a migration gate.
Ask `OD-10` only when `.reversa/repositories.json` lists a repository or the owner asks for parallel workers.
Check that file with a plain file read: the session helper does not manage it.
A `default (not confirmed)` answer of `OD-10` never authorizes a delegation: an unattended run executes inline.
`OD-10` never waives the approval of a deletion, the legacy edit policy of a repository, or the creation of a parallel checkout.
