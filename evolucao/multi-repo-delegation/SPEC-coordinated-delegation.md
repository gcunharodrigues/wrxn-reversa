# Specification: coordinated delegation across repositories and parallel workers

Status: approved by the owner on 2026-12-04, with Q9 on hold (section 14).
Date: 2026-12-04.
Baseline: `wrxn-reversa@1.11.1` (commit `ee99656`); the helper and installer are unchanged since 1.11.0.
Plan: `PLAN-coordinated-delegation.md` in this folder.

## 1. Summary

A team keeps requirements, plans, `actions.md`, and the Reversa state in one repository.
Each piece of software has its own code repository.
One agent, the coordinator, runs a flow in the central repository and hands specific actions to workers that write code elsewhere.
Reversa 1.11.0 cannot do this natively: its delegation helper assumes that the worker's checkout is a copy of the same project.

This specification adds five capabilities:

1. A satellite installation: a code repository receives the Reversa skills and rules, but no specs and no flow state.
2. A repository registry in the central repository, written only by the owner.
3. Scoped delegation: the coordinator delegates a write scope, and the helper verifies the result with Git.
4. Concurrent delegations: several delegations run at once, one per checkout.
5. Coordinator and worker instructions in the skills, so that no agent improvises.

The coordinator stays the only owner of the flow state in every case.

## 2. Problem

### 2.1 Observed limits

Evidence: reading of `agents/reversa/scripts/session-state.mjs` at the baseline, and a field report from a project on 1.10.0.

| Limit | Where | Effect |
|---|---|---|
| The phase skill must exist in the other checkout at the same relative path, with the same hash | `startDelegate` | A code repository without the skills is refused |
| Each required input must exist in both checkouts with the same hash | `snapshotEntries` | Specs that live only in the central repository cannot be inputs |
| Only one delegation may be in flight | `startDelegate`, `inFlight`, `readState` | One step cannot be split across repositories or workers |
| The owner cannot write control state while a delegation is in flight | `mutate` | The coordinator idles while a worker runs |
| Outputs are an exact file list declared before dispatch | `startDelegate`, `finishDelegate` | An implementation whose new files are not known yet cannot be delegated |
| The helper does not detect a file written outside the declared outputs | `finishDelegate` | The coordinator compares a hand-made listing |
| A delegation is tied to the agent and step that started it | `finishDelegate`, `importArtifact` | The coordinator cannot advance while it waits |

Not verified: no one executed `delegate-start` between two repositories and observed a refusal.
The limits come from the code.

### 2.2 What the team did instead

The coordinator kept the step and opened workers through its multi-agent manager.
Each worker received the coding rules, references to the specs, a scope, and acceptance criteria.
Each worker returned a commit and file hashes.
The coordinator checked the hashes and updated the central state.
The work succeeded, but coordination and verification stayed outside the helper.

### 2.3 Why the skills must be in the code repository

An agent that opens a code repository loads that repository's instruction file.
Without the Reversa block there, the agent does not know the engineering defaults, the test-first rule, or the legacy edit policy.
Reading instructions by absolute path from another repository works only when someone tells the agent to do it.

## 3. Goals and non-goals

### 3.1 Goals

| ID | Goal |
|---|---|
| G1 | Delegate actions of one phase to different repositories without copying specs or flow state into them |
| G2 | Give the agent in a code repository the Reversa rules through a normal installation path |
| G3 | Run several delegations at the same time, across repositories and inside one repository |
| G4 | Let the helper verify that a worker wrote only inside its scope |
| G5 | Tell the coordinator and the worker, in the skills, every step: when to delegate, how to brief, how to verify, how to recover |
| G6 | Keep every instruction neutral about the platform: name the capability, not the product |
| G7 | Keep a single agent in a plain terminal fully able to work: delegation is never required |

### 3.2 Non-goals

- A scheduler or queue service. The coordinator is an agent session, not a daemon.
- Automatic resolution of conflicting changes. A conflict is refused and reported.
- Moving or mirroring specs into code repositories.
- Enforced sandboxes. Isolation stays "the strongest the harness offers".
- A change to how a single-repository project works today.
- Extraction of a satellite's code into specs. See 6.9 and the open questions.

## 4. Terms

The stack record already uses "target" for the stack that a piece of work aims at.
This specification does not reuse that word for a place.

