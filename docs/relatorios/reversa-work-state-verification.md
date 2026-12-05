# Work-state verification: global runtime and Reversa adapter

## Owner decisions 2026-12-05

- Use a single global runner and a Reversa adapter.
  Start Stop verification in observe mode.
  After separate approval, allow one corrective continuation only on a proven contradiction.
- Implement the Reversa adapter in this repository before integrating it with the global runner.

The existing `agents-dispatch` is the intended integration point for Claude Code and Codex.
Keep `context_watch`, `compact-restore`, and ai-memory registrations unchanged during adapter delivery.
Treat OMP integration into the global runner as a separate decision.

The evidence below describes the design-only pass, before this report was saved.

## Decision

[PROPOSAL] Use one trusted, user-level hook runner, one authoritative work-state helper per task, and one advisory-to-enforcing rollout.
Ship the Reversa project hooks as opt-in for users without the global runner.
Do not change settings, trust, or a running session as part of this design.

```mermaid
flowchart LR
    E[Native harness event] --> R[Single hook runner]
    R --> A[Selected adapter]
    A --> S[Authoritative state and evidence]
    R --> C[Coordinator]
    C --> W[Worker evidence]
    C --> V[Independent read-only review]
    V --> O[Owner gates]
```

## 1. Reversa: verify the position and make activation reversible

[EVIDENCE] `reanchor.mjs` derives its hint from `state.json#active` and the native owner identity.
`reanchor-omp.mjs` calls the same reader and queues context after compaction.
Neither compares artifacts or writes a checkpoint.
`session-state.mjs` already issues generations and heartbeats, enforces ownership, and checks expected hashes on managed writes.
`reversa-coding/SKILL.md` updates `actions.md` and `progress.jsonl` separately, so persistent artifacts can advance while the saved position does not.
A sandbox replay confirmed that the shipped hook reprints T042 when T042 is already checked and T045 remains open.
The activation lifecycle test did not reach a valid baseline because the temporary test-patch renderer produced invalid JavaScript.

[PROPOSAL] At the start of a work block, record the active feature and action or milestone as structured identifiers through the existing helper.
Reconcile after a verified block, before a human gate, and before an intentional pause, handoff, or release.
Do not checkpoint after every tool call or derive ownership from an old heartbeat.
Treat a checked action named by a `working` checkpoint in the same feature as a candidate contradiction at turn end.
A checkpoint waiting for approval of that completed action is valid and must not trigger a corrective turn.

[PROPOSAL] On fresh install, offer separate choices for Claude Code, Codex, and OMP recovery hooks, all initially off.
Expose `hooks enable`, `hooks disable`, and `hooks status` for installed engines.
Keep Claude Code's legacy edit policy hook separate.
For upgrades and newly added engines, preserve the current choice and show the activation command; do not turn hooks on silently.
Use `.claude/settings.local.json`, `.codex/hooks.json`, and a managed `.js` entry in `.omp/extensions/`.
Local engine configuration must not be mistaken for Codex trust or for an extension that actually ran.
Use the checkout idle guard for mutations, merge only owned entries, and refuse unsafe paths or invalid configuration without overwriting them.
Keep a receipt for exact entries or owned files, not ownership of mixed settings files.
On uninstall, remove owned registrations before deleting scripts; preserve edited or ambiguous registrations and report any reference that needs manual cleanup.
Never restore active registrations automatically from an uninstall backup.

## 2. Derived progress and Stop-time checks

[PROPOSAL] Separate three facts: verified completed work, the next eligible action, and the action the owner chose to work on.
Only the first is fully derivable from artifacts; the next eligible action can be derived when scope and dependencies select a unique result.
The actual in-flight substep, a human decision, and ownership cannot be reconstructed from a checkbox, a commit, or the last log row.

| Evidence | Rule |
|---|---|
| `actions.md` | Use the matching active feature, action IDs, dependencies, and final status cells. An explicit range or authorized parallel work can make several actions eligible. |
| `progress.jsonl` | Use helper-issued sequence and bound evidence for new records. Read legacy logs in append order as advisory evidence, not as chronological truth. |
| Git | Verify explicit invariants such as a reported commit exists, is reachable from the declared ref, and matches the reviewed scope. Never infer workflow position from HEAD, commit order, or commit time alone. |
| Control state | Derive the candidate position in a read-only snapshot. Keep current owner, generation, phase, selected action, pending gates, and timestamps writable only through the owning helper. |

