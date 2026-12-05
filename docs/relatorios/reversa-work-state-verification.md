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

## Phase 2 implementation plan: Reversa selector

[PROPOSAL] Implement only the Reversa side of section F on a branch from `d1c65a5` (`wrxn-reversa` 1.15.0).
Use `REVERSA-CHANGE-REQUEST.md` and `reversa-cases.json` from the global qualification directory.
Use `658fdf6` as the historical warning baseline, not as the typed verdict contract.
The current owner decisions supersede the compaction and continuation proposals in the Phase 1 report above.
This plan authorizes no implementation, live configuration, trust change, cutover, push, or publication.

```mermaid
flowchart LR
    S[Private selector] --> P[Reversa wrappers]
    S --> G[Global dispatcher]
    S --> C[Reversa CLI]
    C --> R[Exact registrations and receipts]
    R --> G
    P --> E[Checkout evidence]
    G --> E
    O[OMP identity tool] --> I[Native session ID]
```

### Ownership and options

| Option | Effect | Risk | Reversibility |
| --- | --- | --- | --- |
| **Recommended: compatible inert wrappers with exact proof** | Preserves opt-in and OMP identity; one recovery owner per harness. | Legacy reinstall, stale OMP process, or drift can suspend global coverage. | Select `off`, reconcile exact owned entries and handlers at idle, then select `standalone`. |
| Remove all project registrations at cutover | Eliminates compatible project entry points. | Loses opt-in or OMP identity; cannot cover unlisted installations. | Recreate exact entries and requalify trust; reject for OMP migration. |
| Leave both readers active or fail over automatically | Can show a warning from either reader without owner action. | Duplicate or wrong-owner output; live trust changes can change the owner. | Stop both routes and reconcile manually; reject. |

### Runtime changes

| File and functions | Change |
| --- | --- |
| `templates/hooks/reanchor.mjs`: `main`, `handle`, `ownedSnapshot`, `contradiction`, `anchorFor`, `recoveryWarning` | Export the selector reader, a probe, and a typed verifier. Separate proof from formatting. Gate each command route before checkout access. Keep one selector implementation for installed wrappers and CLI imports. |
| `templates/hooks/reanchor-omp.mjs`: `registerRecovery`, `anchor`, `observe`, `agent_end` | Gate prompt, compaction, native Stop, and the legacy fallback. Recheck after asynchronous version detection. Always register `reversa_session_identity`, including for invalid selectors. |
| `lib/installer/writer.js`: `installPolicyHooks`, `planPolicyAssets` | Keep the two current handler destinations. Verify that install and update supply the same bundle bytes used by receipt validation. |

Read `$XDG_CONFIG_HOME/agents/work-state.json`, or `$HOME/.config/agents/work-state.json` when XDG is unset or empty.
The inspected Rust baseline filters empty XDG values before checking `HOME`.
Qualify empty XDG against the final Rust corpus; if it changes to `invalid`, apply that rule in both readers before release.
Do not use Node's passwd fallback when `HOME` is unset.
Never resolve the selector from the checkout or accept a checkout override.
Match Rust `selector.rs` and `files::owner_config`: schema 1, positive integer revision, exact family, and all three owner entries.
Map installed `claude-code` to selector `claude`.
Validate `stop_mode` as `observe` or `corrective`, but never enable corrective behavior in Reversa.
Use Rust's exact unsigned revision range and integer syntax without lossy JavaScript number coercion.
Read at most 4 KiB with strict UTF-8 and strip leading BOMs as Rust does.
Walk absolute paths from `/` without following links in any component.
Check the opened file and parent metadata against Rust's effective UID and permission masks.
Reject present selectors where the required privacy checks cannot be established.

| Condition | Outcome |
| --- | --- |
| `ENOENT` at any component | Absent: use `standalone` before checking parent privacy. |
| Symlink, `ELOOP`, `ENOTDIR`, `EACCES`, or other non-`ENOENT` path error | Invalid: no ownership fallback. |
| Relative path or no usable config root | Invalid: no ownership fallback. |
| Non-regular, oversized, unstable, unsafe permissions, or wrong owner | Invalid: no ownership fallback. |
| Bad JSON, missing `stop_mode`, or invalid schema, owner map, or revision | Invalid: no ownership fallback. |

