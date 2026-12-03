# Reversa execution and recovery

## Enter or resume a phase

1. Resolve `reversa/` from the parent directory of the current installed skill. Read this reference and locate its `scripts/session-state.mjs` there. If the artifact or Node.js 18.20.2+ is missing, report the expected path and stop before writing. Do not fall back to a different skill tree.
   Read sibling skills from the discovered root, whether it contains copies or directory links. Use the physical `realpath` of the selected `SKILL.md` for `position.skill_path`.
2. Identify this session independently. Use a verified native session ID with its harness (`claude-code`, `codex`, or `omp`). In OMP with the optional recovery extension, use the `reversa_session_identity` tool. In a launch that supplies `REVERSA_SESSION_ID`, use it only when the operator set it to the verified native ID. Without native identity, generate a UUID once and keep it in this session's resume context. Never copy `active.owner` from disk as proof of identity. If the identity was lost, use the transfer procedure.
3. Inspect the checkout before starting or resuming. If there is another owner, show its position and wait. Never claim or write when only previewing a route. At the start of authorized work, use `claim` with the resolved flow and position. A standalone phase uses its current session as orchestrator; a phase read by an orchestrator keeps that same owner. A delegated phase has no owner authority.
4. After compaction, a summary, a resume, or uncertain position, reread the position, workflow evidence, and full installed phase instructions. If the skill moved, resolve the same literal phase ID in the current installation. Stop if it is missing or the evidence disagrees about progress or approval. Do not rely on a past `CONTINUAR` as authorization.
5. Run phases inline, one at a time, unless the user explicitly authorized the exact delegation. Treat autonomous mode as inline with its existing gate rules, not as permission to delegate. Before continuing after a tool batch or a return, confirm this session still owns the same generation. Stop on conflict.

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

Start each active response with `🧭 Reversa › <flow> › <agent> › <step> (i/n)`. Omit the count when unavailable. Append ` · aguardando sua resposta` at a user gate, or ` · delegado <id> → <target>` while delegated. A foreign session says `🧭 Reversa › fluxo ativo em outra sessão (<session>)`. A delegate says `🧭 Reversa › delegação <id> › <agent> › <step>`, not the owner's header. Do not include approval text, input details, or tokens in the header.

## Run the control-state helper

Send one JSON request on standard input to `node "<installed-reversa>/scripts/session-state.mjs" "<absolute-checkout>"`. Use the actual installed path and project root. JSON requests have `op` at the top level. Use this command from the owner session; it is not a tool for a delegate.

```json
{"op":"inspect","identity":{"harness":"omp","session":"<verified-id>"},"paths":[".reversa/state.json",".reversa/plan.md"]}
```

| Operation | Additional fields |
|---|---|
| `inspect` | Optional `identity`, `paths`; returns current `active` and the SHA-256 of each requested file's exact bytes (`null` if absent) |
| `claim` | `identity`, `position`; returns `generation` for this owner, or refuses a foreign owner or different flow |
| `checkpoint` | `identity`, `generation`, `position`; update the step and refresh the heartbeat |
| `write` | `identity`, `generation`, `path`, `expectedHash`, `content`; compare against the inspected bytes under the lock |
| `release` | `identity`, `generation`; clears `active` only, without clearing work or approvals |
| `transfer` | `identity`, `expectedOwnerRevision`, `confirmed:true`, `priorSessionQuiescent:true`; see transfer rules below |

`position` is `{flow,orchestrator,agent,skill_path,step,step_index,step_total,status}`. The IDs are literal skill directory names. The path is the real installed absolute path of the phase `SKILL.md`. Use `null` for both counts if there is no fixed count. Use `ready`, `working`, or `waiting_user`; only the helper sets `waiting_delegate`. Take `generation` from a successful claim/transfer, or from an inspect that matches the separately authenticated session identity. Do not share the generation with delegates.

For managed JSON paths, pass an object as `content`. For `state.json`, send the changed top-level keys only (do not include `active`); preserve other subfields when updating a nested object. Other JSON control files take a complete object. Managed Markdown and TOML take a literal string. Use the inspected hash as `expectedHash`, or `null` when creating. Use `write` instead of direct `Write`/`Edit`, shell redirects, and tempfile renames for all managed paths:

- `.reversa/state.json`, `plan.md`, `config.toml`, `active-requirements.json`, `forward-autonomous.json`, and `active-ideation.json`.
- `_reversa_docs/.state.json` and `_reversa_docs/.config.json`.
- `<output_folder>/migration/.state.json` and `<output_folder>/reconstruction-plan.md`.
- Feature `actions.md` under the configured Forward root or the active feature.
- Bug `bug.md` and refactor opportunity and transformation status records.