For the reported case, T042 checked while `working` still names T042 is a strong signal once the feature and owner match.
T045 step 16 from hand-edited, out-of-order log content is not proof of the exact resume point.
Keep historical logs intact; add a verifier-managed event sequence for new writes rather than sorting timestamps or rewriting history.
Issue sequence, timestamp, and evidence references under the same lock as the state transition.
If legacy files remain separate, record the verified hashes and revision in the checkpoint instead of pretending the file writes are atomic.

The verifier emits `pass`, `contradiction`, or `unknown`, with a bounded reason code and a local evidence reference.
It checks the real checkout, native session, owner generation, and current state revision; it never copies identity from the saved owner into the event.
Read only bounded, allowed paths without following unsafe links.
If ownership changes, artifacts race, a file is ambiguous, or the check times out, report `unknown` and do not authorize closure or force a continuation.
A valid pause, failed test with evidence, pending owner decision, or recorded stopped worker is not itself a contradiction.

Start in observe mode.
In opt-in enforcement, request at most one corrective continuation per original turn and contradiction fingerprint.
Honor the harness re-entry flag, do not request another continuation on a changed retry ID, and let operator interruption prevail.
The remediation prompt comes from a fixed trusted template: reread evidence and checkpoint through the helper, or report the unresolved conflict.
It does not authorize new work, edit artifacts, dispatch workers, or approve gates.
If the conflict remains, show `verification unresolved` and allow the operator to stop; the verifier must not claim completion.

| Stop policy | Effect | Risk | Reversibility |
|---|---|---|---|
| Reminder only | Adds recovery context but does not test claimed consistency. | Stale state can pass unnoticed. | Turn off the hint. |
| **Recommended: observe, then block once on proof** | Detects contradictions in every supported main session and requests one repair pass when enabled. | False positives or latency on incomplete evidence; `unknown` does not block. | Switch to observe or remove the owned registration. |
| Block on uncertainty or until clean | Prevents normal completion while evidence is missing. | Continuation loops, cost, and inability to pause legitimately. | Interrupt or disable the hook; no durable state repair is implied. |
| Rewrite from artifacts | Automatically moves the cursor. | Can skip gates, corrupt ownership, or assign a false substep. | Recovery needs trusted prior state; reject this option. |

## 3. Keep the four authorities separate

| Authority | What it proves | What it must not do |
|---|---|---|
| Hook verifies coordinator | Current owner, consistent saved checkpoint, evidence captured, and correct pending status. | Approve an outcome, infer implementation quality, or take over state. |
| Coordinator verifies workers | Check exact dispatch, checkout, base and returned commits, authorized write scope, input/output hashes, and evidence from targeted checks. | Treat a worker return as approval or declare an unverifiable worker stopped. |
| Independent read-only reviewer verifies quality | Review the exact proposed integration diff and evidence against acceptance criteria. Verify only reported findings on a targeted recheck. | Change the patch, release it, or sign for the owner. |
| Owner controls gates | Approves the exact plan, scope, delegation, provider trust, merge, push, or release when applicable. | No hook, coordinator, or reviewer may simulate this approval. |

## 4. Global layer and collision rule

[PROPOSAL] Install a trusted user-level dispatcher only with owner approval.
Keep its core harness-neutral: identity, work records, stage transitions, evidence checks, and bounded hook output.
A Reversa adapter understands Reversa artifacts and calls the existing helper for owner-initiated changes.
Load only adapters from trusted user-level installations; do not execute a program discovered in a repository to decide whether that repository is trusted.

Select one authority by task, not by the mere presence of `.reversa/`.
When the native identity owns a Reversa flow, use its state and record no duplicate generic progress.
For ordinary work without an owned Reversa flow, use a generic record only after it is explicitly started.
A foreign Reversa owner stays foreign; generic tracking cannot modify or substitute for its flow.
When moving a task between adapters, checkpoint and release the old authority before claiming the new one.
Keep only a pointer and a reconciliation receipt in the old record.

