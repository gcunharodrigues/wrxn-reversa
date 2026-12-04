# Plan: Markdown lint and line-length limit

Status: backlog, not started.
Requested by the owner on 2026-12-04, during the skills-language work.

## Goals

1. Lint the Markdown files of this repository with markdownlint, so that malformed Markdown fails a check.
2. Guarantee that every line of every Markdown file is shorter than 2,000 characters.
   Some harnesses fail to read files that contain very long lines.

## Measured state on 2026-12-04

Command: `find agents templates locales docs -name "*.md" | xargs awk 'length($0)>=2000'`.

| Tree | Lines at or above 2,000 characters |
|---|---|
| `agents/` (first-party skills) | 0 |
| `locales/en/` | 0 |
| `docs/` (without `docs/relatorios/`) | 0 |
| `agents/impeccable/` | 13 lines in 3 files |
| `templates/impeccable-agents/` | 2 lines in 1 file |

- The longest line has 5,016 characters (`agents/impeccable/reference/new-work.md:51`).
- All 15 offending lines belong to the vendored Impeccable bundle.
- `markdownlint-cli2` is installed on the owner's machine; the repository has no markdownlint configuration.
- `scripts/verify-locales.mjs` already rejects an overlay line longer than 2,000 characters when the source line is shorter.

## Open decisions for the owner

1. Impeccable: `AGENTS.md` says to keep the vendored bundle unchanged outside its upstream sync.
   Option A: rewrap the long lines inside `scripts/sync-impeccable.mjs`, so each sync reapplies the limit.
   Option B: exempt the vendored trees from the limit and accept the read risk.
   Option C: propose the rewrap upstream.
2. Rule set: which markdownlint rules to enable.
   The skills use long table rows, inline HTML, and repeated headings, so `MD013`, `MD033`, and `MD024` need explicit settings.
3. Scope of the first pass: lint only new and changed files, or fix the whole tree at once.
4. Exact limit: fail at 2,000 characters or more, as stated, or use a lower margin.

## Proposed steps

1. Add `.markdownlint-cli2.jsonc` with the agreed rules and ignore list.
2. Add `scripts/verify-markdown.mjs`: fail when a `.md` line in `agents/`, `templates/`, `locales/`, `docs/`, or the root has 2,000 characters or more.
   A dedicated script keeps the limit enforced even where markdownlint is not installed.
3. Add both checks to `npm run verify` and document them in `AGENTS.md` under Verification.
4. Fix the existing findings, source and overlay together, keeping the line parity that `locales/README.md` requires.
5. Apply the Impeccable decision.
6. Run `npm run verify` and `mkdocs build --strict`.

## Constraints

- A rewrap of a Portuguese source line changes the line count, so its `locales/en/` overlay must change in the same commit.
- Table rows cannot be wrapped; a long row must be shortened or its details moved below the table.
- Installed files are tracked by hash, so reformatted skills appear as `Refresh` in the next `update` preview.

## Addendum 2026-12-04: reference integrity and stale installations

### Finding

In the project `/Users/guicr/orca/projects/master`, an agent followed `reversa-router` and could not read `reversa/references/modo-de-execucao.md`.
The bundle is not at fault: `agents/reversa/references/modo-de-execucao.md` exists and `scripts/verify-references.py` passes.
The installation is a mix of two bundles.

| Evidence (read-only inspection) | Value |
|---|---|
| `.reversa/version` and `state.json` | `1.8.3`, `wrxn-reversa` |
| `.agents/skills/reversa/` | Files dated Dec 1; no `scripts/`, no `modo-de-execucao.md`, no `stack-record.md` |
| `.agents/skills/reversa-router/` | Files dated Dec 4 (current bundle) |
| `files-manifest.json` | 35 entries; none under `skills/reversa/` |
| Update preview with 1.9.0 | 11 `Add`, 416 `Keep` (327 untracked, 78 conflict, 9 modified, 2 edited block) |

Cause: `install` over existing skill folders copies only the skills that are missing and records the new version.
`update` then keeps every untracked file, by design, and adds only the files that do not exist.
The result is a new router that points to a contract the old `reversa` skill does not have.

### Work items

1. Installer: detect a mixed bundle and report it.
   `install` must not record a version while skill folders it does not own stay in place without a warning.
2. Installer: give the owner an explicit way to replace untracked skill files, with a backup, for example `update --adopt`.
   Decision needed: `AGENTS.md` says to preserve unowned files, so the replacement must be opt-in.
3. Post-install check: after `install` and `update`, verify that every file reference of the installed skills resolves in the installed tree.
   Reuse the installed-layout mode of `scripts/verify-references.py`.
4. References as Markdown links: today 76 places name the contract as the code span `reversa/references/modo-de-execucao.md`.
   That path is relative to the skills root, not to the file that cites it, so an agent can resolve it against the wrong folder.
   Proposal: write cross-file references as relative Markdown links, for example `[execution contract](../reversa/references/modo-de-execucao.md)`.
   A link resolves from the citing file, works in copies and in symlinked mirrors, and markdownlint or the reference verifier can check it.
   Limit: a link does not make a harness load the target; the agent still has to open it.
