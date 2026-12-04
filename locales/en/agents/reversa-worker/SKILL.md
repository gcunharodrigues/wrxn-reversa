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
   If the harness started you in another folder, first read the instruction file and `.reversa/reversa-config.json` of that checkout, by path.
3. Show the position: `🧭 Reversa › delegação <id> › <agent> › <action>`.
4. Read the skill of the phase that the brief names in `agent`, in the installation of this checkout, and [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md).
   From the phase skill, use only the sections about project patterns and about the execution loop; ignore the steps that write state or ask the owner.
5. Read each entry of `inputs`.
   If `content` is filled, use that text and check the `sha256`.
   If a required entry cannot be read, stop: return `bloqueado` with the reason `input_unreadable`.

## 2. Know what is legacy

A file is legacy when it existed at the commit `baseline.commit`.
A file listed in `baseline.created` was created by this flow and is not legacy.
Apply the legacy edit policy of this repository only to legacy files.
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
Record a pending question with the path and with the snippet of `.reversa/reversa-config.json` that the owner would edit to open that path.
When a decision is missing from the brief, stop at that action and record the question, with the option that you recommend.

## 4. Commit

1. Check with `git status` and with `git log --name-only <baseline.commit>..HEAD` that every change, in every commit of yours, is inside the `scope`.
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

The coordinator checks the result through Git, not through your list.
A change outside the `scope` invalidates the whole delegation.
