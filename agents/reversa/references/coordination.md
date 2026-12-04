# Coordination across repositories and workers

This reference applies when the project has `.reversa/repositories.json`, or when the owner asks for parallel workers.
Without either, ignore it: the flow runs inline in one repository, as always.
It extends the execution contract in [`modo-de-execucao.md`](modo-de-execucao.md), which still applies in full.
A worker follows the `reversa-worker` skill of its own installation, not this file.

## Terms

| Term | Meaning |
|---|---|
| Hub | This repository: it holds the specs, the plans, and the flow state |
| Satellite | A code repository with a satellite installation, registered in the hub |
| Repository ID | The short name of a registered repository, for example `web`; `hub` is the hub itself |
| Checkout | One working copy of a repository on disk |
| Parallel checkout | An extra checkout (Git worktree or clone) of a registered repository, made for one delegation |
| Coordinator | You: the session that owns the active flow in the hub |
| Worker | An agent session that executes one delegation in one checkout |
| Scope | The globs, relative to the checkout root, where one delegation may write |

## Rules that never change

- Only the coordinator writes flow state: `state.json`, `actions.md`, `progress.jsonl`, the roadmap, and every spec.
- A worker writes only inside its scope and never decides a gate.
- The legacy edit policy that applies to a file is the one of the repository where the file lives.
  Never edit a satellite's `.reversa/reversa-config.json`.
- Never edit `.reversa/repositories.json`.
  When a repository is missing, moved, or on another version, give the owner the exact command to run in the hub (`repo add <id> <path>`, `repo remove <id>`, `repo list`) or in the satellite (`update`).
- Delegation needs the owner's explicit yes.
  A blank reply and autonomous mode are not that yes.
- Delegation is never required.
  A second agent is reachable when the harness can start one, when a multi-agent manager is present, or when the owner agrees to open a session by hand and paste the brief.
  When none of these holds, execute inline.
- At most one delegation per checkout, and at most eight in flight.
- Never push, in any repository.

## What each phase does

Read the registry with `repo list` output or by reading `.reversa/repositories.json`.
When it lists no repository, skip this section.

| Phase | What to add |
|---|---|
| `reversa-requirements` | Name the repositories that the feature touches, by ID. An unknown repository is an open question for the owner |
| `reversa-plan` | Name the repository of each decision that touches code. Use a repository ID in the scope column of the stack record and of an engineering exception when it applies to one repository |
| `reversa-to-do` | Add the `Repositório` column (`Repository` in an English installation) before the target file column, and fill it for every action. See "The actions table" |
| `reversa-audit` | In the parallel check, two parallel actions conflict when they share a repository and no parallel checkout is planned, not only when they share a file |
| `reversa-coding` | Before the execution loop, follow "Before the execution loop". For every action in a satellite that you execute yourself, follow "Execute a satellite action inline" |
| `reversa-code-express`, `reversa-add`, `reversa-new` | Execute inline. When the actions table has an action outside the hub, add the repository column to it. For an action in a satellite, follow "Execute a satellite action inline" |
| `reversa-forward`, `reversa-router`, and `reversa-resume` when it resumes a feature | Show the registered repositories and the delegations in flight (from `inspect`). On resume, follow "Recovery" |
| `reversa-forward-autonomous` | Delegate only when the owner said yes in the opening interview or recorded `OD-10` as approved for the plan. Otherwise execute inline |
| `reversa-sync` | In the addendum, cite the repository and the commit of each action, from `progress.jsonl` |
| Bug, refactor, and reconstruction flows | Execute inline. For a change in a satellite, follow "Execute a satellite action inline" |

The coding gate still needs the anchor in the hub's spec folder.
When the hub has no spec for the code of a satellite, say so and stop at the gate, as the phase skill says.

## The actions table

- The column holds a repository ID.
  An empty cell, or a table without the column, means `hub`.
- The target file column keeps a plain path, relative to the root of the repository of that row.
- The status column stays last.
- Two actions marked parallel never share a file.
  They also never share a repository, unless the plan gives each one its own parallel checkout.

## Before the execution loop

1. Group the open actions of the coding stage, across every phase of `actions.md`, by repository, then by the parallel mark.
   Keep a test action and the action that makes its test pass in the same group.
   One group is one candidate delegation: one checkout, one scope, a list of action IDs.
2. Keep with you every action that is a gate, that needs a decision not yet taken, or that touches the hub.
3. Write the scope of each group as one to twenty globs that cover its target files and their tests, and nothing wider than needed.
   `*` matches inside one path segment and `**` matches any number of segments.
   No absolute path, no `..`.
4. For each group that changes or deletes a pre-existing file, read that repository's `.reversa/reversa-config.json`.
   When the policy blocks a path, show the owner the snippet to edit in that repository, and keep those actions out of the delegation until the owner opens the path.