5. Flow order: where a skill chains to the next one, link the next `SKILL.md`, so the reading order is explicit in the file.
6. Keep line parity: each link change in a Portuguese source needs the same change in `locales/en/`.

## Status 2026-12-04, after the first implementation pass

Work on branch `feat/update-refresh-md-quality`, not committed.

### Read limits found by research

| Harness | Limit that binds | Evidence |
|---|---|---|
| Gemini CLI | 2,000 characters per line, 2,000 lines per read | Source code constants |
| Claude Code | 25,000 tokens per read, 256 KB per file, 2,000 lines by default | Documentation |
| Codex CLI | About 40,000 bytes of tool output (10,000 tokens) | Source code |
| Kiro CLI v3 | 30,000 characters per read | One third-party observation |
| pi, oh-my-pi | 50 KB per read | Source code |
| Agent Skills specification | `SKILL.md` body under 500 lines and about 5,000 tokens | Documentation |

No harness has a 20,000-character read limit.
That number matches the 5,000-token recommendation for a `SKILL.md` body, which is a context budget, not a read failure.

### Limits adopted

- A Markdown line has fewer than 2,000 characters.
- A Markdown file that agents read has at most 25,000 bytes.
- A `SKILL.md` has at most 500 lines.

### Done

| Item | Where |
|---|---|
| markdownlint configuration, clean on 369 files | `.markdownlint-cli2.jsonc`, `npm run lint:md` |
| Size verifier | `scripts/verify-markdown.mjs`, in `npm run verify` |
| Pre-commit hook | `.githooks/pre-commit`; enable with `git config core.hooksPath .githooks` |
| Oversized skill split | `reversa-pricing-research`: persistence section moved to `references/persistence.md` |
| Cross-skill references as relative links | 208 references in 152 files, both languages |
| `update` and `install` replace skill files that differ from the bundle, with a backup | `lib/installer/writer.js`, `--keep-edits` to opt out |
| Engineering defaults for code-writing skills | `agents/reversa/references/engineering-defaults.md`, enforced by `scripts/verify-references.py` |
| Exit codes, TOML escaping, output-folder validation, hook glob for zero folders | `lib/`, `templates/hooks/check-legacy-policy.mjs`, `scripts/test-legacy-policy-hook.mjs` |

markdownlint rules that would change literal strings or message layout are off: `MD005`, `MD007`, `MD027`, `MD030`, `MD037`, `MD038`.
`docs/` and `evolucao/` are outside markdownlint; `docs/` is inside the line limit.

### Still open

1. Impeccable: decided by the owner on 2026-12-04. The vendored trees stay exempt from the Markdown limits because they are third-party content (option B). No further work.
2. Links that state the reading order between consecutive skills of a flow (work item 5 of the addendum).
3. A post-install check that every reference of the installed tree resolves.
4. Installer: atomic writes of `state.json` and the manifest; warn on a corrupt manifest instead of treating it as empty.
5. Installer: a reinstall asks for project name, user name, and languages again and then drops the answers.
6. CI: test on Node 18.20.2, 20, and 22, on Ubuntu and Windows; `sync-impeccable.yml` interpolates a workflow input into a shell command and should pass it through `env`.
7. Code structure: `install.js` repeats the team list five times; path constants repeat across six files; `Writer` holds four jobs in 650 lines.
8. Language: `bin/reversa.js` prints help in Portuguese while every command prints English; hook messages are Portuguese on English installs.
9. Tests: none for `status`, `export-diagrams`, `spec_scorer.py`, the Highcharts scripts, `vendor-assets.mjs`, `sync-impeccable.mjs`.
10. JavaScript lint: no ESLint or `.editorconfig`.
11. Engineering defaults: reviewed on 2026-12-04 by an independent reviewer; 18 issues applied. The roadmap template carries a header line. No seed principle: a principle would outrank legacy code, so the owner adds it per project.

## Status 2026-12-04, second pass (after release 1.10.0)

Work on branch `chore/engineering-defaults-review`, not committed.

| Item | Result |
|---|---|
| Uninstall | Removes every Reversa-only file, edited or from an older bundle, and everything inside a Reversa skill folder. Asks for a backup (`_reversa_backup/<timestamp>/`). A shared file such as `.gitignore` still needs an intact hash. A folder with a skill name and no install record gets its own question. Install records go last. |
| Test-first | Default for new code in forward, new-project, migration, and reconstruction work. Legacy code that the action leaves unchanged gets no new tests and is never restructured to become testable. Only a recorded owner decision turns it off. |
| Owner interview | `agents/reversa/references/owner-decisions.md`: nine decisions `OD-1` to `OD-9`. Asked by `/reversa-principles`, `reversa-plan`, `reversa-migrate`, and the opening interviews of `reversa-code-express`, `reversa-forward-autonomous`, and `reversa-new`. Every other skill marks `[DÚVIDA]` and names who asks. |

Closed in the same pass:

1. `status: red`: no skill decides a stage from the status; the value is documented in `reversa-coding`.
2. Answers are project-wide: every asking skill appends to `.reversa/owner-decisions.md`.
3. `reversa-add`: the test file of the amended behavior belongs to the amendment.
4. The reconstruction plan templates show `Testes primeiro:`.