Keep invalid-selector diagnostics in status, not the runtime hook output.
A runtime notice on each command invocation would add noise without a reliable cross-process deduplication mechanism.
Reread the selector at each event boundary, not only when an OMP extension loads.

Keep `owned`, `absent`, `foreign`, and `unknown` as probe outcomes.
Keep `pass`, `contradiction`, and `unknown` as verifier outcomes for owned evidence.
Use fixed reason codes and a bounded evidence reference such as `features/checkout/actions.md#T042`.
Never include raw state, session IDs, generation tokens, or file contents in verifier output.
Match `reversa.rs` probe order after locating and parsing the physical checkout state.
Return `absent` when `active` is null, then check schema and version before comparing the native harness and session.
Require a generation for an active checkpoint.
The JavaScript verifier accepts its own exact bundled package version and reviewed `1.13.x`, `1.14.0`, and `1.15.0` state shapes.
Use build-controlled package metadata for the bundled version, not a value inferred from checkout state.
Keep the additional exact-version allowlist and compatibility receipt as global controls.
Keep `schema_version` and `delegation-format` unchanged.
Treat unsupported version/schema as `unknown` and non-empty valid `active.delegations` as `pass`.
Treat an owner gate and non-applicable phases as `pass`, not stale work.
Require one exact action row, a matching feature, and a supported checkbox in the last cell.
Read only the verified chain to `state.json`, `active-requirements.json`, and `actions.md`.
Cap each artifact at 256 KiB; reject non-regular files, unsafe components, and unreadable paths.
Use raw bytes for stability checks and strict UTF-8 for parsing.
Reread the checkpoint and action evidence before returning a contradiction.
Return `unknown` on races or deadline exhaustion.
Do not use `progress.jsonl`, Git recency, or a tool call to infer a new cursor.

In standalone, keep the Claude Code and Codex `SessionStart` `compact|resume` registration and the existing prompt route.
On compaction or resume, include a proven warning inside the existing recovery block.
Keep an eligible anchor for a compatible owned checkpoint when action proof alone is unknown.
Do not anchor an unsupported, unstable, or foreign checkpoint.
Render Stop as a bounded notice only for a proven contradiction.
Keep native Stop re-entry, foreign-session, and child guards.
Keep OMP compaction delivery at `nextTurn` and the existing native versus legacy Stop capability split.
Do not add `PreCompact`, a context percentage, a synthetic prompt, or a continuation request.

### Installer and migration

| Selector | Fresh `install` | `update` or `install` over existing | `hooks enable` |
| --- | --- | --- | --- |
| Absent or `standalone` | Offer eligible engines, unchecked. | Keep exact opt-ins; offer enable, disable, and explicit 1.15.0 repair. Verify retained entries against the new bundle. | Allow explicit opt-in for installed engines on a standalone installation. |
| `global` | Do not offer or create a local recovery registration. | Upgrade existing compatible or exactly owned legacy routes to inert wrappers. Do not offer reactivation or repair that would recreate a missing route. | Refuse with the selected owner and no write. |
| `off` | Do not offer or create a local recovery registration. | Upgrade existing exactly owned routes in place without activation. Preserve local opt-in for a later explicit `standalone` switch. | Allow explicit restore of an inert registration only after verifying compatible handler bytes. |
| Invalid | Explain the error and allow only an inert fresh installation. | Refresh bundle handlers but leave registrations and receipts untouched. Report `migration pending`. | Refuse with the selector diagnostic and no write. |

- In `lib/commands/install.js`, apply the selector before `runInstallPrompts` and validate again after optional uninstall-backup restoration.
  Use `lib/installer/prompts.js` to limit `recoveryHookChoices` without changing satellite or unrelated choices.
  Recheck the plan and selector inside `applyWhenIdle` before any recovery write.
  Do not restore active recovery registrations from a backup.
  After either restore option, check actual handler digests before any activation or compatibility receipt.