5. Ask the authorization question below.
   With a recorded `OD-10` that approves the plan's delegations, show the list and proceed.

### The authorization question

Ask once per phase, in one message:

- one line per proposed delegation: repository ID, checkout, scope, action IDs, and whether it needs a new parallel checkout;
- the isolation that applies to each worker (read-only mode, sandbox, separate checkout, or none);
- the options: execute everything inline; delegate the listed groups; delegate some of them.

Recommend the delegation when the harness or a multi-agent manager can start the worker, and "execute everything inline" otherwise, with the reason in one line.
When the only way is a session that the owner opens by hand, say so in the option.
Start a delegation only after an explicit yes.
A deletion of a pre-existing file needs its own explicit yes, and only then goes into `deletions`.

## Dispatch one delegation

1. The position must not be at a user gate: `checkpoint` it with status `working` first.
2. Call the helper:

```json
{ "op": "delegate-start", "identity": {}, "generation": "<generation>",
  "repository": "web", "checkout": "/abs/checkout", "scope": ["src/cart/**", "test/cart/**"],
  "inputs": [ { "path": "_reversa_forward/004-cart/actions.md", "required": true } ],
  "actions": ["T004", "T005"], "deletions": [] }
```

- `inputs` are hub files, with paths relative to the hub root.
- `deletions` lists tracked files inside the scope that the owner approved for deletion.

3. Read the result: `delegation.id`, `delegation.base` (the base commit), `delegation.inputs` (absolute paths and hashes), and `delegation.wholeRepository`.
   When `wholeRepository` is true, tell the owner that the scope covers the whole repository before you dispatch.
4. On a refusal, act by its code:

| Code | What to do |
|---|---|
| `unregistered_repository`, `repository_unavailable`, `foreign_checkout` | Give the owner the `repo add` command, or fix the checkout path |
| `hub_checkout` | The hub's main checkout is yours: execute inline, or use a parallel checkout of the hub |
| `not_git_repository` | Scoped delegation needs Git: execute inline |
| `dirty_scope` | The scope has uncommitted changes: ask the owner to commit or stash them; never do it alone |
| `version_mismatch` | Ask the owner to run `update` in the satellite |
| `checkout_busy` | Wait for that checkout's delegation, or use a parallel checkout |
| `scope_overlap` | Narrow one of the scopes, or run the two groups in sequence |
| `scope_too_large` | Narrow the scope |
| `delegation_limit` | Wait for a delegation to finish |
| `user_gate` | Step 1 was skipped |
| `missing_input` | Fix the input path |

5. Build the brief: the header `REVERSA-DELEGAÇÃO v2`, then one JSON object.

```json
{ "id": "<delegation.id>", "flow": "forward", "agent": "reversa-coding", "repository": "web", "checkout": "/abs/checkout",
  "scope": ["src/cart/**", "test/cart/**"],
  "actions": [ { "id": "T004", "description": "...", "file": "src/cart/total.js", "acceptance": "..." } ],
  "inputs": [ { "path": "/abs/hub/_reversa_forward/004-cart/roadmap.md", "sha256": "<hash>", "content": null } ],
  "decisions": [ "OD-1: test first", "D-03: ..." ],
  "baseline": { "commit": "<commit>", "created": [] },
  "deletions": [], "commit_allowed": true }
```

- The brief must be complete without the conversation.
- `inputs` in the brief uses the absolute paths and hashes of `delegation.inputs`, not the hub-relative paths of the request.
- `actions` carries the description and the acceptance criteria of each action, copied from `actions.md` and the requirements.
- `decisions` carries every owner decision, stack row, and plan decision that the actions depend on.
- `baseline.commit` is the base commit of the first delegation of this feature into that repository.
  Take it from the first line of this feature's `progress.jsonl` that has that `repository`; for the first delegation, use `delegation.base`.
  `baseline.created` may stay empty: the worker checks the commit.
- When the worker cannot read the hub's files, embed each input under 20,000 bytes in `content`, with its hash.
  A larger input that the worker cannot read blocks the delegation: execute inline.

6. Send the brief once, by the first capability that applies:

- the harness can start another agent in a given folder: start it in the checkout, and give it the full brief even if it inherits context;
- a multi-agent manager is present: follow its own dispatch guide and send the same brief;
- neither: print the brief, ask the owner to paste it into a session opened in the checkout, and to paste the return back.

Tell the worker to read the `reversa-worker` skill of its installation.
Never send the generation to a worker.

7. While delegations are in flight, keep working on your own actions.
   `checkpoint` and `write` stay available while the phase agent is the same; a checkpoint that changes the agent, and `release`, are refused until every delegation is finished or cancelled.
   The position header gains ` · delegations <n> → <repository IDs>` (` · delegações <n> → <IDs>` in a Portuguese installation).

