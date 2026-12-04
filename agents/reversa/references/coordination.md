# Coordination across repositories and workers

This reference applies when the project has `.reversa/repositories.json`, or when the owner asks for parallel workers.
Without either, ignore it: the flow runs inline in one repository, as always.
It extends the execution contract in [`modo-de-execucao.md`](modo-de-execucao.md), which still applies in full.
A worker follows the `reversa-worker` skill, not this file.
The helper's scoped dispatch requires a registered, same-version satellite install for a code repository, or a parallel checkout of the hub.
Do not install a satellite in a code-only repository unless the owner explicitly approves adding its files.
For code-only repositories, use "External workers without an install" below.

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
| `reversa-to-do` | Add the `Repositório` column (`Repository` in an English installation) before the target file column, and fill it for every action. This adds one column to the list in the phase skill and in the template. See "The actions table" |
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
  They also never share a repository, unless the plan gives a parallel checkout to every group but one; one group may use the main checkout.
- A file that two parallel actions both need goes into a later, sequential action.

## Before the execution loop

1. Group the open actions of the coding stage, across every phase of `actions.md`, by repository, then by the parallel mark.
   Keep a test action and the action that makes its test pass in the same group.
   One group is one candidate delegation: one checkout, one scope, a list of action IDs.
2. Keep with you every action that is a gate, that needs a decision not yet taken, that touches the hub, or that depends on an action of another group.
3. Write the scope of each group as one to twenty globs that cover its target files and their tests, and nothing wider than needed.
   A scope always includes the test path of its actions.
   Scopes of delegations in one repository must not overlap, in any checkout.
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
- The helper does not require an input to be tracked in Git.
  Declare each permitted file from a gitignored reference folder separately; do not pass a directory.

3. Read the result: `delegation.id`, `delegation.base` (the base commit), `delegation.inputs` (absolute paths and hashes), and `delegation.wholeRepository`.
   When `wholeRepository` is true, tell the owner that the scope covers the whole repository before you dispatch.
4. On a refusal, act by its code:

| Code | What to do |
|---|---|
| `unregistered_repository`, `repository_unavailable`, `foreign_checkout` | Give the owner the `repo add` command, or fix the checkout path. For a parallel checkout, create it first |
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
  "branch": "feature/cart", "dispatchBase": "<delegation.base>", "scope": ["src/cart/**", "test/cart/**"],
  "actions": [ { "id": "T004", "description": "...", "file": "src/cart/total.js", "acceptance": "..." } ],
  "inputs": [ { "path": "/abs/hub/_reversa_forward/004-cart/roadmap.md", "required": true, "sha256": "<hash>", "content": null } ],
  "decisions": [ "OD-1: test first", "D-03: ..." ],
  "baseline": { "commit": "<commit>", "created": [] },
  "deletions": [] }
```

- The brief must be complete without the conversation.
- `inputs` in the brief uses the absolute paths and hashes of `delegation.inputs`, not the hub-relative paths of the request.
- `actions` carries the description and the acceptance criteria of each action, copied from `actions.md` and the requirements.
- `decisions` carries every owner decision, stack row, and plan decision that the actions depend on.
- Write the descriptions in the language of the hub; the worker answers in the language of the brief.
- `baseline.commit` is the base commit of the first delegation of this feature into that repository.
  Take it from the first line of this feature's `progress.jsonl` that has that `repository`; for the first delegation, use `delegation.base`.
  `baseline.created` may stay empty: the worker checks the commit.
- `dispatchBase` is `delegation.base`; review and fix rounds start at a new dispatch base.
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
8. When a worker needs a decision, receive its numbered question block without marking the delegation finished.
   Resolve or escalate the questions, then reply to that worker once before it continues.
9. When a worker commits a contract that another worker needs, verify its path and hash at the named commit before relaying it.
   Record the commit and hash in the hub.
   For a new helper-tracked consumer delegation, snapshot a copy of the contract in the hub as a declared input.
   A running delegation's input snapshot is immutable; relay the verified contract as an explicit additional instruction and record the handoff separately.

## Finish one delegation

Delegations finish in any order.

1. When the worker returns, call the helper with the return exactly as received:

```json
{ "op": "delegate-finish", "identity": {}, "generation": "<generation>", "id": "<delegation.id>", "stopped": true,
  "result": "REVERSA-RETORNO v2\n{ ... }" }
