# Reversa execution and recovery

## Enter or resume a phase

1. Resolve `reversa/` from the parent directory of the current installed skill. Read this reference and locate its `scripts/session-state.mjs` there. If the helper script or Node.js 18.20.2+ is missing, tell the user the expected path and continue as a single session: skip the helper operations, write files directly, and reread each file right before you write it. Do not fall back to a different skill tree.
   Read sibling skills from the discovered root, whether it contains copies or directory links. Use the physical `realpath` of the selected `SKILL.md` for `position.skill_path`.
2. Identify this session independently. When the harness exposes a native session ID, use it: the optional recovery hook matches on it. A child or subagent session generates its own UUID, never the parent's ID. Otherwise generate a UUID once and keep it in this session's resume context. Use any harness name, for example `claude-code`, `codex`, or `omp`. In a launch that supplies `REVERSA_SESSION_ID`, use it only when the operator set it to the verified native ID. Never copy `active.owner` from disk as proof of identity. If the identity was lost, use the transfer procedure.
3. Inspect the checkout before starting or resuming. If there is another owner, show its position and apply the transfer rules below. Never claim or write when only previewing a route. At the start of authorized work, use `claim` with the resolved flow and position. A standalone phase uses its current session as orchestrator; a phase read by an orchestrator keeps that same owner. A delegated phase has no owner authority.
4. After compaction, a summary, a resume, or uncertain position, reread the position, workflow evidence, and full installed phase instructions. If the skill moved, resolve the same literal phase ID in the current installation. Stop if it is missing or the evidence disagrees about progress or approval. Do not rely on a past `CONTINUAR` as authorization.
5. Run phases inline, one at a time, unless the user explicitly authorized the exact delegation. Treat autonomous mode as inline with its existing gate rules, not as permission to delegate. Confirm that this session still owns the same generation once when you enter or resume a phase, after a delegate returns, and before `release`; the helper also refuses a stale generation on every write. Stop on conflict.

| Flow ID | Evidence to reread before work |
|---|---|
| `discovery` | `.reversa/plan.md`, `phase`, `checkpoints`, and `redator_progress` |
| `forward` | `active-requirements.json`, physical `requirements.md`/`roadmap.md`/`actions.md`, addendum, and `forward-autonomous.json` for a queue |
| `new` | `newproject_progress` and current phase outputs; retain this flow during its internal express Forward sequence |
| `migration` | `<output_folder>/migration/.state.json` and the decision artifacts for the current gate |
| `docs` | `_reversa_docs/.state.json` and verified pages |
| `brainstorm` | `active-ideation.json` and the selected session's artifacts |
| `pricing` | The profile, size, estimate, and other artifacts in the phase's stage detection |
| `refactor` / `debugger` | The selected opportunity or bug record and its pending approval |
| `reconstruction` | `<output_folder>/reconstruction-plan.md` and the prerequisites of the current task |
| `n8n` | Registered source workflows and generated outputs |

When `active` is absent or null, use the evidence above without resetting it. If more than one flow can resume, ask which one. If an output exists without its checkpoint, apply the workflow's existing preserve/reuse rules; do not regenerate it by default.

Show `🧭 Reversa › <flow> › <agent> › <step> (i/n)` when a phase starts, at a user gate, and on resume, not on every response. Omit the count when unavailable. Append ` · waiting for your reply` at a user gate, or ` · delegated <id> → <target>` while delegated. A foreign session says `🧭 Reversa › flow active in another session (<session>)`. A Portuguese installation shows the Portuguese forms ` · aguardando sua resposta`, ` · delegado <id> → <target>`, and `fluxo ativo em outra sessão`; the optional recovery hook always prints ` · aguardando sua resposta`. A delegate says `🧭 Reversa › delegação <id> › <agent> › <step>`, not the owner's header. Do not include approval text, input details, or tokens in the header.

## Ask the owner

Every menu marks the option you recommend and gives the reason in one line.
A blank reply or `ok` accepts the recommended option, and you record it as the owner's answer.
A question with a free answer comes with a proposed answer that the owner confirms the same way.
An approval gate (a plan, a diff, a deletion, a change that needs the legacy edit policy, a migration gate) needs an explicit yes: `ok` counts, a blank reply does not.
This rule applies to every Reversa skill, including a menu whose text shows no recommended option.

## Run the control-state helper

Send one JSON request on standard input to `node "<installed-reversa>/scripts/session-state.mjs" "<absolute-checkout>"`. Use the actual installed path and project root. JSON requests have `op` at the top level. Use this command from the owner session; it is not a tool for a delegate.

```json
{"op":"inspect","identity":{"harness":"omp","session":"<verified-id>"},"paths":[".reversa/state.json",".reversa/plan.md"]}
```

