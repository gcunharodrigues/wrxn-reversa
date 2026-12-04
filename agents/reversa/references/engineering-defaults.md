# Engineering defaults

Apply these defaults when you plan or write code and nothing more specific decides the point.
They exist so that a delivery does not become one giant file, hide configuration in code, or skip tests.
Read [`stack-record.md`](stack-record.md) first: the project record and the existing code come before every default.

## Precedence

Apply the first source that decides the point:

1. The owner's explicit instruction for this delivery.
2. An `approved` or `delegated` row of the project stack record, or an active principle in `.reversa/principles.md`.
3. A `detected` row, and the nearest compatible code of the same module (legacy fidelity).
4. These defaults.

A default never authorizes a change to existing code that the action does not otherwise need to change.
The legacy edit policy and its `allowedPaths` still bound every write.

## Code structure

These rules apply to new files and to greenfield work.

- Give each file or module one responsibility, and name it after what it does.
- Keep domain logic apart from input and output: HTTP, database, file system, user interface.
  Dependencies point from the edges to the domain, never the reverse.
- Do not add an unrelated responsibility to an existing file. Create a module beside it, in the layout the project already uses.
- Treat these sizes as review triggers, not hard limits: a source file longer than about 400 lines, a function longer than about 60 lines, a file with more than one reason to change.
  At a trigger, split along a domain seam, or record why the unit is cohesive in a `D-*` decision of the roadmap.
- Do not split a file only to satisfy a number. Follow the domain, not the size.
- Extract shared logic when a third use appears; do not copy it.
- Fail visibly: validate input at the boundary and do not swallow errors.
- Give every call to an external system a timeout.
- Keep each text file that agents read under 2,000 characters per line and at most 25,000 bytes.

## Twelve-factor defaults

Apply these to services and web applications.
For a command-line tool, a library, or a batch program, record `not applicable` for the factors that do not fit.

| Factor | Default | Stack layer |
|---|---|---|
| I. Codebase | One repository per deployable application; many deploys from it. | Build/deploy |
| II. Dependencies | Declare every dependency in the manifest and commit the lockfile. Do not rely on globally installed tools. | Language/runtime |
| III. Config | Read what changes between environments from the environment or a config store. Never keep it as a constant in code. | Configuration/secrets |
| IV. Backing services | Reach databases, queues, caches, and external APIs through a location and credentials held in config. | Database, Backend |
| V. Build, release, run | Keep the three stages separate. Never edit code or config inside a running release. | Build/deploy |
| VI. Processes | Keep processes stateless. Store shared state in a backing service, not in memory or on local disk. | Backend |
| VII. Port binding | Export the service by binding to a port taken from config. | Backend |
| VIII. Concurrency | Scale by adding processes. Do not assume a single instance. | Backend |
| IX. Disposability | Start fast, stop cleanly on a termination signal, and make jobs safe to repeat. | Backend |
| X. Dev/prod parity | Use the same kinds of backing services in development and in production. | Build/deploy |
| XI. Logs | Write structured events to standard output. The application does not manage log files. | Logging/observability |
| XII. Admin processes | Ship one-off tasks, such as migrations, as scripts in the same codebase and release. | Build/deploy |

Factor II does not replace the dependency rule of the stack record: a new dependency still needs its recorded alternatives and approval.

## Secrets and tests

- Never write a credential, token, or key in code, tests, logs, examples, or committed files.
- Give new or changed behavior a test at the level the `Testing` row of the stack record uses.
- If the `Testing` row is `unknown`, mark `[DÚVIDA]` (`[NEEDS CLARIFICATION]` in English artifacts) and ask. Do not invent a test framework.

## Legacy code and exceptions

- Never split, move, or restructure a legacy file because of a default.
  Name it in the delivery summary as a candidate for `/reversa-refactor`.
- The express gate counts modules, not files: a split that follows these defaults does not add modules.
- Record a deliberate deviation in new code as a `D-*` decision in the roadmap, with the reason and the owner's approval.
- Record a project-wide pattern in the stack record rows `Code structure`, `Configuration/secrets`, and `Logging/observability`.
  A `detected` row there describes the legacy as it is; it is not a defect to fix.
