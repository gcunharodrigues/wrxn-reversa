# Engineering defaults

Apply these defaults when you plan or write code and nothing more specific decides the point.
They exist so that a delivery does not become one giant file or hide configuration in code.
Read [`stack-record.md`](stack-record.md) first: the project record and the existing code come before every default.
Then read [`owner-decisions.md`](owner-decisions.md): it says which skill asks the owner a decision that has no recorded answer, and what every other skill does instead.

## Precedence

Apply the first source that decides the point:

1. The owner's explicit instruction for this delivery. When it overrides an `approved` row, record it as a `D-*` decision.
2. A recorded decision for the selected target: an `approved` row, a `delegated` row that has a recorded value, an active principle in `.reversa/principles.md`, an answer in `.reversa/owner-decisions.md` or in the decision record of the flow, a `D-*` decision, the spec, an `IC-*` entry, or a migration paradigm or topology decision.
   When an owner decision and an approved stack choice conflict, the approved stack choice wins.
   The skill that interviews records the exception in its decision record and tells the owner at the confirmation step; `reversa-plan` repeats it as a `D-*` decision.
3. In current-stack work only: a `detected` row, and the nearest compatible code of the same module (legacy fidelity).
   If the row and the code conflict, mark `[DÚVIDA]` (`[NEEDS CLARIFICATION]` in English artifacts) and stop that action.
4. These defaults.

A default never authorizes a change to code that the action does not otherwise need to change.
The legacy edit policy and its `allowedPaths` still bound every change to a file that existed before the flow started.
The secrets rule below is not a default: no source above overrides it.
The test-first rule below yields only to a recorded decision of the owner, never to the pattern of the existing code.

## Code structure

These rules apply to code the action adds, never to code it leaves unchanged.

- Give each new file or module one responsibility, and name it after what it does.
- Keep new domain logic apart from input and output: HTTP, database, file system, user interface.
  Dependencies point from the edges to the domain, never the reverse.
- Do not add an unrelated responsibility to an existing file. Create a file beside it, in the layout the project already uses.
- A file this delivery creates that passes 400 lines, or a function it creates that passes 60 lines, is a review trigger, not a limit.
  Tests, generated files, migrations, and data files are exempt. An existing file never triggers it.
- Evaluate the triggers when you plan: split along a domain seam, or record why the unit is cohesive.
  When you code, do not split beyond the target files of the action; name the trigger in the final report.
- Do not split a file only to satisfy a number. Follow the domain, not the size.
- When new code would repeat the same logic a third time, extract it into new code.
  Leave existing copies alone and name them in the final report as candidates for `/reversa-refactor`.
- In code you add, validate input at the boundary and do not swallow errors.
- Give every new call to an external system a timeout.

## Twelve-factor defaults

Apply these to deployable server processes.
For a command-line tool, a library, a batch job, or front-end-only code, skip the factors that do not fit and add no code for them.
Mark a layer of the stack record `not applicable` only when the whole layer does not apply.

| Factor | Default | Stack layer |
|---|---|---|
| I. Codebase | Keep one codebase in version control per application; share code as libraries. | Build/deploy |
| II. Dependencies | Declare every dependency in the manifest and commit the lockfile. Do not rely on globally installed tools. | Language/runtime |
| III. Config | Read what changes between environments from environment variables. Never keep it as a constant in code. | Configuration/secrets |
| IV. Backing services | Reach databases, queues, caches, and external APIs through a location and credentials held in config. | Database, Backend |
| V. Build, release, run | Keep the three stages separate. Never edit code or config inside a running release. | Build/deploy |
| VI. Processes | Keep processes stateless. Store shared state in a backing service, not in memory or on local disk. | Backend |
| VII. Port binding | Export the service by binding to a port taken from config. | Backend |
| VIII. Concurrency | Scale by adding processes. Do not assume a single instance. | Backend |
| IX. Disposability | Start fast, stop cleanly on a termination signal, and make jobs safe to repeat. | Backend |
| X. Dev/prod parity | Use the same type and version of each backing service in development and in production. | Build/deploy |
| XI. Logs | Write logs as an unbuffered event stream to standard output. Add no logging library for this. | Logging/observability |
| XII. Admin processes | Ship one-off tasks, such as migrations, as scripts in the same codebase and release. | Build/deploy |

Factor II does not replace the dependency rule of the stack record: a new dependency still needs its recorded alternatives and approval.

## Secrets and tests

- Never write a credential, token, or key in code, tests, logs, examples, or committed files.
  If existing code holds a secret, do not copy the pattern; name it in the final report.
- New code is test-first: write the failing test for the new or changed behavior, then the code that makes it pass.
  This holds for a forward feature, a new project, a migration, and a reconstruction.
- Do not retrofit tests onto legacy code that the action leaves unchanged.
- When you plan, give each new or changed behavior a test item that comes before its implementation item.
  When you code, write tests only through the actions of the plan.
  Run each test case of new or changed behavior before its implementation: it must fail for the expected reason, and a missing module counts as that reason.
  A test case that protects preserved behavior may pass before the implementation.
  A test case of new or changed behavior that passes before the implementation does not stop the phase: record it as `status: unexpected-green`, continue, and name it in the final report.
  Run every test again after the implementation: it must pass.
- Never restructure legacy code or add a seam to it to make it testable.
  Test at a boundary that already exists, or mark `[DÚVIDA]` on that test and name the code as a candidate for `/reversa-refactor`.
- A plan written before this rule, such as an older `actions.md`, runs as written; name each behavior it leaves untested in the final report.
- If the project has no test setup, do not invent one: it is decision `OD-2` of [`owner-decisions.md`](owner-decisions.md), and the record owner named there records the answer in the `Testing` row.
- Only a recorded decision of the owner turns test-first off: a principle, or the decision record of the current flow (a roadmap `D-*` decision, the amendment entry, or the reconstruction plan).
  With that decision recorded, name the untested behavior in the final report.

## Legacy code and exceptions

- Never split, move, or restructure a legacy file because of a default.
  Name it in the final report as a candidate for `/reversa-refactor`.
- A skill that names a `/reversa-refactor` candidate lists it under a `Refactor candidates` heading of its final report.
- For the express gate, a new file inside a module or top-level folder that the delta already touches is not another module. A new top-level folder is.
- Record an exception in the decision record of the current flow: a roadmap `D-*` decision, the amendment entry, or the reconstruction plan.
  A deviation from a code structure default, a size trigger, or a twelve-factor default needs a recorded reason only.
  Only turning test-first off and adding a dependency need the owner's approval; without it, mark `[DÚVIDA]` and block only that action.
  The secrets rule has no exception.
- In a roadmap, write the header line `Engineering defaults: follows`, or list the `D-*` decisions that record each exception.
- Record a project-wide pattern in the stack record rows `Code structure`, `Configuration/secrets`, and `Logging/observability` as `detected`, with its source.
  A `detected` row describes the code as it is; it is not a defect to fix.
  Only the record owner writes an `approved` row, after the owner approves.