| Operation | Additional fields |
|---|---|
| `inspect` | Optional `identity`, `paths`; returns current `active`, any `resumePosition`, and the SHA-256 of each managed path's exact bytes (`null` if absent) |
| `claim` | `identity`, `position`; returns `generation` for this owner and `stateHash`, or refuses a foreign owner or different flow |
| `checkpoint` | `identity`, `generation`, `position`; update the step and refresh the heartbeat; returns `stateHash` |
| `write` | `identity`, `generation`, `path`, `expectedHash`, `content`, and optional `allowEmpty`; returns the new `sha256` of the path and `stateHash` |
| `release` | `identity`, `generation`, and optional `preservePosition`; clears `active` and returns `stateHash` |
| `transfer` | `identity`, `expectedOwnerRevision`, `confirmed:true`, `priorSessionQuiescent:true`; see transfer rules below; returns `stateHash` |

`position` is `{flow,orchestrator,agent,skill_path,step,step_index,step_total,status}`. The IDs are literal skill directory names. The path is the real installed absolute path of the phase `SKILL.md`. Use `null` for both counts if there is no fixed count. Use `ready`, `working`, or `waiting_user`; only the helper sets `waiting_delegate`. Take `generation` from a successful claim/transfer, or from an inspect that matches the separately authenticated session identity. Do not share the generation with delegates.

For managed JSON paths, pass an object as `content`. For `state.json`, send the changed top-level keys only (do not include `active`); preserve other subfields when updating a nested object. The helper merges `checkpoints` key by key, so send only the changed checkpoint key. Other JSON control files take a complete object. Managed Markdown and TOML take a literal string. Use the inspected hash as `expectedHash`, or `null` when creating. Every mutating call (`claim`, `transfer`, `checkpoint`, `write`, `release`, `delegate-start`, `delegate-finish`) returns `stateHash`: a state write uses the `stateHash` of the previous call as its `expectedHash` and needs no `inspect`. The owner session may flip a checkbox or a status value in `actions.md`, `plan.md`, `bug.md`, and `reconstruction-plan.md` with a direct edit, after it rereads the file. Use `write` to create each of these managed paths and for every other change to it: The `sha256` that `write` returns for a path is the next `expectedHash` for that same path.

Empty or whitespace-only text and empty JSON objects do not replace existing control files unless you send `allowEmpty:true`.
An `invalid_request` response identifies the invalid or missing request field in `field`.
After each successful helper write, commit the shared control file explicitly if the commit tool tracks edits by writer.
Commit `.reversa/state.json` only after release, so a live generation does not enter Git history.

- `.reversa/state.json`, `plan.md`, `config.toml`, `active-requirements.json`, `forward-autonomous.json`, and `active-ideation.json`.
- `_reversa_docs/.state.json` and `_reversa_docs/.config.json`.
- `<output_folder>/migration/.state.json` and `<output_folder>/reconstruction-plan.md`.
- Feature `actions.md` under the configured Forward root or the active feature.
- Bug `bug.md` and refactor opportunity and transformation status records.

Commit validated flow progress first. Checkpoint the next position at a phase boundary and before you wait for the user, not after each action. One checkpoint covers consecutive gates of the same step, and no checkpoint is needed only to return to `working`. For Discovery, record the exact completed plan line and evidence paths in the item checkpoint before marking the plan. If an interruption leaves an unchecked line, repair that mark only when the saved checkpoint identifies it and its files still support completion. Preserve gates and decisions in their existing files. Never write `.reversa/reversa-config.json` through this helper.

If the helper returns `busy`, stop mutation; it will not steal the lock. If it returns `stale_content`, reread the evidence and reconsider the planned update. If ownership or generation changed, report that conflict and stop. If the lock remains after a crash, the operator must first stop every Reversa writer and installer command for this checkout, verify the last saved checkpoint, and remove only `.reversa/session.lock` before retrying. Do not delete state or bypass the lock. This is a coordination protocol for Reversa owner sessions, not a sandbox for unrelated tools or older clients.

## Transfer or end ownership

An ordinary pause at `CONTINUAR` retains ownership. On normal completion or an explicit pause-and-release, save progress and use `release`. Before you suggest a new session or a context reset (for example `/clear`), save progress and use `release`; claim again if the user continues in this session. For a handoff to a different flow, verify the old checkpoint and delegate status, release it, then claim the authorized destination. Stop if another session claims between those operations. A route preview never transfers ownership.

For an installer update, commit the flow artifacts, checkpoint the exact next step, and release with `preservePosition:true`.
Run the installer again after release returns `active:null`.
After the update, read the installed phase skill, this contract, and the authoritative plan, actions, progress, and decision records for the saved step.
Use `inspect` to recover `resumePosition`, resolve the phase skill's current real path, and `claim` the same position.
Use the new generation; never reuse the released one.
If an older helper released without `resumePosition`, recover the step from the committed progress and the owner session's handoff before claiming.

For a foreign owner, display its identity, current step, and last heartbeat. Treat activity within 30 minutes as recent. If the heartbeat is older than 30 minutes or missing, or the user has already said that the earlier session is closed, transfer and tell the user in one line; do not ask again. Only when the heartbeat is recent and the user has not said so, ask the user to confirm the transfer and that the prior writer is stopped or at a safe boundary. Send `transfer` with the `ownerRevision` from inspect as `expectedOwnerRevision`; a new revision requires a new decision. Never interpret `CONTINUAR` as transfer approval.

