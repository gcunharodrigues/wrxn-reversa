# Reversa kit findings: worker return

## Finding A: reproduced cause

[EVIDENCE] The untouched `1.12.1` worktree build planned 177 writes in a Git-initialized copy of the installed `specialized-agents` state.
The copy had `.reversa/version` at `1.10.0`, two legacy summary records at `1.3.6`, and `active: null`.
The authoritative `state.json` already listed `claude-code`, `codex`, and `omp`; only `manifest.yaml` omitted OMP.

[EVIDENCE] With stdin closed, the build entered Inquirer's apply confirmation, left the promise unsettled, and exited `13` with `ERR_USE_AFTER_CLOSE` under Node 26.13.1.
The sandbox had no unstaged changes and kept version `1.10.0`.
With a real terminal and `Yes` at the prompt, the same build applied the update and wrote `1.12.1`.
The lock and stale summary records did not prevent the updater from planning or applying that run.

[NOT VERIFIED] The historical invocation produced no captured output, so the exact reason it stopped is unknown.
The reproduction establishes the closed-stdin failure, not the input the owner gave the historical command.

## Findings and status

| Finding | Status | Result |
| --- | --- | --- |
| A. No-write update | Fixed | Refusal, declined confirmation, and no-op exit nonzero with an explicit final reason. Success prints the source and destination versions as the final line. |
| B. Install records | Fixed | Update reconciles `state.json`, `version`, `setup.json`, the YAML summary, and their file-manifest records. It preserves the original install date and setup settings. `add-engine` refreshes the summary. |
| C. Routing cards | Fixed | Update reports each target's outcome, refreshes marked blocks, and preserves owner text around them. Install and update leave an import-only `CLAUDE.md` byte-identical. |
| D. Release and resume | Fixed | A refused command tells the owner to release and rerun it. `release` can record a resume position without retaining the owner's generation. |
| E. Helper safety | Fixed | Existing control files reject blank text or an empty JSON object without `allowEmpty:true`. Malformed requests name the field. The execution contract explains committing helper writes. |
| F. Multi-repository practice | Partly fixed | Scoped returns retain declared gaps and warnings. The worker and coordination guides cover external code-only workers, review rounds, questions, checkpoint exchange, and migration. The helper still requires a satellite install for non-hub repositories and does not track live questions or contract relays. |
| G. Impeccable | Fixed | Skip and exact retention policies persist across updates and `add-engine`. Both preserve the installed skill, mirrors, and native definitions. Reset to `bundled` to use the packaged version. |
| H. Git tracking | Fixed | Install and update ignore personal settings, the session lock, backup archives, and private delegation records. They preserve pre-existing rules and never alter the index. The configuration guide documents what to commit. |

### Routing card ownership

| Engine or intake | Marked block | Dedicated Reversa card |
| --- | --- | --- |
| Shared checkout, including Codex, OMP, Antigravity, Opencode, and Hermes | `AGENTS.md` | `.agents/rules/reversa.md` |
| Claude Code | `CLAUDE.md`, unless it is import-only or explicitly skipped | `.claude/rules/reversa.md` |
| Gemini CLI, Windsurf, Cline, Roo Code | `GEMINI.md`, `.windsurfrules`, `.clinerules`, `.roorules`, respectively | None |
| GitHub Copilot, Aider | `.github/copilot-instructions.md`, `CONVENTIONS.md`, respectively | None |
| Cursor, Kiro, Amazon Q | None, except an existing Cursor legacy card migration | `.cursor/rules/reversa.mdc`, `.kiro/steering/reversa.md`, `.amazonq/rules/reversa.md`, respectively |

`state.engines` selects engine-specific targets, not the YAML summary.
Update also checks known files outside that selection when they contain Reversa markers.
The Claude Code card adds a compacting instruction, so its hash should differ from the `AGENTS.md` hash at the same release.
A conflict or malformed marker that prevents safe replacement is reported as skipped.

### Nine coordination patterns