| Term | Meaning |
|---|---|
| Hub | The repository that holds the specs, the plans, and the Reversa flow state: a normal installation |
| Satellite | A code repository with a satellite installation, coordinated from a hub |
| Repository ID | The short name of a registered repository, for example `web`. `hub` is reserved for the hub itself |
| Checkout | One working copy of a repository on disk |
| Parallel checkout | An extra checkout of a registered repository, made for one delegation |
| Coordinator | The agent session that owns the active flow in the hub |
| Worker | An agent session that executes one delegation in one checkout |
| Scope | The set of paths, as globs relative to the checkout root, where one delegation may write |
| Brief | The message that starts a delegation (`REVERSA-DELEGAÇÃO`) |
| Return | The message that ends a delegation (`REVERSA-RETORNO`) |

## 5. Invariants

| ID | Invariant |
|---|---|
| I1 | Only the coordinator writes flow state: `state.json`, `active-requirements.json`, `actions.md`, `progress.jsonl`, the roadmap, and every spec |
| I2 | A worker writes only inside its scope, in its checkout |
| I3 | A worker never decides a gate, never answers for the owner, and never starts another flow or delegation |
| I4 | The legacy edit policy of the repository where a file lives bounds every change to a file that existed before the flow started |
| I5 | A deletion of a pre-existing file is done only when the brief lists it as approved by the owner. A new dependency follows the owner's recorded decision (`OD-6`) or needs the owner. A technology choice follows the stack record |
| I6 | Delegation needs the owner's explicit yes. A blank reply and autonomous mode are not that yes |
| I7 | A result is accepted only after the helper verified it. An unverified result changes no state |
| I8 | Without a second agent, the coordinator executes inline. No rule forces delegation |
| I9 | At most one delegation is in flight per checkout |
| I10 | The helper never writes inside another repository. It reads it and runs read-only Git commands in it |

## 6. Design

```text
Hub (specs, plan, state)                             Checkouts
┌────────────────────────────────┐
│ coordinator, owner of state    │
│  reads repositories.json       │── brief D-1, scope src/**  ──▶ satellite "web"            (worker)
│  delegate-start (base commit)  │── brief D-2, scope api/**  ──▶ satellite "api"            (worker)
│  delegate-finish (Git verify)  │── brief D-3, scope lib/x/**──▶ parallel checkout of "web" (worker)
│  records progress and commits  │◀── return: per-action status, commit, questions ──┘
└────────────────────────────────┘
```

### 6.1 Satellite installation

#### Behavior

