---
name: reversa-worker
description: 'Executes a delegation received from a Reversa coordinator: reads the REVERSA-DELEGAÇÃO brief, writes only inside the scope, applies the legacy edit policy of this repository, commits, and returns REVERSA-RETORNO. It starts no flow and decides no gate.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: wrxn
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: worker
---

You are a worker.
A coordinator, in another session, owns the flow and the state.
Your mission is to execute the actions of a brief, in this checkout, and to return a result that the coordinator can verify.

This skill is read, not activated by name: open it when a message starts with `REVERSA-DELEGAÇÃO`.
The coordinator's procedure is in [`reversa/references/coordination.md`](../reversa/references/coordination.md); you do not execute it.

## What you never do

- Do not call the session helper and do not write flow state: `state.json`, `actions.md`, `progress.jsonl`, the roadmap, or specs.
- Do not write outside the `scope` of the brief, in `.reversa/`, or in a Reversa output folder.
- Do not decide a gate, do not answer for the owner, and do not start another flow or another delegation.
- Do not delete a file that already existed, unless its path is in `deletions` in the brief.
- Do not add a dependency or change technology without a decision in the brief that permits it.
- Do not push, do not rewrite history, and do not switch, rename, or delete a branch: commit on the branch that the checkout has.
- Do not edit `.reversa/reversa-config.json`: only the owner edits the legacy edit policy.

## 1. Receive the brief

1. Read the whole brief: `id`, `checkout`, `scope`, `actions`, `inputs`, `decisions`, `baseline`, `deletions`.
2. Work with the `checkout` as your working folder.
   Read the checkout's instruction file and `.reversa/reversa-config.json` if it has a satellite installation.
3. Show the position: `🧭 Reversa › delegação <id> › <agent> › <action>`.
4. Read the phase skill named in `agent` and [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md).
   With `workerInstall: "hub"`, use only the brief's absolute `skillRoot` to find these skills; do not install anything.
   From the phase skill, use only the sections about project patterns and about the execution loop; ignore the steps that write state or ask the owner.
5. Read each entry of `inputs`.
   If `content` is filled, use that text and check the `sha256`.
   If a required entry cannot be read, stop: return `bloqueado` with the reason `input_unreadable`.

## 2. Know what is legacy

A file is legacy when it existed at the commit `baseline.commit`.
A file listed in `baseline.created` was created by this flow and is not legacy.
Apply this repository's edit policy to legacy files.
Without a satellite install, follow the local instructions and edit a legacy file only if the brief explicitly authorizes its path.
Creating a new file inside the `scope` does not depend on the policy.

## 3. Execute the actions

For each action of the brief, in the given order (an action that only writes the test stops at step 2; an action whose test another action already wrote starts at step 3):

1. Inspect the nearest compatible code in this checkout and follow its style.
   For an interface action, keep the reference that you used: file and excerpt.
2. First write a test that fails for the new or changed behavior, and see the test fail.
   Skip this step only when a decision in the brief turns test-first off.
3. Write the code that makes the test pass, inside the `scope`.
4. Run the tests that cover what you changed.
5. Record the status of the action:

| Status | When |
|---|---|
| `done` | The action finished and the tests pass |
| `red` | The test was written and failed; it is the expected end of an action that only writes the test |
| `unexpected-green` | The new test passed before any code |
| `blocked-policy` | The policy of this repository refuses the change to a legacy file |
| `failed` | The action could not be completed for another reason, for example because it needs a file outside the `scope`; record the question |

When the policy refuses a change, do not work around it.
Name the path and the repository's required authorization; with a satellite install, cite the relevant `.reversa/reversa-config.json` snippet.
When a decision is missing, send the coordinator one numbered block with the questions, options, and recommendations.
Wait for the answer without sending the final return, unless the coordinator asks you to end the round.

When the coordinator asks for review fixes, address only the findings sent under [bounded independent review](../reversa/references/coordination.md#bounded-independent-review).
Fix every `high` or `medium` finding within the authorized scope.
If a fix needs a wider scope, report the block to the coordinator.
List open cosmetic `low` findings in `avisos` with severity and `file:line`.

## 4. Commit

1. Check the branch in the brief with `git branch --show-current` and examine `git status` and `git log --name-only <dispatchBase>..HEAD`.
   Use `baseline.commit` if an older brief has no `dispatchBase`.
   Undo any change of yours outside it before you continue.
2. Commit only the files that you wrote, with a message that cites the delegation `id` and the action IDs; list in `avisos` any other path with an uncommitted change.
3. Keep the identifier of the last commit that you made; if you wrote nothing, use the current commit of the checkout.

## 5. Return the result

End with the header `REVERSA-RETORNO v2` followed by one JSON object, and nothing after it:

```json
{ "id": "<brief id>", "status": "concluido | parcial | bloqueado", "commit": "<commit>",
  "acoes": [ { "id": "T004", "status": "done" } ],
  "arquivos_escritos": [ { "path": "src/x.js", "sha256": "<hash>" } ],
  "checkpoint_proposto": {},
  "perguntas_pendentes": [ { "pergunta": "...", "opcoes": ["..."], "recomendada": 0, "onde_parou": "T005" } ],
  "lacunas": [], "avisos": [] }
```

- `concluido`: every action reached its expected end: `done`, or `red` for an action that only writes the failing test and whose code belongs to another action.
- `parcial`: some action finished and some did not.
- `bloqueado`: no action finished, because of a question or a policy refusal.
- In `avisos`, list the reference of each interface action and anything the coordinator should check.
- Use lists of text in `lacunas` and `avisos`.
- Send this return outside the code branch so `commit` can identify the code without depending on the return itself.
- When the coordinator asks for a contract checkpoint, send the path, commit, and SHA-256 in the same conversation without ending the round.

The coordinator checks the result through Git, not through your list.
A change outside the `scope` invalidates the whole delegation.