| Pattern | Current behavior and recommendation |
| --- | --- |
| 1. Parallel work across repositories | Scoped delegation supports up to eight concurrent delegations and one per checkout. Use separate Orca tasks and explicit scopes for code-only repositories. |
| 2. Delivery, review, fix, review | Settle each write round, use an independent read-only review at the exact head, and issue another brief on the same clean task branch when needed. Keep the feature base separate from each round's dispatch base. |
| 3. Partial return with gaps | `delegate-finish` retains structured action outcomes and the declared text gaps. Reopen unfinished actions. |
| 4. One block of questions | Use the coordinator's existing Orca question channel. Keep the worker in flight until it answers or the coordinator closes it; the helper does not store that conversation. |
| 5. Contract checkpoint mid-flight | Verify the interface path and SHA-256 at the named commit. Relay the verified artifact through Orca and record it in the hub. Existing helper snapshots stay immutable. |
| 6. Return cannot hash itself | Keep the return in mail or the hub, outside the code commit it names. The verified code head identifies the work. |
| 7. Unknown outputs | Scoped v2 uses Git and path globs, not a closed output list. The coordinator must also check the exact branch for external workers. |
| 8. Absolute and gitignored inputs | Declare each permitted hub file separately; the helper returns its absolute path and hash even when Git ignores it. Do not send whole reference folders. |
| 9. Independent review before integration | Verify the final head and obtain authorization before a fast-forward. Mark actions only after approved integration. Do not fast-forward history containing discarded violations. |

A satellite install adds Reversa metadata, shared skills, routing cards, and the legacy-edit policy and optional-hook files to the code checkout.
It does not add specs, plans, or flow state for that repository.
Keep `wrxn-gateway`, `wrxn-console`, and `wrxn-finance` code-only under the current owner decision.
Use Orca with the hub's worker skill and verify the returns from Git in the coordinator.

## Update and resume

No npm release, tag, integration, push, or version bump was performed.
The candidate worktree still reports `1.12.1`; `npm view wrxn-reversa dist-tags.latest --json` reported the original published `1.12.1`.
The existing npm release does not contain these fixes.

After the approved release is confirmed as npm `latest`, run this exact command from a real terminal:

```sh
cd /Users/guicr/orca/projects/specialized-agents
npx wrxn-reversa@latest update --impeccable=4.7.0
```

Do not run this command until the maintainer confirms the published `latest` contains the fix.
If the owner approves the proposed version `1.13.0`, use `npx wrxn-reversa@1.13.0 update --impeccable=4.7.0` to pin the Reversa package too.
Answer `Yes` at the apply prompt and keep the backup if offered.
The source build produced this exact success evidence:

```text
Impeccable: pinned (v4.7.0 retained)
Updated .agents/rules/reversa.md
Updated AGENTS.md
Updated CLAUDE.md
Updated .claude/rules/reversa.md
Updated Reversa from 1.10.0 to 1.12.1.
```

The published command must exit `0` and substitute the confirmed release version in the final line.
An import-only `CLAUDE.md` produces `Skipped CLAUDE.md (imports AGENTS.md)` instead.
Verify that `reversa-worker/SKILL.md` exists under `.agents/skills/` and that the installed version and four installation records agree.

1. In the owner session, save and commit the actions, progress, roadmap, and decisions for the exact next coding step.
2. Settle any helper-tracked delegations before release.
3. Keep external workers in their existing Orca tasks with their original return format; do not redispatch them.
4. Checkpoint the next step and release the checkout.
5. Use `preservePosition:true` on releases from the new helper; version `1.10.0` needs the written handoff because it does not persist the released position.
6. Wait for the update to finish before resuming hub writes.
7. Read the current `reversa-coding/SKILL.md`, `reversa/references/modo-de-execucao.md`, `reversa/references/coordination.md`, and the feature's roadmap, actions, progress, and interface inputs.
8. Run `inspect` and reclaim the saved `forward` position with the current real skill path.
9. Use the generation from the new claim and reconcile existing worker returns before dispatching new v2 work.

## Verification evidence