An in-flight delegate blocks release and transfer. If dispatch ended without a valid return, verify cancellation or termination. The current owner can use `delegate-finish` with `stopped:true,result:null`. For an authorized transfer after confirmed termination, include `stoppedDelegationId` for the exact in-flight attempt. Do not retry an uncertain dispatch before reconciling it.

## Coordinate other repositories and parallel workers

The section below delegates one phase to one checkout of the same project, with an exact file list.
To delegate actions to a registered repository or to a parallel checkout, with a write scope that the helper verifies through Git, follow [`coordination.md`](coordination.md).
That form uses the `REVERSA-DELEGAÇÃO v2` and `REVERSA-RETORNO v2` messages and allows several delegations in flight.
It leaves the position status as you set it; `inspect` shows `waiting_delegate` only when you are `ready` and delegations are in flight.
A recorded `OD-10` that approves the plan's delegations counts as the explicit authorization for them.
The two forms are never in flight together.
A session in a satellite checkout never claims a flow: the helper refuses with `satellite_checkout`.

## Delegate a phase only on request

1. Confirm the exact target, requested capability, phase, authorized inputs, and write scope. Do not dispatch to a different harness by default. Use the strongest isolation the harness offers (read-only mode, sandbox, or separate checkout) and tell the user which one applies. When none exists, delegation is still allowed: the brief limits the write scope, and `delegate-finish` verifies it afterward. Never delegate a destructive action or a change to a pre-existing file without the owner's approval.
2. Resolve known human decisions before dispatch. Keep new questions, destructive action, legacy edits, `[DÚVIDA]`, and interaction-convention (`IC-*`) approvals with the owner. Permit only the input paths authorized for that delegate. The helper does not copy or share data.
3. Right after `delegate-start`, save a listing with the SHA-256 of each file of the checkout, or of the folders the delegate can reach, in `.reversa/context/` or outside the checkout. Ignore `.reversa/state.json` and the listing itself in the comparison: the helper rewrites the state. `delegate-start` is refused at a user gate: first `checkpoint` the position with status `working`. Use `delegate-start` with `identity`, `generation`, `target`, the target's absolute `checkout`, and `inputs`/`outputs` arrays of `{path,required}`. List files, not globs. Do not list the same path as input and output. For an edit, list the file as an output; the helper records its prior hash. The helper verifies required files in both checkouts before returning the dispatch ID. A separate checkout (clone, copy, or worktree) may lack specs that Git ignores; stop on missing paths. No implicit copy, merge, or import.
4. If no second agent is available, say so and continue inline. Otherwise dispatch once with the complete brief. Use the returned phase and file lists; include only already authorized decisions. Native subagents get the full brief even if they inherit context. A review delegate returns findings and does not modify specs. When a multi-agent manager is present, follow its own dispatch guide and send the same brief. Never replace the requested target silently.

A dispatch brief is the header `REVERSA-DELEGAÇÃO v1` followed by one JSON object:

```json
{"id":"D-<uuid>","flow":"discovery","agent":"reversa-writer","skill_path":"<installed absolute SKILL.md>","checkout":"<target root>","inputs":[{"path":"specs/model.md","required":true,"sourceHash":"<sha256>","targetHash":"<sha256>"}],"decisions":[],"outputs":[]}
```

Delegate: read that skill in full; only write the allowed outputs. Never edit control state, choose for the user, or launch another phase. Stop at a decision not in the brief. Return the header `REVERSA-RETORNO v1` followed by one JSON object:

```json
{"id":"D-<uuid>","status":"bloqueado","arquivos_escritos":[],"checkpoint_proposto":{},"perguntas_pendentes":[{"pergunta":"<pending question>","opcoes":["<option>"],"onde_parou":"<step>"}],"lacunas":[],"avisos":[]}
```

Allowed result statuses: `concluido`, `parcial`, `bloqueado`. List actual writes as `{path,sha256}`. Do not mark a result complete with unanswered questions or missing required outputs.

Owner: call `delegate-finish` with `identity`, `generation`, `id`, `stopped:true` when the delegate returned or the user confirms it is no longer running, and the parsed JSON `result`. The helper checks inputs, hashes, the reported outputs and the current attempt; it does not apply the proposed checkpoint and does not detect a new file outside `outputs`, so the listing comparison is mandatory before you accept the result. After `delegate-finish`, compare the checkout with the listing saved before `delegate-start`, and reject or revert any changed or new path outside `outputs`. `git status --porcelain` shows such a path only when the output folders are already committed; an untracked folder hides the files inside it. For a separate checkout, review each accepted artifact. Confirm the current project policy and approvals before `delegate-import` with `identity`, `generation`, `id` and `path`; it refuses a changed source or destination. Import before advancing. Ask the user any returned questions; `CONTINUAR` cannot answer them. Apply only verified partial progress or verified completion. Report a missing, stale, invalid, failed, or blocked result rather than repeating or marking the phase complete.