Use one renderer and one Stop decision per native event for this verifier family.
In global mode, project hook wrappers for this family become passive only if an owner-approved, versioned configuration designates the global runner for that harness.
In standalone mode, the Reversa runner owns those events for the project.
Do not infer that another hook is active from which one runs first, the existence of a file, or a process-local variable.
Migrate older registrations explicitly because older wrappers cannot honor the selector.
If the chosen runner cannot be verified, surface that registration problem and require an explicit switch rather than silently starting two Stop hooks.
Leave unrelated hooks untouched; Codex documents that another Stop hook's `continue: false` overrides continuation requests.

| Placement | Effect | Risk | Reversibility |
|---|---|---|---|
| Project-only | Easiest Reversa activation and no global setting. | No verifier in unrelated repositories or conversations. | Disable per project. |
| **Recommended: single global runner plus inert project adapters** | Covers ordinary work and Reversa with a shared policy. | Wider local blast radius; user-level registration needs review, measured rollout, and an opt-out. | Remove only managed user entries and explicitly reactivate project mode where wanted. |
| Independent global and project verifiers | Each can run without a selector. | Duplicate context, competing writers, and conflicting Stop decisions. | Remove one registration; reject by design. |

## 5. Layer 2 for ordinary work and long conversations

[PROPOSAL] Store active work state under a private user state directory, not in source control or the chat transcript.
Scope a record by physical checkout or workspace identity plus a work ID.
Use a native session scope for conversations without a repository.
Only the helper creates, validates, and updates the record using a lock, expected revision, and ownership generation.
Keep the objective, constraints, current milestone, verified evidence references, next action, pending gate, work mode, and ownership.
Do not ingest raw chat, credentials, or third-party content into this record.
Keep policy in the canonical instructions and cross-session knowledge in ai-memory; the work record is operational control, not a second knowledge store.
Without an active record the global hook is silent.
A fork gets a new identity and cannot acquire ownership by inheritance.

## 6. Start inline unless work shape warrants a thin coordinator

[PROPOSAL] At intake, prefer inline for one dependent slice, read-only diagnosis, or a small sequential edit.
Use coordinator mode when there are two or more independently verifiable slices with disjoint write scopes, multiple concurrent branches, or heavy tool output that workers can reduce to evidence.
Owner gates favor a thin coordinator when implementation can proceed in isolated slices; a gate alone does not create delegable work.
A coordinator tracks state, answers scope questions, dispatches only authorized work, verifies evidence, and integrates; isolated workers perform edits.

Count the first observed automatic compaction while active work is incomplete as a reassessment trigger, not permission to dispatch or switch modes.
Deduplicate by session and a native attempt or committed compaction entry identifier.
A manual compaction is a separate signal.
On Claude Code and Codex use `PreCompact` with `trigger: auto` and distinguish attempted from completed compactions.
OMP v19.4.1's `session_before_compact` payload has no equivalent explicit trigger field; count an unknown-origin compact separately unless a supported surface proves the origin.
Prefer counting committed OMP compactions instead of registering the pre-hook globally: the upstream docs say a `session_before_compact` handler disables speculative compaction.
Never cancel compaction merely to protect state.

| Routing | Effect | Risk | Reversibility |
|---|---|---|---|
| Inline only | No handoff overhead. | Long source and tool output can bury checkpoints. | Checkpoint and switch at a safe boundary. |
| **Recommended: shape first, measured reassessment** | Separates parallel work without imposing delegation on ordinary sessions. | Scoping, verification, and integration overhead when slices are not independent. | Return to inline after workers settle and the coordinator reconciles state. |
| Auto-dispatch after first compaction | Changes mode without a human decision. | Misclassifies long conversations and assumes permission; reject. | Stopping or transferring a live worker requires reconciliation. |

## 7. Native hook mapping and current limits

Versions observed: Claude Code `2.1.329`, Codex CLI `0.174.0`, OMP `19.4.1`.
The contracts below were checked in upstream documentation or version-tagged source, not in live hook-enabled sessions.