## Finish one delegation

Delegations finish in any order.

1. When the worker returns, call the helper with the return exactly as received:

```json
{ "op": "delegate-finish", "identity": {}, "generation": "<generation>", "id": "<delegation.id>", "stopped": true,
  "result": "REVERSA-RETORNO v2\n{ ... }" }
```

2. The helper compares the checkout with the base commit through Git.
   Trust its lists, not the worker's.
   Read `delegation.status`, `changed`, `deleted`, `violations`, `installer`, `warnings`, `actions`, and `questions`.

| Status | What to do |
|---|---|
| `completed` | Mark each action done in `actions.md` and record it |
| `partial` | Mark each action by the status the worker gave it. `done` is finished, and so is `red` for an action that only writes the failing test. Every other action goes back to your list |
| `blocked` | Ask the owner the returned questions, each with the worker's recommended option; then dispatch again or execute inline |
| `violation` | Nothing is accepted yet: show the list and the menu below |
| `cancelled` | Reopen its actions |

3. On `commit_mismatch`, the return names a commit that the checkout does not have: ask the worker again, or cancel.
4. A `warnings` entry `installer_changed` means someone ran the installer in that checkout during the delegation.
   Show the `installer` list and ask the owner whether to accept or discard the delegation.
5. A `warnings` entry `head_not_descendant` means the checkout's history was rewritten: treat it as a violation.

### The violation menu

Show every path in `violations` with its reason, then:

1. Discard the out-of-scope changes (recommended): after an explicit yes, add a commit in that checkout that restores those paths to the base commit, and accept the rest.
2. Keep them: check the legacy edit policy of that repository for each path, record the wider scope as a decision in the roadmap, and accept the delegation.
3. Discard the whole delegation: after an explicit yes, add a commit in that checkout that restores every changed path to the base commit, and reopen the actions.

Never rewrite history to undo a worker's commit.

### Cancel

When a worker will not return, and the owner confirms that it no longer runs, call `delegate-finish` with `"result": null`.
The actions reopen.
The checkout keeps the worker's partial commits: tell the owner where they are.

## Record the result

- Write one `progress.jsonl` line per action, with the status the worker reported, unchanged: `done`, `red`, `unexpected-green`, `blocked-policy`, `failed`.
- Add to that line `repository`, `delegation` (the ID), `commit` (the verified head), and `base` (the base commit).
- In `legacy-impact.md` and `regression-watch.md`, name the repository of each file.
- Apply nothing from an unverified return.

## Execute a satellite action inline

When you execute an action whose repository is a satellite yourself:

1. Read that repository's instruction file and `.reversa/reversa-config.json`, and apply its policy to every pre-existing file.
2. Write only the files of the action, test first.
3. Commit in that repository and record `repository`, `commit`, and `base` in the `progress.jsonl` line.
   One commit may serve a test action and the action that makes its test pass.
4. When the harness cannot write in that repository, mark the action blocked and report it.

## Parallel work inside one repository

- A parallel checkout is a Git worktree or a clone of a registered repository.
  Create it only after the owner's explicit yes, in a folder next to the repository root, not inside it.
  Say which kind you created and where.
- It starts from a commit.
  Uncommitted changes of the main checkout are not in it: say so before dispatch.
- Pass its root as `checkout`, with the repository's ID.
  The hub can have parallel checkouts too, with the ID `hub`; the hub's main checkout stays yours.
- After a verified finish, integrate the worker's commits into the repository's main checkout by applying them in order.
  When an apply conflicts, stop and report the conflicting paths; never resolve a conflict alone.
  In a satellite, integration is a change to that repository and follows its policy.
- Remove a parallel checkout that you created, after its delegation is accepted or discarded, and after you show the owner what will be removed.

## Recovery

| Situation | What to do |
|---|---|
| You resume and `inspect` lists delegations in flight | After the confirmed transfer, ask for each one: wait (recommended), finish with a pasted return, or cancel |
| You resume and a finished delegation has no line in `progress.jsonl` | Read its verified result in `.reversa/context/delegations/<id>.json` and record it, as in "Record the result" |
| A worker never returns | Cancel, after the owner confirms that it no longer runs |
| `missing_record` at finish | The dispatch record is gone: the delegation can only be cancelled |
| A satellite was moved or removed | Give the owner the `repo add` or `repo remove` command |
| A conflict when integrating a parallel checkout | Stop and report; the owner resolves or discards |
| The return is not valid (`invalid_request`) | Ask the worker for the return again, in the exact format |

A delegation is in flight while its `status` is `dispatched`; `inspect` also lists the finished ones.
A `transfer` moves every scoped delegation in flight to the new owner.
Record the owner's yes to a delegation in the roadmap's decisions, with the delegation ID.
Do not retry an uncertain dispatch before you reconcile it.