- R1. `install` gains a repository role: `standalone` (default, today's behavior) or `satellite`.
  The role is one more question, with `standalone` recommended, and can be given as `--role=satellite`.
- R2. A satellite installation writes:
  - the skills, in the same layout as a normal installation, in the language the owner chooses;
  - the worker card in the same instruction files that the routing card uses, including the shared rule file;
  - `.reversa/state.json` as the installation record: `role: "satellite"`, engines, agents, installed files, version, skills language, and the `coordinator` block of R8;
  - `.reversa/reversa-config.json`, the legacy edit policy of that repository;
  - `.reversa/hooks/`, the version file, `_config/`, and the manifest;
  - the native agent files that the installer writes for the selected engines.
- R3. A satellite installation does not write `plan.md`, `hooks.yml`, `setup.json`, `config.toml`, `config.user.toml`, the forward templates, or any spec folder.
- R4. The policy block of the worker card names `.reversa/` as the only Reversa folder of a satellite.
  The optional hook reads the role and uses the same list.
- R5. `update`, `uninstall`, `add-engine`, and `status` read the role and keep it.
  `update` plans the worker card, not the routing card, and plans none of the files of R3.
  `status` shows the role and the coordinator.
- R6. `install` over an existing installation runs `update` today, so a role change has its own command: `role set satellite|standalone`.
  `role set satellite` is refused while the repository has flow state: an `active` owner, a non-empty `completed`, or any Reversa output folder.
  `role set standalone` asks for confirmation, with "keep as satellite" recommended.
- R7. The helper refuses `claim` in a checkout whose state has `role: "satellite"`, with the code `satellite_checkout`.
  No flow can start there.

#### Worker card

The worker card replaces the routing card in a satellite.
It says, in the installed language:

- this repository is coordinated from the hub named in the installation record; do not start a Reversa flow here;
- when a message starts with the delegation header, read the worker skill (6.5) and execute the brief;
- when the user asks for a change directly, follow the engineering defaults and the legacy edit policy, read the project decisions from the hub when its path is readable, and say that no Reversa flow records the change;
- the non-negotiable policy block, with the folder list of R4.

### 6.2 Repository registry

- R8. The hub keeps `.reversa/repositories.json` (data model in section 7).
  The satellite's installation record keeps a `coordinator` block: the hub's path and the repository ID that the hub gave it.
- R9. A new CLI command, run by the owner in the hub, writes both: `repo add <id> <path>`, `repo remove <id>`, `repo list`.
- R10. `repo add` checks that the path is a Git repository with a satellite installation, and that its package version equals the hub's.
  A different skills language is allowed and reported.
  It refuses an ID that does not match `[a-z][a-z0-9-]{1,31}` or equals `hub`.
- R11. The agent never edits `repositories.json`.
  It gives the owner the exact command to run.
  The optional hook treats `repositories.json` as owner-only, like the policy file.
- R12. `repo list` and the coordinator report a satellite whose version differs from the hub's, a satellite that was moved, and a satellite with skill files that differ from its bundle.

### 6.3 Where an action runs

- R13. The actions table gains one column, `Repositório` (`Repository` in English), placed before the target file column.
  An empty cell, or a table without the column, means `hub`.
- R14. The target file column keeps a plain path, relative to the root of the repository named in the row.
  No prefix is added to a path, so the helper, the policy, and Windows paths are unaffected.
- R15. The status column stays last, so stage detection is unchanged.
- R16. Two actions marked parallel never share a file, as the template already says, and now also never share a repository unless each gets its own parallel checkout.

### 6.4 Scoped delegation in the helper

The current file-list form of `delegate-start` keeps working and keeps its rules.
The scoped form is new and has these preconditions.

#### Preconditions

- R17. The checkout belongs to a registered repository. The hub's own working checkout is refused: the coordinator edits there.
- R18. The checkout is a Git repository, and the scope has no uncommitted change at dispatch.
  Without Git, only the file-list form is available.
- R19. The package version of the checkout's installation equals the hub's.
  The helper compares versions, not skill hashes, because languages and local edits change hashes.
- R20. No other delegation is in flight for that checkout (I9).
- R21. At most eight delegations are in flight for the flow. The limit is a constant in the helper.
- R22. The position is not at a user gate.

#### Request

| Field | Meaning |
|---|---|
| `repository` | A registered repository ID |
| `checkout` | The absolute root of the checkout. For a satellite's main checkout it must equal the registered path; for a parallel checkout it must be a Git worktree or clone of that repository |
| `scope` | One to twenty globs relative to the checkout root |
| `inputs` | Hub files the worker needs: `{ path, required }`, verified in the hub only |
| `actions` | The action IDs this delegation covers |
| `deletions` | Paths of pre-existing files that the owner approved for deletion; may be empty |

#### Scope rules

- R23. A glob uses `/` separators, `*` inside one segment, and `**` for any number of segments.
  An absolute path, a `..` segment, or a drive letter is refused.
- R24. `.git`, `.reversa`, and the Reversa output folders are never inside a scope, whatever the glob says: the helper subtracts them.
- R25. A scope that starts with `**/` covers the whole repository; the helper says so in its result, and the coordinator shows it to the owner.
- R26. Two delegations of the same repository in different parallel checkouts are refused with `scope_overlap` when their scopes can match the same path.
  The test compares path segments, case-folded, and treats any wildcard segment as matching everything below it.

#### What the helper records at dispatch

- R27. The base commit of the checkout, and the list of files that match the scope with their hashes.
- R28. The record goes to `.reversa/context/delegations/<id>.json` in the hub, written before `state.json` changes.
  The installer adds that folder to the hub's ignore rules.
- R29. The helper enforces limits and refuses with `scope_too_large` beyond them: 5,000 files or 200 MB inside the scope.
- R30. The result carries the delegation ID, the checkout, the scope, the base commit, the inputs with absolute hub paths and hashes, and `stateHash`.

#### The owner during a delegation

- R31. A delegation binds to the flow and to the phase agent that started it, not to the step.
  `checkpoint` stays available while the agent is the same; a checkpoint that changes the agent is refused with `pending_delegation`.
- R32. `write` to managed hub paths stays available.
- R33. `release` is refused while a delegation is in flight.
- R34. `transfer` after a confirmed ownership change moves every in-flight delegation to the new generation.
  The new owner then lists them and, for each, waits, finishes it with a pasted return, or cancels it.
- R35. The position status is derived: `waiting_delegate` shows only when the coordinator has nothing else to do; it never blocks a finish.

#### Return and verification

`delegate-finish` takes the delegation ID, so delegations finish in any order.

- R36. The helper asks Git, in the checkout, for every path that differs from the base commit, including untracked files and excluding ignored ones.
- R37. A change inside the scope is accepted and listed with its hash.
- R38. A deletion inside the scope is accepted only when the path is in `deletions`; otherwise it counts as a violation.
- R39. Any change outside the scope sets the status to `violation` and returns the list.
  The helper changes nothing in the checkout.
- R40. A change under the skills folder or `.reversa/` of the checkout is reported separately: someone ran the installer during the delegation.
- R41. The worker's own file list is advisory. A disagreement with what Git shows is a warning in the result.
- R42. The return is untrusted input: the helper validates its shape and uses only its per-action statuses, its questions, and its commit ID, which it checks against the checkout.
- R43. The result carries the status, the verified changes, the deletions, the head commit, the per-action statuses, and `stateHash`.
  The verified list is saved next to the dispatch record.

#### Statuses

| Status | Meaning | What the coordinator does |
|---|---|---|
| `completed` | Every action finished and every change is inside the scope | Mark the actions done and record progress |
| `partial` | Some actions finished | Mark each action by the status the worker gave it, after the scope check passed |
| `blocked` | The worker stopped at a question or a policy refusal | Ask the owner; dispatch again or execute inline |
| `violation` | A change exists outside the scope, or an unapproved deletion | Show the list and the options below |
| `cancelled` | The delegation ended with no result | Reopen its actions |

Options at a violation, shown as a menu with the first one recommended:

1. Discard the out-of-scope changes: the coordinator restores those paths to the base commit, after an explicit yes.
2. Keep them: the coordinator checks the legacy edit policy for each path, records the wider scope as a decision, and accepts the delegation.
3. Discard the whole delegation: the checkout returns to the base commit, after an explicit yes.

#### Per-action statuses

The worker reports one status per action, with the same values that `progress.jsonl` uses: `done`, `red`, `unexpected-green`, `blocked-policy`, `failed`.
The coordinator writes them to `progress.jsonl` unchanged.

### 6.5 Messages

- R44. The brief gains `REVERSA-DELEGAÇÃO v2` (data model in section 7).
  It is complete without the conversation: it names the checkout, the scope, the actions with their acceptance criteria, the inputs, the decisions that apply, the baseline of R48, and the approved deletions.
- R45. Small inputs can travel inside the brief.
  An input under 20,000 bytes may be embedded, with its hash, when the worker cannot read the hub path.
- R46. The return gains `REVERSA-RETORNO v2`: the v1 fields, plus `commit`, `acoes` (one status per action), and, for each pending question, the worker's recommended option.
- R47. The helper accepts v1 and v2. Machine keys and status values keep their current spelling, and the two v2 headers join the machine tokens of the translation contract.

### 6.6 Worker skill

A new skill, `reversa-worker`.
It is read, never activated by name: user-invoked in every harness, like the other internal phases.
It has a Portuguese source and an English overlay, and it joins the list of skills that must cite the engineering defaults.

- R48. Legacy baseline. The brief carries the base commit of the first delegation of this flow into that repository, and the list of files that verified delegations of this flow created there.
  A file is legacy for the worker when it existed at that first base commit.
  The worker applies the policy only to those files.
- R49. The worker works with the checkout as its working folder.
  When the harness started it elsewhere, the brief tells it to read the checkout's instruction file and policy by path before it writes.
- R50. The worker reads the brief, the phase skill it names in its own installation, the engineering defaults, and the inputs.
  An unreadable required input ends the delegation as `blocked`, with the reason `input_unreadable`.
- R51. The worker executes only the listed actions, test-first unless a decision in the brief turns that off.
- R52. A change that the checkout's policy refuses becomes a pending question, with the path and the snippet the owner would edit, and the action gets `blocked-policy`.
- R53. The worker inspects the nearest compatible code in its checkout and reports the reference for each interface action, as the coding skill requires.
- R54. The worker writes nothing outside the scope, and nothing under `.reversa/` or a Reversa output folder.
- R55. The worker commits its work in the checkout and reports the commit. It never pushes, never changes branches that it did not create, and never rewrites history.
- R56. The worker does not call the session helper. It ends with the return block.

### 6.7 Coordinator instructions in the skills

One new shared reference, `agents/reversa/references/coordination.md`, written once in English like the other shared references.
The phase skills link to it and do not repeat it.

#### Content of the reference

1. When delegation is possible: the owner said yes, a registered repository or a parallel checkout exists, the action is not a gate, and the preconditions of 6.4 hold.
2. How to group: by the repository column, then by the parallel mark; one delegation per checkout.
3. The authorization question: one message that lists every proposed delegation, with its repository, scope, and actions.
   "Execute everything inline" is the recommended option when no worker is available.
   Delegation starts only on an explicit yes.
4. The dispatch steps, the verification steps, the status table, and the violation menu of 6.4.
5. How to reach a worker, by capability:
   - the harness can start another agent in a given folder: use it;
   - a multi-agent manager is present: follow its own dispatch guide and send the same brief;
   - neither: print the brief, ask the owner to paste it in a session opened in the checkout, and to paste the return back.
6. What the coordinator shows before dispatch: the policy of the repository when a brief changes a pre-existing file, and the snippet to edit when it blocks.
7. What the coordinator does when it executes a satellite action inline: it applies that repository's policy and records the commit, exactly as a worker would.
   When the harness cannot write in that repository, the action is blocked and reported.
8. Recovery: the table of section 8.
9. The position header with delegations in flight: one line, with the count and the repository IDs.

#### Changes per skill

| Skill | Change |
|---|---|
| `reversa-requirements` | The requirements name the repositories that the feature touches, when more than one is registered |
| `reversa-plan` | The roadmap names the repository of each decision that touches code. An unknown repository is an open question for the owner |
| `reversa-to-do` | It fills the repository column and keeps the parallel rules of 6.3 |
| `reversa-audit` | Its parallel check reads the repository column together with the target file |
| `reversa-coding` | Before the execution loop it groups the open actions, proposes the delegations, asks the authorization question, and follows `coordination.md`. Otherwise it executes inline as today. Its policy snippet uses the paths of the row's repository |
| `reversa-code-express`, `reversa-add` | They execute inline. An action in a satellite follows item 7 of the reference |
| `reversa-new` | Express mode executes inline in the first release |
| `reversa-forward-autonomous` | It delegates only when the owner said yes in the opening interview or recorded `OD-10` |
| `reversa-forward`, `reversa-resume`, `reversa-router` | They show the registered repositories and the delegations in flight, and offer to finish or cancel them on resume |
| `reversa-sync` | The addendum cites the repository and the commit of each action |
| `reversa-debugger-fix`, refactor specialists, `reversa-reconstructor` | Out of scope for the first release: they execute inline. A change in a satellite follows item 7 of the reference |
| `modo-de-execucao.md` | The delegation section describes both forms, the position header with several delegations, and links to `coordination.md`. Its rule about "the exact delegation" names `OD-10` as a recorded authorization |
| `owner-decisions.md` | New decision `OD-10`, "Delegation to workers": ask at each phase (default); or approve, for the registered repositories, every delegation that the plan lists |
| `engineering-defaults.md`, `stack-record.md` | A row or a decision that applies to one repository uses its ID in the scope column |

#### Records

- R57. A `progress.jsonl` line of a delegated action carries `repository`, `delegation`, and `commit`.
- R58. `legacy-impact.md` and `regression-watch.md` name the repository of each file.

### 6.8 Parallel work inside one repository

- R59. A parallel checkout is a Git worktree or clone of a registered repository, at a commit that the coordinator records.
  The coordinator creates it only after the owner's explicit yes, and says which kind it used and where.
- R60. Its default location is a folder next to the repository root, not inside it.
- R61. Work in a parallel checkout starts from a commit. Uncommitted changes of the main checkout are not in it; the coordinator says so before dispatch.
- R62. After verification, the coordinator integrates the worker's commits into the repository's main checkout by applying them in order.
  An apply that conflicts is stopped and reported; nothing is resolved automatically.
  In a satellite, integration is a change to that repository and follows its policy.
- R63. The coordinator removes a parallel checkout that it created, after the delegation is accepted or discarded and after showing what will be removed.
- R64. The hub itself can have parallel checkouts. Its main checkout stays the coordinator's.

### 6.9 Specs for a satellite's code

Coding needs an anchor in the hub: the architecture and domain specs.
This specification does not add extraction of a satellite's code.

- R65. The coding gate for an action in a satellite requires the hub anchor, as today.
- R66. The worker supplies what only the code can show: the nearest compatible code and its reference (R53).
- R67. How the hub got its specs for a satellite's code is outside this release. See open question Q9.

### 6.10 Legacy edit policy

- R68. The policy that applies to a change is the policy of the repository where the file lives.
- R69. The optional hook finds the nearest `.reversa/reversa-config.json` above the file being written, instead of assuming the session's folder.
- R70. The coordinator never edits a satellite's policy.

## 7. Data model

All files are JSON with a `schema-version`.

```json
// .reversa/repositories.json (hub; owner-only)
{ "schema-version": 1,
  "repositories": [ { "id": "web", "path": "../shop-web", "kind": "satellite", "added-at": "2026-12-04T12:00:00Z" } ] }
```

```json
// .reversa/state.json of a satellite: fields added to the installation record
{ "role": "satellite", "coordinator": { "path": "../shop-specs", "repository-id": "web" } }
```

```json
// one entry of state.json#active.delegations in the hub (scoped form)
{ "id": "D-<uuid>", "form": "scope", "generation": "<owner generation>", "agent": "reversa-coding",
  "repository": "web", "checkout": "/abs/shop-web", "scope": ["src/cart/**", "test/cart/**"],
  "actions": ["T004", "T005"], "deletions": [], "base": "<commit>",
  "started_at": "<iso>", "returned_at": null, "status": "dispatched" }
```

```json
// .reversa/context/delegations/<id>.json (hub; ignored by Git)
{ "schema-version": 1, "id": "D-<uuid>", "base": "<commit>",
  "scope_files": [ { "path": "src/cart/total.js", "sha256": "<hash>" } ],
  "inputs": [ { "path": "_reversa_forward/004-cart/actions.md", "sha256": "<hash>" } ],
  "result": { "status": "completed", "head": "<commit>", "changed": [ { "path": "src/cart/total.js", "sha256": "<hash>" } ], "deleted": [] } }
```

```json
// REVERSA-DELEGAÇÃO v2
{ "id": "D-<uuid>", "flow": "forward", "agent": "reversa-coding", "repository": "web", "checkout": "/abs/shop-web",
  "scope": ["src/cart/**", "test/cart/**"],
  "actions": [ { "id": "T004", "description": "...", "file": "src/cart/total.js", "acceptance": "..." } ],
  "inputs": [ { "path": "/abs/shop-specs/_reversa_forward/004-cart/roadmap.md", "sha256": "<hash>", "content": null } ],
  "decisions": [ "OD-1: test first", "D-03: ..." ],
  "baseline": { "commit": "<first base commit>", "created": ["src/cart/total.js"] },
  "deletions": [], "commit_allowed": true }
```

```json
// REVERSA-RETORNO v2
{ "id": "D-<uuid>", "status": "parcial", "commit": "<commit>",
  "acoes": [ { "id": "T004", "status": "done" }, { "id": "T005", "status": "blocked-policy" } ],
  "arquivos_escritos": [], "checkpoint_proposto": {},
  "perguntas_pendentes": [ { "pergunta": "...", "opcoes": ["..."], "recomendada": 0, "onde_parou": "T005" } ],
  "lacunas": [], "avisos": [] }
```

State compatibility: a hub that has scoped delegations in flight cannot be read by a 1.11.0 helper.
The helper writes `delegation-format: 2` in the state while such delegations exist, and removes it when none is in flight, so a downgrade is safe between flows.

## 8. Failure and recovery

| Failure | Detection | Recovery |
|---|---|---|
| The worker never returns | The owner says so, or the session that held it ended | `delegate-finish` with no result: `cancelled`; actions reopen; the checkout keeps the worker's partial commits for the owner to inspect |
| The coordinator session ends with delegations in flight | The next session finds them in `state.json` | After the confirmed transfer (R34), it lists them and asks, for each: wait (recommended), finish with a pasted return, or cancel |
| Version mismatch | `delegate-start` refuses | The owner runs `update` in the satellite |
| The installer ran in a satellite during a delegation | R40 | The coordinator reports it; the owner confirms the delegation or discards it |
| A change outside the scope | `violation` | The menu of 6.4 |
| A conflict when integrating a parallel checkout | R62 | The coordinator stops and reports the conflicting paths; the owner resolves or discards |
| A satellite was moved or removed | `delegate-start` cannot resolve the path | The owner runs `repo add` again or `repo remove` |
| The dispatch record is missing at finish | `missing_record` | The delegation can only be cancelled |
| The scope had uncommitted changes | `delegate-start` refuses with `dirty_scope` | The owner commits or stashes them; the coordinator never does it alone |

## 9. Threat model and safety

| Risk | Control |
|---|---|
| A worker writes outside its scope | Git comparison against the base commit (R36 to R39); nothing is accepted before it |
| A worker deletes or rewrites legacy code | The repository's policy (I4), the approved deletion list (R38), the baseline (R48) |
| A forged or sloppy return | The return is untrusted (R42); file lists come from Git, not from the worker |
| An agent adds a repository on its own | `repositories.json` is owner-only (R11) and the scoped form needs a registered ID (R17) |
| A scope reaches control files | `.git`, `.reversa`, and output folders are subtracted from every scope (R24) |
| A path escapes through a symbolic link | The existing safe-path checks apply to every path the helper reads; a scope glob never follows a link out of the checkout |
| Secrets in records | No credential, token, or remote URL is stored in the registry, a brief, or a dispatch record; dispatch records are ignored by Git (R28) |
| Two workers corrupt each other's build or Git index | One delegation per checkout (I9) |
| A push to a remote | Workers and the coordinator never push (R55) |

## 10. Performance limits

- Dispatch and finish each run one Git status and hash at most the files inside the scope, within the limits of R29.
- The helper holds its lock only while it reads and writes hub state, not while it hashes a checkout.
- At most eight delegations in flight (R21).

## 11. Compatibility and migration

- A project with no `repositories.json` behaves exactly as in 1.11.0.
- The file-list form of `delegate-start` and the v1 messages keep working.
- An `actions.md` without the repository column is valid and means `hub`.
- A code repository that already has a standalone installation and no flow state becomes a satellite with `role set satellite`.
  One that has specs or flow state stays standalone; the owner moves its specs first.
- A project that used the manual pattern needs no data migration: it registers its repositories and starts using the scoped form.
- Rollback: `role set standalone`, `repo remove`, and an older package work when no scoped delegation is in flight.

## 12. Verification

### 12.1 Acceptance criteria

| Requirement | Accepted when |
|---|---|
| R1 to R7 | A satellite install, update, add-engine, status, and uninstall pass the lifecycle tests in both languages; `claim` is refused there |
| R8 to R12 | `repo add`, `remove`, `list` pass tests for a valid satellite, a non-satellite, a version difference, and a bad ID; an agent write to the registry is denied by the hook |
| R13 to R16 | The verifiers accept an actions table with and without the column; stage detection gives the same stage for both |
| R17 to R30 | Helper tests cover each precondition and each named refusal |
| R31 to R35 | Helper tests: checkpoint during flight, agent change refused, transfer with two delegations in flight |
| R36 to R43 | Helper tests on a real Git repository: in-scope change, out-of-scope change, untracked file, approved and unapproved deletion, installer change, forged return |
| R44 to R47 | Both message versions parse; an embedded input is verified by hash |
| R48 to R56 | The dry run of 12.3 shows a worker applying the baseline, the policy, and test-first, and committing without a push |
| R57 to R58 | The dry run shows the records with repository and commit |
| R59 to R64 | Helper and dry-run cases: two parallel checkouts, one conflict at integration |
| R68 to R70 | Hook test: a file in a satellite follows the satellite's policy when the session folder is the hub |

### 12.2 Automated tests

Helper, installer, hook, and locale tests, one case per row above, in `npm run verify`.

### 12.3 End-to-end dry run

New sandboxes in `scripts/dry-run/`:

| Sandbox | Scenario |
|---|---|
| Hub with two satellites | One feature whose actions go to both; both delegations in flight; one worker blocked by its policy; one worker returns a change outside the scope |
| Hub with a parallel checkout | Two parallel actions in one repository; one conflict at integration |
| Hub, no second agent | The coordinator prints the brief; the owner pastes the return |
| Satellite alone | A user asks for a change directly; a user tries to start a flow |

Limit: in the dry run one agent plays the coordinator, the workers, and the owner, inside one sandbox tree.
It proves the instructions and the helper, not a real second session.
The first real use with a multi-agent manager is a separate check, recorded as such.

## 13. Delivery phases

| Phase | Content | Usable alone |
|---|---|---|
| 0 | Document today's manual pattern as an accepted practice | Yes |
| 1 | Satellite installation, worker card, `repo` and `role` commands, hook change of R69 | Yes: the code repository gets the rules |
| 2 | Helper: scoped form, Git verification, concurrent delegations, the owner during flight, transfer | Yes, with hand-written briefs |
| 3 | `reversa-worker`, `coordination.md`, the skill changes of 6.7, `OD-10`, messages v2, the repository column | Completes G1, G2, G4, G5 across repositories |
| 4 | Parallel checkouts and integration | Completes G3 |
| 5 | Dry runs, documentation, release | - |

Out of scope for the first release: extraction of a satellite's code (6.9), delegation from the bug, refactor, reconstruction, express, and new-project flows, and remote workers that cannot read the hub's files and need every input embedded.

## 14. Questions answered by the owner

The owner accepted the recommended answer of every question except Q9 on 2026-12-04.

Q9 is on hold.
The owner does not want extraction support to change many existing skills.
The owner's direction for a later design: separate files or new skills, reached through routing, with the existing extraction skills left almost untouched.
Nothing in this release implements Q9, and R65 to R67 stay as written.

| # | Question | Answer |
|---|---|---|
| Q1 | Scoped delegation requires Git in the code repository. Without Git only the old file-list form works. Accept? | Yes. Without Git the helper cannot show or undo what a worker changed |
| Q2 | One delegation per checkout; parallel work in one repository uses extra checkouts. Accept? | Yes. Two workers in one folder share the build, the caches, and the Git index |
| Q3 | Name of the role | `satellite` |
| Q4 | Name of the commands | `repo add/remove/list` and `role set` |
| Q5 | Where an action names its repository | A new column in the actions table |
| Q6 | Default of `OD-10` | Ask at each phase |
| Q7 | May a worker commit in the checkout | Yes; never push |
| Q8 | May a satellite use a different skills language from the hub | Yes, with the same package version |
| Q9 | How the hub gets specs for a satellite's code | On hold; see the note above |
| Q10 | Where parallel checkouts live | A sibling folder of the repository root |
| Q11 | Limit of delegations in flight | Eight |

## 15. Decisions already taken

| Date | Decision | By |
|---|---|---|
| 2026-12-04 | The code repository receives the skills; specs and flow state stay in the hub | Owner |
| 2026-12-04 | The legacy edit policy lives in each repository | Owner, on recommendation |
| 2026-12-04 | The coordinator's skills carry the full procedure | Owner |

| 2026-12-04 | Q1 to Q8, Q10, and Q11 follow the recommended answers of section 14 | Owner |
| 2026-12-04 | Q9 is on hold; a later design must avoid broad changes to existing skills | Owner |

Two recommendations that the owner heard earlier were changed by draft 2, and the owner accepted the new ones as Q1 and Q2:

- "Verification by hash snapshot, Git not required" became Q1: the review showed that a snapshot without Git cannot detect every change and cannot undo a violation.
- "Refuse overlapping scopes in one checkout" became Q2: one delegation per checkout is simpler and safer.

## 16. Changes after the implementation review

The dry runs and an independent code review of 2026-12-04 changed these points.

| Point | Change |
|---|---|
| R39, violation menu | A delegation with the status `violation` stays open. The coordinator resolves it with a second `delegate-finish`: after a restore commit, or with `accepted` paths that the owner keeps, or with a cancel |
| R40 | A change to a file that the installer owns is a violation (`installer_changed`), not a warning. A change to the policy file is a violation (`policy_file`) |
| R41, R42 | A path changed in any commit since the base counts, even when a later commit reverts it. A head that does not descend from the base is a violation |
| R24 | `.gitignore`, `.gitattributes`, and `.gitmodules` are subtracted from every scope |
| R26 | Scope overlap is tested per repository, across every checkout of it |
| R28 | The state entry keeps a hash of the dispatch record; a changed record refuses the finish |
| R13 | The template of the actions table is unchanged. The repository column appears only when a registry exists |
| 6.7 | Each existing skill gained one line that routes to `coordination.md`. The per-phase duties live in that reference, not in the skills |
| R69 | The hook accepts a folder as an installation only when it holds `.reversa/state.json`, and denies a write to a policy or registry file at any depth |

Stated limit of the verification.
It detects mistakes and careless work of a worker: writes outside the scope, unapproved deletions, reverted commits, rewritten history.
It does not contain a worker that deliberately changes Git's own configuration in its checkout (for example `core.worktree`, clean filters, or exclude rules) to hide a change.
Against that case, the control is the isolation that the harness offers and the owner's review of the worker's commits.