```

2. The helper compares the checkout with the base commit through Git.
   Trust its lists, not the worker's.
   Read `delegation.status`, `head`, `changed`, `deleted`, `violations`, `accepted`, `installer`, `warnings`, `actions`, `questions`, `gaps`, and `workerWarnings`.

| Status | What to do |
|---|---|
| `completed` | Record the verified results; wait for independent review and integration before marking actions done |
| `partial` | Record verified results and gaps; reopen unfinished actions and apply the same review and integration gate to finished actions |
| `blocked` | Dispatch again or execute inline, after the questions are answered |
| `violation` | Nothing is accepted yet: show the list and the menu below |
| `cancelled` | Reopen its actions |

3. With any status, ask the owner each entry of `questions`, with the worker's recommended option.
4. On `commit_mismatch`, the return names a commit that is not the head of the checkout (on a second finish: not in the history of the head): ask the worker again, or cancel.
   On `invalid_request`, the return is malformed or the delegation is already finished: check `inspect` before you ask the worker again.
5. A `warnings` entry `input_changed` on a hub file that you edited yourself during the flight is expected; on any other file, tell the owner that the worker may have used a stale input.
6. A `warnings` entry `file_list_mismatch` only says that the worker's own list differs from what Git shows: Git decides.

### The violation menu

A delegation with the status `violation` stays open: its checkout takes no new delegation and `release` is refused with `pending_delegation` until you resolve it.
Show every path in `violations` with its reason, then:

1. Discard those changes (recommended): after an explicit yes, add a commit in that checkout that restores those paths to the base commit.
   When a path already equals the base commit at the head, add no commit.
   Then call `delegate-finish` again with the same `id`, the same return, and `"accepted": ["<path>", ...]` for the restored paths: the commits of the worker still touch them, so the helper needs the owner's decision on record.
   The helper verifies again and gives the final status.
2. Keep them: check the legacy edit policy of that repository for each path and record the wider scope as a decision in the roadmap.
   The helper does not check the policy: when it does not cover a kept path, show the owner the snippet to edit in that repository and wait.
   Do not offer this option for `installer_changed` on a skill file that the worker edited: the installation would differ from its bundle.
   Then call `delegate-finish` again with the same `id`, the same return, and `"accepted": ["<path>", ...]` for the paths that the owner keeps.
3. Discard the whole delegation: after an explicit yes, add a commit in that checkout that restores every changed path to the base commit, call `delegate-finish` with `"result": null`, and reopen the actions.

| Reason | Meaning |
|---|---|
| `outside_scope` | A path outside the scope changed, in the final state or in any commit since the base |
| `unapproved_deletion` | A pre-existing file was deleted without being in `deletions` |
| `not_a_file` | A link or another non-file appeared inside the scope |
| `installer_changed` | A file that the installer owns changed: someone ran the installer, or the worker edited a skill |
| `policy_file` | The repository's legacy edit policy file changed: only the owner may keep this |
| `reverted_outside_scope` | Uncommitted work that existed outside the scope before dispatch was undone |
| `history_rewritten` | The head no longer descends from the base commit: only option 3 applies |
| `hidden_from_git` | A file was marked so that Git ignores its changes |
| `too_many_changes` | The change set is over the size limits: only option 3 applies |

A warning `unmatched_acceptance` names an accepted path that matched no violation: check the path.

A restore to the base commit returns a file to its state before the flow, so the legacy edit policy does not block it; it still needs the owner's explicit yes.
Never rewrite history to undo a worker's commit.
Record the head after the last verification as the `commit` of the actions.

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
2. Write only the files of the action.
   Run the planned test of the action first; write no test file that the plan does not list.
3. Commit in that repository and record `repository`, `commit`, and `base` (the head of that repository before your commit) in the `progress.jsonl` line.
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
- Use a new branch for a worktree, named after the feature and the action IDs of the group, and tell the owner its name.
  Commits made in the main checkout after the parallel checkout was created are not in it.
  A parallel checkout serves the delegations of one group until integration.
  If the target head is an ancestor of the independently approved head and no discarded violation is in that history, request approval to fast-forward.
  Otherwise, after a verified finish and authorization, apply the approved commits in order.
  When an apply conflicts, stop and report the conflicting paths; never resolve a conflict alone.
  When the delegation had a discarded violation, do not apply its commits as they are: apply the net change of its scope paths as one commit, and say so.
  Mark an action of a parallel checkout done only after its commits apply to the main checkout, and add `integrated` (the head of the main checkout after the last applied commit) to its `progress.jsonl` line.
  When the owner discards a conflicting commit, skip it, keep its action open, and append a corrected `progress.jsonl` line.
  In a satellite, integration is a change to that repository and follows its policy.
- Remove a parallel checkout that you created, after its delegation is accepted or discarded, and after you show the owner what will be removed.
  Keep its branch until the owner confirms that it can go.

After a round settles, use the same clean checkout and branch for a new scoped fix delegation if needed.
Never mark an action done before independent review clears the delivery and integration succeeds.

## Bounded independent review

Give a read-only reviewer subagent the exact delivered commit and a brief for one initial review.
For manual delegation, let the owner relay the same exact-commit brief to a separate read-only reviewer session and relay its findings back.
Use that route for targeted rechecks as well.
If no independent reviewer is available, leave the delivery awaiting review.
Do not substitute the author's review or mark the actions done.
Do not open a second write delegation on its checkout.
The reviewer returns findings with a severity (`high`, `medium`, or `low`) and `file:line`.
The author fixes every reported high and medium finding within the authorized scope.
Low cosmetic findings may pass; record them in the delivery return.
On re-review, give the reviewer the new head and only the findings it reported; do not ask it to search for new problems.
A finding stays open if the fix is missing, incomplete, or breaks the same behavior.
The reviewer returns only the findings still open.
Repeat the fix and targeted recheck until all reported high and medium findings are closed.
When they are closed, the review passes; follow the applicable integration gate.

## External workers without an install

The coordinator keeps the hub flow inline and manages such workers outside `delegate-start`.
Ask for approval of the exact repository, checkout, branch, base commit, actions, path globs, inputs, and review gate.
Send the worker the repository's instructions and the absolute path of the hub's installed `reversa-worker/SKILL.md`.
Set the brief's `workerInstall` to `hub` and `skillRoot` to the absolute path of the hub's installed skills directory.
Use the repository's own written edit policy; never infer authority to edit a pre-existing file from a scope.
Provide the same scoped v2 brief and require its v2 return by message or in the hub, not in the code branch.
For each return, confirm checkout, branch, base ancestry, head, clean worktree, and the paths in every commit since the dispatch base before trusting any summary.
Compare the returned paths and hashes to Git and apply [bounded independent review](#bounded-independent-review) to the integration candidate.
Treat the external worker IDs and verification records as hub artifacts, not as helper delegation state.

## Migrate during coding

Do not convert a live v1 brief or redispatch an open worker.
Record each attempt, its checkout, branch, base, authorizations, and return or cancellation in the hub.
Finish and reconcile helper-tracked attempts before release.
While external workers keep working in separate checkouts, pause all hub writes and continue to use their original return format.
Follow the update and resume procedure in [`modo-de-execucao.md`](modo-de-execucao.md).
Use v2 for new work only, with helper tracking for eligible checkouts and the external procedure for code-only repositories.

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
When the roadmap is an input of a delegation in flight, that edit gives an expected `input_changed` warning at finish.
Do not retry an uncertain dispatch before you reconcile it.