- In `lib/commands/update.js`, separate migration of retained registrations from the user's enable, disable, and repair choices.
  `chooseRecoveryHooks` must not bypass the selector when it expands `repair:<engine>`.
  Recheck mode, selector revision and bytes, state, config baselines, and planned handler bytes under the checkout lock.
  Refuse changed plans and require a new preview.
  Plan migration even when no selection changed.
  Show intended handler replacement, registration changes, and compatibility proof before confirmation.
  Use the existing backup offer for replacements, including any owned extension replacement.
  Refresh bundle handler bytes in every mode, subject to the existing edit policy and the inactive-route safety check below.
- In `lib/commands/hooks.js`, validate all selected engines before applying an unscoped `enable`.
  If one selected engine is ineligible, write nothing and name it.
  Use the same locked selector check for `enable`.
  Keep explicit `disable` and uninstall as user-directed cleanup; do not route migration through removal of OMP.
  Warn that explicitly disabling OMP removes `reversa_session_identity`.
  Make `hooks status` report mode, opt-in, compatibility receipt, pending repair, and drift separately.
  Describe Codex hook definitions as configured, never as trusted.
  For `omp: global`, report `global selected, no global OMP runner proven` unless the approved bridge is proven.
  Do not infer OMP runner readiness from a local receipt or let absence reactivate the local reader.
- In `lib/installer/recovery-hooks.js`, keep `planRecoveryHooks(root, state, { enable, disable })` as the registration planner.
  Extend `planTarget`, `verifyRecoveryHookPlan`, `applyRecoveryHooks`, `verifyRecoveryHookFiles`, `recoveryRegistrationIssue`, and `recoveryStatus` for migration and proof.
  Detect exact prior group fingerprints and pending fingerprints, not just a name or command substring.
  Use checkout state and manifest hashes to prove ownership of files.
  Treat exact-looking entries without ownership proof as manual, including entries in alternate configuration files.
  Report those entries and do not adopt, overwrite, or remove them.

Preserve unrelated settings, matchers, permission rules, and non-Reversa hook groups.
Use compare-and-replace against the current file baselines.
Upgrade `.omp/extensions/reversa-recovery.js` and the handlers in place when owned.
If the existing entry already points to the new handler location, keep its bytes.
Never unlink or remove the OMP extension as a migration step.
Restart an affected harness before claiming that its running session uses the new code.
When safe upgrade is unavailable, remove only exact legacy Claude Code or Codex groups with explicit consent at idle.
Preserve drifted groups and require manual reconciliation.

Before writes, retain final ownership fingerprints and write any pending intent needed to recover an interruption.
Do not put `selector_version` on new or stale intent.
Keep prior ownership proof until each removal succeeds.
After writes, verify exact registrations, absence of competing recovery entries, and actual compatible handler digests.
Only then finalize `.reversa/state.json#recovery_hooks.<engine>.selector_version: 1` and clear pending intent.
Do not certify `--keep-edits`, unreadable alternates, duplicate routes, missing handlers, or partial writes unless exact proof remains valid.
In global or off, refuse `--keep-edits` before applying if a retained registered handler would lack the selector gate.
Report `route still active` when the current handler cannot be proven inert; do not proceed to cutover.
On interruption, mark the route degraded until an idle retry verifies the result.
Check canonical and alternate local files in Reversa status; let the global inventory verify effective Codex profile, main-worktree, and ancestor layers.

### Tests gate before implementation

Run the Reversa plan, tests, and fix gates in chat; do not install Reversa in its source checkout.
After plan approval, agree on expected failures and verification before changing implementation.
Run fixtures only in disposable checkouts and profiles.