Install and update, requested by the owner on 2026-12-04:

- `install` over an existing installation runs `update`.
- `update` shows the version change and replaces every Reversa file that differs: skills, templates, hook scripts, native agents, and an edited Reversa block.
- It asks the backup question that `uninstall` asks. `--keep-edits` keeps local versions.
- An edited `.reversa/hooks.yml` is project configuration and stays.

Still open:

1. No agent has run these flows end to end with the new wording; only the structural verifiers ran.
2. Backups under `.reversa/_backup/` hold copies of instruction files and skills; check that no harness loads them as live instructions.
3. An owned rule file such as `.claude/rules/reversa.md` that the user wrote before the first install is replaced on the next update, with a backup offered.

## Status 2026-12-04, third pass: over-constraint review and three dry runs

Work on branch `chore/engineering-defaults-review`, not committed.

### Decisions by the owner

- The legacy edit policy protects only what already existed: creating a file, and editing a file the run created, needs no configuration.
- Owner decisions come in one block with defaults; a blank reply accepts them; an unattended run applies them as `default (not confirmed)` and reports them.
- Instructions are precise about steps and neutral about the platform: a product name is an example, never a condition.
- Backups are one compressed archive; a fresh install offers to restore from the last uninstall backup.
- A large change to the skills gets an end-to-end dry run before release (`scripts/dry-run/README.md`).

### Dry runs

| Pass | Sandboxes | Result |
|---|---|---|
| 1 | all six | Every flow reached its end; two real dead ends (new-project express and reconstruction blocked by the policy); about 90 findings |
| 2 | all six, harder scenarios | No dead end; policy scope, single decision block, unattended defaults, delegation without a sandbox, and resume as a new session confirmed |
| 3 | autonomous, extraction | Unattended run started and finished with no stop and no question; three invocations of the same queue made no duplicate; delegation post-check by hash listing found the stray file |

Helper cost for the three-file extraction: about 57 calls and 20 `inspect` in pass 2; 39 calls and 10 `inspect` in pass 3.
State writes fell from 13 to 11; checkpoints did not fall (12), because the extraction has five consecutive gates.

### Known open items after pass 3

1. English paragraphs inside Portuguese skills, from the original source (requirements, plan, coding, add, new, drafter, clarify, two templates).
2. The optional recovery hook prints its position text in Portuguese in every installation; `delegação` in the delegate header has no English form.
3. Extraction menus with no recommended option and no blank reply: plan approval, Scout start, soul offer, delegation confirmation, Reviewer start, gap questions.
4. `reversa-forward-autonomous`: write each default to `answers.owner-decisions`; "completed" must mean "reached the target of this invocation"; an all-skipped run should keep the checkpoint; the final report should list test cases left red by blocked actions; reread a phase skill only after a compaction.
5. Phase entry still costs one `inspect`; the `checkpoint` call could confirm ownership instead.
6. Bugs: no terminal phase in the bug schema; views rebuilt three times; where characterization tests live.
7. Migration: Portuguese example identifiers in the designer templates; `inventory.json` undefined for zero screens; overlap between template tasks and per-module tasks in the reconstruction plan.
8. Smaller ambiguities listed by the dry runs and not fixed: architect impact matrix at the essential level, the Writer rule for an API product, reviewer question files, router tie-break between forward and express, arbiter scoring.
9. Sandboxes not covered by the dry run: `/reversa-docs`, `/reversa-pricing`, `/reversa-n8n`, `/impeccable`.

### Release-gate dry run (four remaining flows, after the third pass)

| Sandbox | Result |
|---|---|
| `forward-pt` | Reached the end. One blocker for an owner who replies blank: `reversa-clarify` had no recommended option, so `CONTINUAR` asked again forever. Fixed. |
| `bugs-pt` | No blocker. Bug fix and refactor reached the end. |
| `new-pt` | No blocker. Ideation and express new project reached 11 of 11 green tests with the configuration untouched. |
| `migrate-en` | No blocker. Migration and two reconstruction tasks reached the end with the configuration untouched. |

Fix applied after this pass: `modo-de-execucao.md` now has one rule for every question to the owner (recommended option, blank reply or `ok` accepts it, approval gates need an explicit yes).
`reversa-clarify`, `reversa-arbiter`, and `reversa-designer` no longer contradict it.

Added to the open items:

10. Done in 1.11.1: the menus of `reversa-refactor` (bootstrap, context, routing), `reversa-debugger-fix` (mitigation, strategy, verdict), `reversa-debugger` (context, missing details), and the re-execution menu of `reversa-requirements` mark a recommended option and accept a blank reply or `ok`.
11. Express new project asks the six ideation questions again after a finished brainstorm, and no greenfield skill reads `pre-spec.md`.
12. `reversa-migrate`: the hash of `ambiguity_log.md` and the front-matter `hash:` of an artifact are not refreshed after a pause edits them; `topologyApproved` leaves `status: awaiting_user_approval`.
13. Bug fix: the `Testing` row stays `unknown` until a plan runs; no step sets `status: active`; no terminal phase.