| Command or check | Result |
| --- | --- |
| Before edits: `node <worktree>/bin/reversa.js update </dev/null` in the exact sandbox | Exit `13`, `ERR_USE_AFTER_CLOSE`, no file changes, still `1.10.0`. |
| Before edits: same source build with `Yes` in a PTY | Applied 177 writes and installed `1.12.1`. |
| Final source build: `node <worktree>/bin/reversa.js update --impeccable=4.7.0` in a fresh copy and PTY | Exit `0`; verified all version records, hashes of the three ledger paths and both owned cards, the two marker hashes, owner text, the new worker skill, and unchanged native Impeccable definitions. |
| Final source build: `node <worktree>/bin/reversa.js update --impeccable=skip` in an import-only copy and PTY | Exit `0`; the copied `CLAUDE.md` and its CRLF line endings were byte-identical afterward. |
| Installed `session-state.mjs` in the upgraded sandbox | Empty write returned `empty_content` with `field: "content"`; malformed checkpoint returned `invalid_request` with `field: "position"`. Both exited `1`; the action text survived. Release and claim kept the position and generated a new owner generation. |
| `npm run verify` | Exit `0`; installer, helper, delegation, registry, reference, locale, hook, and Express checks passed. |
| `uvx --offline --from mkdocs --with mkdocs-material --with mkdocs-static-i18n mkdocs build --strict --site-dir <temp>/site` | Exit `0`; built English, Portuguese, and Spanish. Existing docs links emitted informational messages. |
| `node scripts/dry-run/build-sandboxes.mjs <temp>/dry-run` | Built all ten sandboxes. Did not run fresh agents; the pre-release agent dry run remains required. |
| `git diff --check` | Exit `0`. |
| `npx --no-install markdownlint-cli2 --no-globs worker-return.md` | Exit `0`; no findings. |

## Reviewer follow-up

- `CLAUDE.md` can import `AGENTS.md` alongside local instructions without receiving a second block.
- Existing duplicate marker blocks still refresh; the preview explains how to reduce them without removing owner text.
- Without a terminal, `update` validates the options and prints the read-only preview before refusing confirmation.
- The state schema describes `resume_position` in both languages, and the helper test checks its persisted shape and removal.
- A policy-only update names the Impeccable change, and an incomplete update reports its backup location.

The independent reviewer used `openai-codex/gpt-6.2-astra` with auto effort and reviewed `1cef23cef8..76ad52d6cb` in throwaway copies.
The first verdict was **request changes** despite passing the requested ordinary cases.
Commit `a545b6e781` addresses fenced examples, BOM imports, malformed and unknown options, policy-only previews, and timestamp collisions that leave a staged backup.
`npm run verify` passed on the corrected code.
Strict MkDocs passed after the public documentation edit.

The second review requested changes for fenced comment tokens, inline comment splicing, duplicate options, and contradictory backup diagnostics.
The reviewer cleared all four reproductions on `aeaadfe7d6` with `python3 -B recheck.py` in a throwaway copy.
The collision checks preserved the existing archive and located staged originals on partial failure and success.
The parent ran `npm run verify` successfully after the last code edit.
[NOT VERIFIED] The final recheck did not cover live Claude import execution, human terminal interaction, natural collision frequency, Windows, or an npm release tarball.

## Changed files

The installer milestone is `6f19d902e7` and the helper milestone is `b2456036ce`.

| Area | Paths |
| --- | --- |
| CLI | `bin/reversa.js`, `lib/commands/{update,install,add-engine}.js` |
| Installer | `lib/installer/{bundled,checkout-guard,installation-records,skill-layout,writer}.js` |
| Helper | `agents/reversa/scripts/session-state.mjs`, `agents/reversa/scripts/lib/{delegation,messages,repositories,safe-fs}.mjs` |
| Installed guidance | `agents/reversa/references/{coordination,modo-de-execucao}.md`, Portuguese source and English overlay of `reversa-worker/SKILL.md` |
| Public docs | `docs/{cli,configuracao}{,.pt,.es}.md` |
| Regression tests | `scripts/{installer-layout-cases,test-installer-lifecycle,test-session-state,test-delegation}.mjs` |
| Delivery | `worker-return.md` |

## Owner decisions

| Decision | Recommendation | Tradeoff |
| --- | --- | --- |
| Release approval and number | Review the task commits and approve `1.13.0` if the broadened CLI and helper contract merit a minor version. | Release still needs the prescribed approval, dry run, and exact tarball checks; the worker branch is not published. |
| Impeccable in this hub | Retain `4.7.0` explicitly. | This preserves the four native roles and rejects a mismatched installed release. Switch to `bundled` later. |
| Update timing | Keep external coding tasks on their original briefs; pause hub writes and migrate new work after existing returns are reconciled. | Does not require stopping or reinstalling in three code repositories. |
| Code-only helper support | Keep Orca-managed, Git-verified external delegation for now. | A future registry mode would need an explicit policy for branch identity, authorization, and verification without satellite files. |
| Hub Git tracking | Track shared installation records, rules, hooks, and native agents intentionally. Keep existing ignored skills only if the team uses the recorded version to restore them. | Reversa does not stage files, remove old ignore rules, or remove already tracked artifacts from the index. |