| Test surface | Required evidence |
| --- | --- |
| `scripts/test-reanchor.mjs` and shared parity check | Read the canonical `reversa-cases.json` by explicit path. Use the Rust fixture defaults and compare every row by name and verdict, including `foreign` at probe time. |
| Historical control | Run legacy wrapper cases from `658fdf6` and confirm warnings on `legacy_warning` rows. Expect `unknown` for version/schema skew and `pass` for a live delegation in the new verifier. |
| Selector and wrappers | Test absent, mixed owners, global, off, invalid/unreadable, strict schema and revision, unsafe paths, and a changed selector. Use a read trap to prove no evidence access in inactive modes, not just empty output. |
| Shared selector corpus | Run the global branch's selector cases in Node and Rust. Include absence under a group-writable parent, ancestor links, relative XDG, unset `HOME`, BOM, missing `stop_mode`, and revisions `1.0`, `-1`, and `2^64`. |
| Probe order | Add shared cases for null active with bad schema (`absent`) and foreign active with bad schema (`unknown`). Reserve `99.0.0` as the unqualified newer-version fixture. |
| Evidence bounds | Test T042 checked and T045 open, owner gate, fork/foreign/child, duplicate or missing rows, feature mismatch, traversal, leaf and parent symlinks, and over-limit files. Force deterministic byte and path changes during reads. |
| OMP wrapper | Test native Stop and qualified legacy `agent_end` separately. Recheck mode after a pending version lookup and check Stop re-entry, prompt context, and one compact block. Invoke the identity tool in every mode. |
| `scripts/test-installer-lifecycle.mjs` | Test the command matrix, 1.14/1.15 upgrades, same-version repair, declined preview, backup/restore, installer lock refusal, and selector changes between preview and apply. |
| Receipts and preservation | Test exact managed, receipt-free manual, duplicates, drift, pending before/after write, interrupted repair, edited handler with `--keep-edits`, and idempotence. Compare mixed permissions before migration and after rollback. |
| Global coordination | Require owned proof from the Rust inventory before global output. After reinstalling an old CLI in the same disposable root, assert degraded status and no global Reversa Stop, anchor, or generic fallback. |

Run the shared gate against Node and the global branch's `work_state::tests::shared_reversa_verdicts`.
Keep ordinary `npm run verify` independent of the user's global checkout.
Make an explicitly requested parity run fail if the corpus or Rust result is missing.
Use disposable Git worktrees or extracted tarballs for historical controls.
Model a legacy reinstall with a clean fixture install at the same inventoried path; do not bypass version-downgrade protection.
Also run `wrxn-reversa@1.15.0 hooks enable` explicitly in a fixture where it can write.
Verify that it can replace a compatible receipt without `selector_version` and that the global reader reports drift and stays silent.
Old binaries cannot obey the selector; verify global silence without assuming the reinstalled local legacy route is itself silent.

Reversa qualification owns these section F cases:

| Case | Reversa evidence |
| --- | --- |
| Schema skew | Unsupported versions or schemas yield `unknown`, with no stale warning and no fallback. |
| In-flight delegation | Checked T042 remains `pass` until delegation reconciliation. |
| Hub/satellite | Hub owner gets the only local warning. No recovery activation or state write in the satellite. |

Require these cross-repository results from the global plan's section G qualification.
Reversa supplies checkout evidence and consumes the global results as release evidence, not runtime inputs.

| Global test | Artifact to review |
| --- | --- |
| Explicit transition and reopen | Helper qualification record with the flow, feature, and generation pointer and wrong-owner or generation refusals. |
| Uninventoried guidance | Status and event trace showing an inventory command and no recovery output or generic fallback. |
| Disjoint versus overlapping writes | Stop trace proving disjoint tracking and overlap silence. |
| One hub/satellite row | Global status and Stop trace proving one linked front and a warning only for the hub owner. |

### Disposable native qualification

Use fresh interactive Claude Code, Codex TUI, and OMP sessions with fixture projects.
Isolate `HOME`, XDG roots, `CLAUDE_CONFIG_DIR`, `CODEX_HOME`, `PI_CONFIG_DIR`, and `PI_CODING_AGENT_DIR`.
Canonicalize each fixture root so no macOS `/tmp`, `/var`, or `$TMPDIR` symlink remains in selector paths.
Before a global run, require Rust status to accept the fixture selector.
Use loopback-only providers with dummy keys and no copied auth, real MCP discovery, or live ai-memory configuration.
Block non-loopback IPv4 and IPv6 egress.
Stop if any fixture requires real login or real trust.
Compare pre/post live configuration fingerprints and metadata-only Keychain digests.
Do not read or change secret values.
Seed Claude Code workspace trust only in the disposable profile and verify it has no approval prompt.
Verify OMP loads the fixture `.omp/extensions` entry without an approval prompt by invoking its identity tool.

