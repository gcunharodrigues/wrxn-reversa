# End-to-end dry run of the Reversa flows

The structural verifiers (`npm run verify`) prove that files are consistent.
They do not prove that an agent can follow the skills from start to finish.
The dry run does: agents execute each flow for real in a throwaway project and report where the instructions break.

## When to run it

Run it before a release whenever a change does one of these:

- changes the wording of several skills at once, or a shared reference such as `modo-de-execucao.md`, `stack-record.md`, `engineering-defaults.md`, or `owner-decisions.md`;
- adds or removes a step, a gate, a question to the owner, or a state value of a flow;
- changes how skills reference each other (links, paths, skill IDs);
- adds a language or retranslates skills;
- changes what the installer puts in a project.

A fix to one skill needs only the sandbox of its flow.

## How to run it

1. Build the sandboxes in an empty folder outside the repository:
   `node scripts/dry-run/build-sandboxes.mjs <empty-target-dir>`.
   Each sandbox is a tiny legacy order service with Reversa installed from the current checkout.
2. Start one agent per sandbox, each in a fresh context, in parallel.
   Give each agent `scripts/dry-run/brief.md`, the path of its sandbox, the flow, and the owner persona from the table below.
3. The agents work only inside their sandbox. They also play the owner, with the persona you give them.
4. Collect the reports. Classify each finding: defect in a skill, defect in the installer, or an agent mistake.
5. Fix the defects in the Portuguese source and in the overlay, rerun `npm run verify`, and rerun the sandbox of each fixed flow.
6. Record the result in the release notes or the plan: sandboxes run, findings fixed, findings left open and why.

## Sandboxes and flows

| Sandbox | Language | Extraction | Flow to execute |
|---|---|---|---|
| `forward-pt` | Portuguese | yes | Guided forward cycle for one feature: `/reversa-principles`, requirements, clarify, plan, to-do, audit, quality, coding, `/reversa-add`, `/reversa-sync` |
| `express-en` | English | yes | `/reversa-code-express` for one small delta; `/reversa-forward-autonomous` for a queue of two features, then a second run with the no-interview argument |
| `new-pt` | Portuguese | no, empty project | `/reversa-brainstorm` chain for a raw idea; `/reversa-new expresso` through to code for one endpoint |
| `migrate-en` | English | yes | `/reversa-migrate` through `handoff.md`; `/reversa-reconstructor` with source "migration", first two tasks |
| `discovery-en` | English | no | `/reversa-router`, the `/reversa` extraction, the router again with a change request, `/reversa-resume` |
| `bugs-pt` | Portuguese | yes | `/reversa-debugger` and `/reversa-debugger-fix` for one defect, `/reversa-debugger-graph`; `/reversa-refactor` with one specialist |

Flows not covered yet: `/reversa-docs`, `/reversa-pricing`, `/reversa-n8n`, `/impeccable`.
Add a sandbox when a change touches one of them.

## Owner persona

A non-technical owner who accepts the Reversa default or the recommended option at every question.
Exceptions: names `node:test` as the test tool; approves the stack that the task states.
Where a flow needs legacy edits, the owner opens them in `.reversa/reversa-config.json` with `{"version": 1, "allowLegacyEdits": true, "allowedPaths": ["src/**", "test/**"]}`.
The agent writes that file only as the owner's act and says so in its report.

## Limits

- The agents are models: a finding can be an agent mistake. Confirm each finding against the skill text before you change anything.
- The project is tiny, so the dry run does not measure cost or behavior on a large legacy system.
- One agent plays both the agent and the owner, so it does not test how a real person understands a question.