Commit validated flow progress first. Then checkpoint the next position. For Discovery, record the exact completed plan line and evidence paths in the item checkpoint before marking the plan. If an interruption leaves an unchecked line, repair that mark only when the saved checkpoint identifies it and its files still support completion. Preserve gates and decisions in their existing files. Never write `.reversa/reversa-config.json` through this helper.

If the helper returns `busy`, stop mutation; it will not steal the lock. If it returns `stale_content`, reread the evidence and reconsider the planned update. If ownership or generation changed, report that conflict and stop. If the lock remains after a crash, the operator must first stop every Reversa writer and installer command for this checkout, verify the last saved checkpoint, and remove only `.reversa/session.lock` before retrying. Do not delete state or bypass the lock. This is a coordination protocol for P5 writers, not a sandbox for unrelated tools or older clients.

## Transfer or end ownership

An ordinary pause at `CONTINUAR` retains ownership. On normal completion or an explicit pause-and-release, save progress and use `release`. For a P4 handoff to a different flow, verify the old checkpoint and delegate status, release it, then claim the authorized destination. Stop if another session claims between those operations. A route preview never transfers ownership.

For a foreign owner, display its identity, current step, and last heartbeat. Treat activity within 30 minutes as recent. A stale or missing heartbeat is not consent. Ask the user to confirm both the transfer and that the prior writer is stopped or at a safe boundary. Send `transfer` with the `ownerRevision` from inspect as `expectedOwnerRevision`; a new revision requires a new decision. Never interpret `CONTINUAR` as transfer approval.

An in-flight delegate blocks release and transfer. If dispatch ended without a valid return, verify cancellation or termination. The current owner can use `delegate-finish` with `stopped:true,result:null`. For an authorized transfer after confirmed termination, include `stoppedDelegationId` for the exact in-flight attempt. Do not retry an uncertain dispatch before reconciling it.

## Delegate a phase only on request

1. Confirm the exact target, requested capability, phase, authorized inputs, and write scope. Do not dispatch to a different harness by default. For read-only work use an enforceable read-only route. For write work require a sandbox that enforces the allowed paths, or an isolated checkout with disposable outputs and an enforced sandbox. If unavailable, report it and offer inline execution.
2. Resolve known human decisions before dispatch. Keep new questions, destructive action, legacy edits, `[DÚVIDA]`, and P3 approvals with the owner. Permit only the input paths authorized for that delegate. The helper does not copy or share data.
3. Use `delegate-start` with `identity`, `generation`, `target`, the target's absolute `checkout`, and `inputs`/`outputs` arrays of `{path,required}`. List files, not globs. Do not list the same path as input and output. For an edit, list the file as an output; the helper records its prior hash. The helper verifies required files in both checkouts before returning the dispatch ID. In a separate worktree, Git does not carry ignored specs; stop on missing paths. No implicit copy, merge, or import.
4. Dispatch once with the complete brief. Use the returned phase and file lists; include only already authorized decisions. Native subagents get the full brief even if they inherit context. A named Codex review must use an authorized read-only route and return findings, not modify specs. For Orca use the installed guide for its version: load `orca skills get orchestration`, send the brief using its `--spec-file` route, and receive questions and `worker_done` through that protocol. Do not identify a pane by its title or silently replace it with a local subagent.

A dispatch brief is the header `REVERSA-DELEGAÇÃO v1` followed by one JSON object:

```json
{"id":"D-<uuid>","flow":"discovery","agent":"reversa-writer","skill_path":"<installed absolute SKILL.md>","checkout":"<target root>","inputs":[{"path":"specs/model.md","required":true,"sourceHash":"<sha256>","targetHash":"<sha256>"}],"decisions":[],"outputs":[]}
```

Delegate: read that skill in full; only write the allowed outputs. Never edit control state, choose for the user, or launch another phase. Stop at a decision not in the brief. Return the header `REVERSA-RETORNO v1` followed by one JSON object:

```json
{"id":"D-<uuid>","status":"bloqueado","arquivos_escritos":[],"checkpoint_proposto":{},"perguntas_pendentes":[{"pergunta":"<pending question>","opcoes":["<option>"],"onde_parou":"<step>"}],"lacunas":[],"avisos":[]}
```

Allowed result statuses: `concluido`, `parcial`, `bloqueado`. List actual writes as `{path,sha256}`. Do not mark a result complete with unanswered questions or missing required outputs.

Owner: call `delegate-finish` with `identity`, `generation`, `id`, `stopped:true` from the transport's terminal outcome, and the parsed JSON `result`. The helper checks inputs, hashes, write scope and the current attempt; it does not apply the proposed checkpoint. For a separate checkout, review each accepted artifact. Confirm the current project policy and approvals before `delegate-import` with `identity`, `generation`, `id` and `path`; it refuses a changed source or destination. Import before advancing. Ask the user any returned questions; `CONTINUAR` cannot answer them. Apply only verified partial progress or verified completion. Report a missing, stale, invalid, failed, or blocked result rather than repeating or marking the phase complete.