| Harness | Activation and event mapping | Limits |
|---|---|---|
| Claude Code | User `~/.claude/settings.json`; `SessionStart` for `resume`/`compact` and active startup; `UserPromptSubmit` for later changed state; `PreCompact`/`PostCompact` for measurement; main `Stop` with `decision: block`. | Matching hooks run in parallel. Workspace trust governs hooks. `PostCompact` cannot control the turn. Honor `stop_hook_active`; do not rely on the harness cap, which resets on tool use. |
| Codex | User `$CODEX_HOME/hooks.json`; `PreCompact`/`PostCompact` for measurement; `SessionStart` on `compact` for immediate continuation context; `UserPromptSubmit` for later changed state; main `Stop` with `decision: block`. | User reviews and trusts the exact definitions in `/hooks`. Matching hooks run concurrently. `reason` becomes a synthetic user prompt; use a fixed template that conveys no authorization. Another hook's `continue: false` can override a continuation. |
| OMP | User extension in the active OMP profile; `session_start`/`session_switch`/`session_clear` for lifecycle bookkeeping; `before_agent_start` for prompt context; `session_compact` for measurement and recovery context; native `session_stop` for verification in supported releases. | `agent_end` is notification-only. Native `session_stop` is main-only and waits for agent-owned background jobs. Prefer bounded advisory `{ continue: true, additionalContext }`; explicit `decision: block` bypasses the native advisory cap. On older releases, report only from main `agent_end` and defer context to the next eligible turn; do not synthesize a turn to imitate a blocker. Verify mid-turn compaction context delivery before claiming parity. |

[EVIDENCE] OMP issue #2834 describes an older API.
The installed version's tagged documentation and `SessionStopEvent` type both show `session_stop`, including `stop_hook_active` and the native session ID.
This changes the conclusion that OMP cannot participate in Stop-time verification.
The API exists; the real behavior on this machine remains unverified until a controlled session runs it.

## Verification before enabling

- Run isolated owner/foreign/fork cases and the T042/T045 fixture with invalid, future, duplicated, and out-of-order log timestamps.
- Check owner-approved pauses, missing/unsafe artifacts, generation changes, concurrent read/write, worker commit conflicts, and fail-open notification on `unknown`.
- Verify exactly one context injection per state revision and appropriate recovery after compaction, in both standalone and global mode.
- Exercise every installed harness in a disposable local workspace, including native trust review, interruption, one continuation, unresolved recurrence, and subagents.
- Verify OMP release capability negotiation, automatic-versus-unknown compaction classification, and visibility when no interactive UI exists.
- Measure latency on an idle hook and on bounded evidence. Tune the enforcement threshold from observed false positives before enabling more broadly.
- Verify installer opt-in, opt-out, status, updates, active-owner refusal, uninstall, malformed engine config, and backup restoration without reactivation.

## Evidence and boundaries

- Repository: `main`, `HEAD` `f672031f8105eba807658b6eb8b776bc8b032b92`.
- `git status --short --branch` before and after showed only the pre-existing `M agents/impeccable/scripts/impeccable.cmd`; no repository writes, installation, hook enablement, or publication were performed.
- Previous project context: ai-memory `specialized-agents` session `1f34e645-7fd6-4109-8416-f888328b1ef2` and `sandeco-reversa` record `sessions/cfa8ecea-1006-402e-8d1f-57bdb9551826.md`.
- [Claude Code hooks](https://code.claude.com/docs/en/hooks), [Codex hooks](https://learn.chatgpt.com/docs/hooks), and [OMP v19.4.1 extensions](https://github.com/can1357/oh-my-pi/blob/v19.4.1/docs/extensions.md).
- [OMP v19.4.1 hook event types](https://github.com/can1357/oh-my-pi/blob/v19.4.1/packages/coding-agent/src/extensibility/shared-events.ts), [compaction](https://github.com/can1357/oh-my-pi/blob/v19.4.1/docs/compaction.md), and [historical issue #2834](https://github.com/can1357/oh-my-pi/issues/2834).
