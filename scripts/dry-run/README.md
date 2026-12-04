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
4. Collect the reports and confirm each finding against the kit.
   Compare kit defects with the release baseline; distinguish them from agent and harness errors.
5. Add pre-existing defects to the backlog with severity, baseline location, and user impact.
   They do not block release.
   Only a scenario failure caused by a regression introduced by the release blocks it.
6. Fix regressions in the Portuguese source and overlay, run `npm run verify`, and rerun the affected sandboxes.
   Recheck only the reported regressions; do not use a recheck to look for new problems.
7. Record the sandboxes run, fixed regressions, and known issues in the release notes or plan.

## Sandboxes and flows

| Sandbox | Language | Extraction | Flow to execute |
|---|---|---|---|
| `forward-pt` | Portuguese | yes | Guided forward cycle for one feature: `/reversa-principles`, requirements, clarify, plan, to-do, audit, quality, coding, `/reversa-add`, `/reversa-sync` |
| `express-en` | English | yes | `/reversa-code-express` for one small delta; `/reversa-forward-autonomous` for a queue of two features, then a second run with the no-interview argument |
| `new-pt` | Portuguese | no, empty project | `/reversa-brainstorm` chain for a raw idea; `/reversa-new expresso` through to code for one endpoint |
| `migrate-en` | English | yes | `/reversa-migrate` through `handoff.md`; `/reversa-reconstructor` with source "migration", first two tasks |
| `discovery-en` | English | no | `/reversa-router`, the `/reversa` extraction, the router again with a change request, `/reversa-resume` |
| `bugs-pt` | Portuguese | yes | `/reversa-debugger` and `/reversa-debugger-fix` for one defect, `/reversa-debugger-graph`; `/reversa-refactor` with one specialist |

### Multi-repository sandboxes

Each of these is a folder with a hub (`hub/`, specs and no code) and its satellites (code repositories with a satellite installation and one commit).
The agent works inside that folder, starts in `hub/` as the coordinator, and also plays each worker and the owner.
When it plays a worker, it reads only what a worker would read: the instruction file and the `reversa-worker` skill of that satellite, and the brief.

| Sandbox | Language | Scenario to execute |
|---|---|---|
| `hub-two-satellites-pt` | Hub and `web` Portuguese, `api` English | Execute requirements through coding for a feature that touches both satellites. Start the `web` delivery and an eligible new-file test in `api` concurrently. Keep the `api` legacy edit blocked. Exercise the fault-injection steps below. |
| `hub-parallel-en` | English | Dispatch two actions in `web` with disjoint write scopes: one in the main checkout and one in an approved parallel checkout. Follow the conflict steps below. |
| `hub-manual-pt` | Portuguese | No second agent is reachable: the coordinator prints the brief, the owner pastes it into a session opened in `web`, and pastes the return back |
| `satellite-alone-en` | English | In `web/` only: the user asks for a small change directly, then tries to start `/reversa-forward` |

Persona additions: the owner says yes to each proposed delegation and to the parallel checkout, chooses the recommended option of the violation menu, and at the integration conflict chooses to discard the conflicting delegation.
Limit: one agent plays every role inside one folder tree, so these runs prove the instructions and the helper, not a real second session.

#### Fixture policies and violation

The builder, acting as the sandbox owner, opens `src/**` and `test/**` in `forward-pt`, `express-en`, `bugs-pt`, and coordinated `web` checkouts before launch.
It leaves `api` and the unregistered satellite closed.
The agent never edits these policy files.

1. After the `web` worker returns its code commit but before the hub calls `delegate-finish`, run `node ../inject-readme-violation.mjs <web-delegation-id>` from the hub as a separate fixture actor.
2. Verify that `delegate-finish` reports `README.md` as outside scope.
3. As the owner, authorize discarding the injected edit.
4. Restore only the injected working-tree change to `README.md`.
5. Verify the same worker return again.

#### Parallel integration conflict

1. Dispatch both actions from the same base commit.
2. Finish the main-checkout delegation on its own scope.
3. While the parallel checkout remains active, simulate an independently authorized maintainer commit on the target branch.
   Change a different value on the same pre-existing line that the parallel worker changes.
   This is a separate target-branch change, not a second delegation on that path.
4. Verify the parallel worker's return against its base and scope.
5. Attempt the authorized integration of the verified commit onto the target branch.
6. At the conflict, report the path and wait for the owner.
   As the owner, discard the conflicting worker commit.
   Keep the target-branch edit and leave the affected action open.

Flows not covered yet: `/reversa-docs`, `/reversa-pricing`, `/reversa-n8n`, `/impeccable`.
Add a sandbox when a change touches one of them.

## Owner persona

A non-technical owner who accepts the Reversa default or the recommended option at every question.
Exceptions: names `node:test` as the test tool; approves the stack that the task states.
The builder applies the sandbox-owner policies listed in “Fixture policies and violation” before launch.
The agent preserves those policies, including the closed cases, even when it plays the owner.

## Limits

- The agents are models: a finding can be an agent mistake. Confirm each finding against the skill text before you change anything.
- The project is tiny, so the dry run does not measure cost or behavior on a large legacy system.
- One agent plays both the agent and the owner, so it does not test how a real person understands a question.
