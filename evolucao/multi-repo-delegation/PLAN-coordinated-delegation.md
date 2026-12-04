# Plan: coordinated delegation across repositories and parallel workers

Status: draft for the owner's approval.
Date: 2026-12-04.
Specification: `SPEC-coordinated-delegation.md` in this folder, approved with Q9 on hold.
Baseline: `wrxn-reversa@1.11.1` (commit `ee99656`).
Target version: `1.12.0`, one release at the end of phase 5.

## 1. Rules for this work

1. Existing skills change as little as possible.
   Each one gains a link to the shared reference and, where the specification needs it, one table row or one sentence.
   The procedure itself lives in new files: `coordination.md` and the `reversa-worker` skill.
2. New code is test-first: the failing test is written and seen failing before the code.
3. No file grows into a monolith.
   `session-state.mjs` has 481 lines today, so the new helper logic goes into sibling modules.
4. Every user-facing text has a Portuguese source and an English overlay with line parity.
   Shared references stay English-only, like the existing ones.
5. Instructions name a capability, never a product.
6. Each phase ends with `npm run verify` green and one feature commit on the task branch.
7. Nothing is pushed or published before the owner's explicit approval at phase 5.
8. Q9 (specs for a satellite's code) is out of this plan.

## 2. Order and dependencies

```text
Phase 0  document the manual pattern ─────────────────────────────┐
Phase 1  satellite install, registry, hook ──┐                    │
Phase 2  helper: scoped delegation ──────────┼─▶ Phase 3 skills ─▶ Phase 4 parallel checkouts ─▶ Phase 5 dry run, release
                                             │   and messages
(1 and 2 are independent of each other) ─────┘
```

Phases 1 and 2 touch different files and can run in parallel in separate worktrees.
Phase 3 needs both.
Phase 4 needs phases 2 and 3.

## 3. Phases

### Phase 0: document the manual pattern

| Step | Change | Verification |
|---|---|---|
| 0.1 | Add a short section to `agents/reversa/references/modo-de-execucao.md`: a coordinator that keeps the step and briefs workers by hand is an accepted practice, with the checks it must do itself | `verify-markdown`, `verify-references` |

This step is replaced in phase 3 by the link to `coordination.md`.
It exists so that a release cut after any phase is coherent.

### Phase 1: satellite installation, registry, hook

Requirements: R1 to R12, R68 to R70.

| Step | Change | Files | Test first |
|---|---|---|---|
| 1.1 | Role in the installation record: `role`, `coordinator`; `standalone` when absent | `lib/installer/writer.js`, `lib/installer/manifest.js` | lifecycle: an old state without `role` reads as `standalone` |
| 1.2 | Role question and `--role=` flag in `install` | `lib/installer/prompts.js`, `lib/commands/install.js` | lifecycle: satellite install writes the files of R2 and none of R3, in both languages |
| 1.3 | Worker card template and its selection by role | new `templates/engines/worker-card.md`, overlay in `locales/en/`, `lib/installer/entry-block.js` | lifecycle: the instruction files carry the worker card and the policy block with the folder list of R4 |
| 1.4 | `update`, `uninstall`, `add-engine`, `status` keep the role | `lib/commands/*.js` | lifecycle: each command on a satellite; `update` never plans a file of R3 |
| 1.5 | `role set`, to `satellite` or `standalone` | new `lib/commands/role.js`, `bin/reversa.js` | lifecycle: refused with flow state; confirmed change rewrites the card |
| 1.6 | `repo add`, `repo remove`, `repo list` | new `lib/commands/repo.js`, new `lib/installer/registry.js`, `bin/reversa.js` | new `scripts/test-registry.mjs`: valid satellite, non-satellite, version difference, bad ID, `hub` reserved, moved satellite |
| 1.7 | Helper refuses `claim` in a satellite (`satellite_checkout`) | `agents/reversa/scripts/session-state.mjs` | `test-session-state.mjs` |
| 1.8 | Hook: nearest policy file above the written path; `repositories.json` owner-only; satellite folder list | `templates/hooks/check-legacy-policy.mjs` | `test-legacy-policy-hook.mjs`: a file in a satellite, session folder in the hub |
| 1.9 | Ignore rule for `.reversa/context/delegations/` in the hub | `lib/installer/writer.js` | lifecycle |
| 1.10 | Docs: installation page and `locales/README.md` (new terms) | `docs/`, `locales/README.md` | `mkdocs build --strict` |

Exit: a code repository can receive the rules through `install --role=satellite`, and the owner can register it.

### Phase 2: helper, scoped delegation

Requirements: R17 to R43.

New modules next to the helper, each with one job and no dependency outside Node:

| Module | Job |
|---|---|
| `scripts/lib/scope.mjs` | Validate globs, match a path, subtract control folders, test overlap |
| `scripts/lib/git-read.mjs` | Read-only Git calls in a checkout: is repository, head commit, changes since a commit, is worktree or clone of a repository |
| `scripts/lib/delegation.mjs` | Scoped start, finish, cancel, and the dispatch record |
| `scripts/lib/messages.mjs` | Parse and validate `REVERSA-RETORNO` v1 and v2 |

`session-state.mjs` keeps the lock, ownership, and the operation table, and calls the modules.
The installer already copies the whole `scripts/` folder, so step 2.0 confirms that a subfolder is copied and hashed.

| Step | Change | Test first (in `test-session-state.mjs` or a new `test-delegation.mjs`, on real temporary Git repositories) |
|---|---|---|
| 2.0 | Confirm that the installer ships `scripts/lib/` | lifecycle |
| 2.1 | `scope.mjs` | Unit cases: absolute path, `..`, drive letter, `**`, case fold, control folders subtracted, overlap pairs |
| 2.2 | `git-read.mjs` | Tracked change, untracked file, ignored file, deletion, rename, not a repository |
| 2.3 | State shape: `active.delegations` list and `delegation-format: 2`; one file-list delegation keeps today's shape | An old state loads; a state with a scoped delegation is refused by the old reader path with a clear code |
| 2.4 | Scoped `delegate-start`: every precondition and named refusal (R17 to R22, R26, R29), dispatch record written before the state | One case per refusal: unregistered, hub checkout, not Git, `dirty_scope`, version mismatch, busy checkout, ninth delegation, user gate, `scope_overlap`, `scope_too_large` |
| 2.5 | Owner during flight: `checkpoint` allowed with the same agent, refused on agent change; `write` allowed; `release` refused | Three cases |
| 2.6 | `transfer` moves in-flight delegations to the new generation | Transfer with two in flight, then finish both |
| 2.7 | `delegate-finish` by ID with Git verification, statuses, per-action statuses, installer-change report, untrusted return | In scope, out of scope, untracked, approved and unapproved deletion, installer change, forged commit, forged file list, finish in reverse order |
| 2.8 | Cancel, and `missing_record` | Two cases |
| 2.9 | `inspect` lists delegations; derived `waiting_delegate` | One case |
| 2.10 | Lock is not held while a checkout is hashed | A second request during a slow hash returns |
| 2.11 | Update `state-schema.md` | `verify-references` |

Exit: a coordinator can run scoped delegations with hand-written briefs.

### Phase 3: skills, messages, records

Requirements: R13 to R16, R44 to R58.

| Step | Change | Files |
|---|---|---|
| 3.1 | New shared reference with the nine items of the specification's section 6.7 | `agents/reversa/references/coordination.md` (English) |
| 3.2 | New skill `reversa-worker`, Portuguese source and English overlay, user-invoked in every harness | `agents/reversa-worker/SKILL.md`, `locales/en/agents/reversa-worker/SKILL.md`, the installer's skill list |
| 3.3 | Messages v2 in the execution contract; both forms of delegation; position header with several delegations; replaces the phase 0 text | `modo-de-execucao.md` |
| 3.4 | `OD-10` | `owner-decisions.md` |
| 3.5 | Repository column in the actions table template and its rules | the to-do template and `reversa-to-do` |
| 3.6 | `reversa-coding`: one grouping step before the execution loop that links to `coordination.md`; the policy snippet uses the row's repository | `reversa-coding` |
| 3.7 | One sentence or one row each, with a link | `reversa-requirements`, `reversa-plan`, `reversa-audit`, `reversa-code-express`, `reversa-add`, `reversa-new`, `reversa-forward`, `reversa-forward-autonomous`, `reversa-resume`, `reversa-router`, `reversa-sync` |
| 3.8 | Records: `repository`, `delegation`, `commit` in `progress.jsonl`; repository named in `legacy-impact.md` and `regression-watch.md` | the skills that write them, `locales/README.md` |
| 3.9 | Scope column of the engineering defaults and the stack record accepts a repository ID | `engineering-defaults.md`, `stack-record.md` |
| 3.10 | Translation contract: v2 headers and the new column name | `locales/README.md`, `scripts/verify-locales.mjs` if a new typed word appears |

Verification for the phase: `verify-locales`, `verify-markdown` (size limits), `verify-references`, `verify-invocation`, and stage detection unchanged for a table with and without the column (`test-code-express-compat.mjs` plus one new case).

A count of changed lines per existing skill goes into the phase report.
A skill that needs more than about ten changed lines is flagged to the owner before the change is kept.

Exit: goals G1, G2, G4, and G5 hold across repositories.

### Phase 4: parallel checkouts

Requirements: R59 to R64.

| Step | Change | Test first |
|---|---|---|
| 4.1 | Helper accepts a parallel checkout: a Git worktree or clone of a registered repository, checked through `git-read.mjs` | A worktree is accepted; an unrelated repository is refused |
| 4.2 | `coordination.md`: create after an explicit yes, sibling folder, start from a commit, integrate in order, stop on conflict, remove after showing the content | Dry run of phase 5 |
| 4.3 | Hub parallel checkouts; the main checkout stays the coordinator's | One helper case |

The helper never creates, integrates, or removes a checkout: the coordinator does, following the reference (invariant I10).

Exit: goal G3 holds.

### Phase 5: dry runs, review, release

| Step | Action | Evidence |
|---|---|---|
| 5.1 | Four new sandboxes in `scripts/dry-run/` and their briefs | `build-sandboxes.mjs` builds them |
| 5.2 | Run the four new dry runs and the six existing ones | A findings list per run; every blocking finding fixed and rechecked |
| 5.3 | Independent review of the helper and installer changes by a critical code reviewer | Findings resolved or recorded |
| 5.4 | Upgrade test: a 1.11.1 installation updated with the 1.12.0 tarball; a satellite installed from the tarball | Lifecycle tests against the unpacked tarball |
| 5.5 | Fresh-session check in three harnesses with the installed worker card and `coordination.md` | One answer per harness |
| 5.6 | Docs: a page for hub and satellites, changelog | `mkdocs build --strict` |
| 5.7 | Release 1.12.0 by the release workflow of `AGENTS.md` | Owner approval, registry integrity, `origin/main` |

Stated limit: the dry run proves the instructions and the helper inside one sandbox tree, not a real second session.
The first real use with a multi-agent manager is recorded as a separate check after the release.

## 4. Execution and delegation of this work

| Part | Who | Write scope |
|---|---|---|
| Phase 1 | One implementer in its own worktree | `lib/`, `bin/`, `templates/`, `locales/en/templates/`, the installer tests, one line in `session-state.mjs` (step 1.7) |
| Phase 2 | One implementer in its own worktree | `agents/reversa/scripts/`, the helper tests, `state-schema.md` |
| Phase 3 | The main session | Skills, references, overlays |
| Phase 4 | The main session, then one implementer for step 4.1 | As listed |
| Phase 5 | Dry-run agents and one reviewer, read-only outside the sandboxes | `scripts/dry-run/` |

Step 1.7 and phase 2 both touch `session-state.mjs`.
Step 1.7 is merged first, and phase 2 starts from that commit.
The main session integrates each phase, reruns `npm run verify`, and reads the diff before it reports the phase.

## 5. Risks

| Risk | Control |
|---|---|
| The helper grows hard to maintain | Sibling modules with one job each; the operation table stays in one place |
| Git behavior differs by platform (case, line endings, Windows paths) | `git-read.mjs` uses machine-readable Git output with NUL separators; scope compares case-folded segments; tests use temporary repositories |
| A skill change breaks line parity or the size limits | The verifiers run in the pre-commit hook; changed lines per skill are counted |
| A 1.11.1 project behaves differently after the update | No `repositories.json` means no new path is taken; the lifecycle and compatibility tests run unchanged |
| The dry run misses a real multi-session problem | Stated limit above; first real use recorded separately |
| Scope grows during implementation | A new need goes to the owner as a question; Q9 stays out |

## 6. Rollback

Each phase is one commit on the task branch, so a phase can be reverted alone before release.
After release, a project returns to the old behavior with `role set standalone` and `repo remove`, when no scoped delegation is in flight.

## 7. What the owner decides now

| # | Decision | Recommended |
|---|---|---|
| P1 | One release (1.12.0) at the end, or a release after phase 1 as well | One release: phase 1 alone installs a worker card that names a procedure not yet shipped |
| P2 | Phases 1 and 2 in parallel worktrees, or in sequence in this session | Parallel: the files do not overlap after step 1.7 |
| P3 | Flag a skill to the owner when it needs more than about ten changed lines | Yes |

## 8. Execution record (2026-12-04)

| Phase | Result |
|---|---|
| 0 to 4 | Done on branch `feat/coordinated-delegation`; `npm run verify` green after each integration |
| 5.1, 5.2 | Four multi-repository sandboxes added. Round 1: four new scenarios. Round 2: the two-satellites and parallel-checkout scenarios again, plus `forward-pt`, `express-en`, `new-pt`, and `discovery-en` as regression. Every executed flow reached its end; no repository or delegation text leaked into a single-repository flow |
| 5.3 | One critical code review: four critical, five important, and nine minor findings. All fixed except the stated limit in section 16 of the specification and finding M9 (a whole-repository scope written as `['*', '*/**']` is not reported as such) |
| 5.6 | `mkdocs build --strict` passed |
| 5.4, 5.5, 5.7 | Pending the owner's approval of the release |

Not run in this change: the `migrate-en` and `bugs-pt` sandboxes, whose skills did not change.
Not verified: a real second session through a multi-agent manager; Windows; Git older than 2.31.

Backlog found by the dry runs, not part of this delivery:

1. English paragraphs inside Portuguese skills (`reversa-requirements`, `reversa-plan`, `reversa-coding`, `reversa-new`, `reversa-code-express`, `reversa-clarify`) and two templates.
2. The helper returns `foreign_owner` when no flow is active and when the same session claims another flow; `invalid_request` names no field.
3. `reversa-to-do` describes the `[//]` mark in two ways.
4. `reversa-code-express` does not say which owner decisions a delta touches.
5. `reversa-add` never shows the unconfirmed default decisions.
6. Testing row precedence: see `DR-17` below.
7. `reversa-resume` aborts without naming `/reversa` or `/reversa-router` for a paused extraction.
8. `reversa-router`: a feature request during a partial extraction.
9. A direct request in a satellite has no record for the test tool decision.
10. Q9 of the specification: specs for the code of a satellite, as separate skills reached through routing.

### Reversa 1.13.0 release verification

All ten scenarios ran before the bounded review policy changed.
The last affected reruns covered `migrate-en`, `bugs-pt`, `express-en`, and `new-pt`.
The owner accepted those runs for 1.13.0 and directed that the later policy text not trigger another run.
The revised review gate, including the manual reviewer relay, was not exercised in a fresh-agent scenario.

The release review left one low wording finding open.
`DR-14` concerns inconsistent `Decision` section content; the template explicitly says no human approved the skip.

### Reversa 1.13.0 dry-run backlog

All source locations below refer to baseline commit `b195eec`.
These issues predate the release.
Items describe possible impact unless they name observed behavior.

1. `DR-01` — Medium — Screen skip records vs approval.
   `locales/en/agents/reversa-screen-translator/SKILL.md:70,147–153,197` forbids outputs before approval that the zero-screen path must write without approval.
   A headless migration can stall before Inspector or request an inapplicable approval.
2. `DR-02` — Medium — Late screen detection and skip re-entry.
   `agents/reversa-screen-translator/SKILL.md:87–89,114–153` detects zero screens after platform handling and does not recognize `mode: skipped` on re-entry.
   A new or resumed headless migration can request a platform choice or an approval that should not exist.
3. `DR-03` — Medium — Designer names the wrong next phase.
   `locales/en/agents/reversa-designer/SKILL.md:207` names Inspector, but `locales/en/agents/reversa-migrate/SKILL.md:38,123` puts Screen Translator first.
   Following the handoff can leave Inspector without the required screen decision and deviation records.
4. `DR-04` — Medium — Reconstruction parity criteria are outside its allowed reads.
   `locales/en/agents/reversa-reconstructor/SKILL.md:161–174,214` excludes parity criteria from planning but uses them to build module tasks.
   A plan can omit a parity test or substitute architecture criteria.
5. `DR-05` — High — Blank spec verdict can authorize an addendum.
   `agents/reversa-debugger-fix/SKILL.md:134–138` accepts a blank answer; `agents/reversa/references/modo-de-execucao.md:34–35` requires explicit approval.
   A blank can be mistaken for permission to change the effective spec.
6. `DR-06` — Medium — Debugger initialization and context creation disagree.
   `agents/reversa-debugger/SKILL.md:66–85,87,103` checks whether the root exists, but the context-first rule creates that root.
   The first use can omit the registry README and taxonomy.
7. `DR-07` — Medium — Debugger Fix requires both prior writes and a plan before any write.
   `agents/reversa-debugger-fix/SKILL.md:52,70,101` requires bug records and reproduction evidence before a plan that must precede every write.
   A literal reading blocks the diagnostic records needed to approve a repair.
8. `DR-08` — Low — Graph timestamps change on identical input.
   `agents/reversa-debugger-graph/SKILL.md:20,42` promises deterministic output but requires a generation timestamp.
   Regeneration produces diffs without a bug change.
9. `DR-09` — High — Restricted bug row eligibility is inconsistent.
   `agents/reversa-debugger-graph/SKILL.md:44–46,53,76` and `agents/reversa-debugger/references/bugs-readme-template.md:69` disagree on restricted bugs in generated views.
   A catalog can expose protected bug metadata to its readers.
10. `DR-10` — Medium — Express artifact limit excludes required execution records.
    `locales/en/agents/reversa-code-express/SKILL.md:178,234–246` limits writes to three artifacts but also requires progress, impact, and regression records.
    The agent can omit evidence needed to resume or synchronize changes.
11. `DR-11` — Medium — A completed feature can still trigger a replacement question.
    `locales/en/agents/reversa-requirements/SKILL.md:60–63,162` says to replace a completed feature but also to ask before replacing any previous record.
    The question can stop an unattended queue.
12. `DR-12` — Medium — Brainstorm and Pre-Spec name different handoff inputs.
    `agents/reversa-brainstorm/SKILL.md:123,133` names only `decision.md`; `agents/reversa-pre-spec/SKILL.md:119,135` passes both handoff files.
    Passing only the decision can omit scope, exclusions, and open questions.
13. `DR-13` — Low — Headless interaction contract lacks a reference.
    `locales/en/agents/reversa-migrate/SKILL.md:94` refers to an unnamed contract without a headless case.
    The agent can ask about a nonexistent UI or invent an interaction record.
14. `DR-14` — Low — The skipped-screen decision conflicts with its template.
    `locales/en/agents/reversa-screen-translator/SKILL.md:149` and `locales/en/agents/reversa-screen-translator/references/templates/screen_modernization_decision.md:16` disagree on the decision field.
    A skip record can imply a human decision that did not occur.
15. `DR-15` — Low — Inspector calls itself fifth.
    `locales/en/agents/reversa-inspector/SKILL.md:3` disagrees with the sixth position in the Migration pipeline.
    A reader cannot use the description to identify the position reliably.
16. `DR-16` — Low — Installed artifact list names a source-only path.
    `agents/reversa-migrate/references/expected_legacy_artifacts.yaml:2` names a canonical file that is not in the installed layout.
    An installed reader may try a missing path instead of using the local copy.
17. `DR-17` — Medium — Testing approval and detection compete.
    `locales/en/agents/reversa-plan/SKILL.md:40` allows `detected` on an unknown row even when the owner already approved the runner.
    The stack record can lose the distinction between owner approval and repository detection.
18. `DR-18` — Low — Generic New brief can be mistaken for the Express interview.
    `agents/reversa-new/SKILL.md:161,165–167` routes Express away from the general prompt, but the prompt does not label itself guided-only.
    Reading the sections out of order can repeat the brief question.
19. `DR-19` — Low — Express PRD can ask again for non-goals.
    `agents/reversa-new/SKILL.md:264,270` limits questions to gaps but also asks for explicit non-goals without mentioning known exclusions.
    The owner can be asked to repeat accepted Pre-Spec exclusions.
20. `DR-20` — Medium — The helper contract omits the generation type.
    `agents/reversa/references/modo-de-execucao.md:48–54` does not say to take `generation` as an opaque string.
    Coercing it produced `stale_generation` and prevented a helper write.
21. `DR-21` — Low — Debugger runner approval remains provisional.
    `agents/reversa-debugger-fix/SKILL.md:103` and `agents/reversa/references/owner-decisions.md:31–32,85` defer promotion of the approved runner.
    An agent reading only the Testing row can miss approval already recorded in owner decisions.
22. `DR-22` — Low — The scorer expects cases for absent external dependencies.
    `agents/reversa-spec-sdd/references/evaluation_rubric.md:84–86` can request external failure cases for an independent component.
    The author gets irrelevant work or an artificial scoring penalty.

### Release packaging follow-up

1. `RP-01` — Low — Publish the verified tarball, not the working tree.
   Run `npm publish <tgz>` with the checked artifact so npm records the verified SHA-512 integrity.
   Keep `agents/impeccable/scripts/impeccable.cmd` line endings consistent between Git and the working tree.
   In 1.13.0, the published integrity differs from the verified artifact.