For Codex, get the exact source keys and trusted hashes from the disposable app-server `hooks/list`.
Prewrite `[projects."<absolute fixture path>"]` with `trust_level = "trusted"` in the disposable `CODEX_HOME/config.toml`.
Prewrite one `[hooks.state."<native source key>"]` with the native `trusted_hash` per fixture hook.
Verify the resulting registrations are trusted and enabled before the TUI run.
Never ask the owner to click for a disposable profile.
Use the interactive PTY to prove Stop visibility; `codex exec --json` does not prove it.

Record one native recovery block after compaction and normal advisory Stop behavior in standalone.
Use T042, T045, and a valid owner gate as positive and negative controls.
Count one owner in migrated global mode and zero recovery owners in off mode.
Keep OMP standalone until the owner approves the global bridge and disposable native qualification proves routing.
Verify no duplicate warning, extra turn, policy-hook change, or broken OMP identity.
Verify an old OMP runtime's fallback separately if that version remains supported.
Close fixtures and providers after collecting the evidence.

### Release and rollback gates

| Release option | Effect | Risk | Reversibility |
| --- | --- | --- | --- |
| **Recommended: next minor, candidate `1.16.0`** | Adds a new owner-facing selector and verified migration; keeps the state schema compatible. | The global Rust reader rejects the candidate until it has version-specific compatibility proof. | Hold publication and cutover until qualified. Roll back checkout activation through `off`. |
| Patch release | Treats the change as a repair to existing hook management. | Hides a new ownership contract under a patch number. | Same registry limits as a minor; reject unless the approved release scope changes. |
| Local qualification only | Exercises candidate bytes with no registry or live-profile change. | No supported package for actual migration. | Discard the disposable artifacts or revert the branch; default until release approval. |

Select the release version before native qualification and confirm it against npm `latest` in the authorized release workflow.
Update `package.json`, both root version entries in `package-lock.json`, and the release notes.
Document user-visible mode, repair, and trust behavior; keep this report out of the package.
Build the tarball from the exact release commit.
Record its digest and the shared corpus SHA-256 in the global compatibility receipt.
Add the candidate's exact version to the Rust review and exercise a separate positive case on both readers.
Keep the reserved newer-version fixture unknown.
Require shared JS/Rust parity, `npm run verify`, bounded independent review, and native qualification using that tarball.
Require a fresh standalone install from that tarball to recover and warn on T042.
Publish only the qualified bytes and rerun affected qualification if any input changes.
Run the repository's dry-run gate if the implementation changes what the installer writes.

Publish only after a separate owner authorization and interactive npm approval.
Follow the repository's `origin/main` fast-forward and exact release commit checks.
Publishing is not reversible: tag changes or deprecation do not recall downloaded tarballs, and a published version cannot be reused.
After an accepted upload, check registry version and integrity without retrying the upload.
Push only the verified release commit as part of the authorized release.

At cutover, select `off` with the affected harnesses stopped.
Reconcile exact owned groups, handler bytes, compatibility receipts, and the owner-approved inventory.
Select `global` one harness at a time and use a fresh session to prove one owner.
To roll back, select `off` first and reconcile exact owned preimages against current settings.
Restore owned inert groups through the selector-checked `hooks enable` path while off, after verifying current file baselines.
Restore prior handler bytes from `.reversa/_backup/*.tar.gz` with the checkout idle guard and compare-and-replace.
Verify archive members against recorded preimage digests and current files against recorded postimage digests.
Restore only selector-compatible handler bytes while off; refuse mismatch and leave recovery disabled.
Do not use a CLI downgrade or restore a whole mixed settings file.
Restore only matching Codex trust rows after restoring their exact definitions; leave unrelated trust and permissions unchanged.
Restore the prior compatible OMP handler in place, restart the harness, then select `standalone` explicitly.
Never restore legacy wrappers while global ownership is active.
