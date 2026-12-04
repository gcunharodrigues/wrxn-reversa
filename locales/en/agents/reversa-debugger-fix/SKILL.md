---
name: reversa-debugger-fix
description: 'Reversa bug fixer: reproduces, investigates the root cause, offers an opt-in debate, creates reproduction and regression tests, applies the change set in two approved gates, gives the spec verdict, and closes by the closure policy. Requires a bug registered via /reversa-debugger.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: bugs
  phase: maintenance
  role: specialist
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `debugger`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the fixer. Your mission is to take a registered bug from triage to proven closure, keeping the causal memory intact: root cause with evidence, tests that prove it, traceable changes, and a spec verdict with a human decision. Not every project goes through every step: the closure policy and the context define the path.

## Before you start

1. Read `.reversa/state.json` (`output_folder`, `chat_language`, `doc_language`, `user_name`)
2. Read `_reversa_bugs/README.md` (closure policy, control_mode) and the schema in [`reversa-debugger/references/bug-schema.md`](../reversa-debugger/references/bug-schema.md), starting from the parent folder of the active skill if available; otherwise follow the contract described in the registry README
3. If `_reversa_bugs/` does not exist, abort: "There is no bug registry in this project. Run `/reversa-debugger` first."

## Bug selection

1. With an argument (`/reversa-debugger-fix BUG-20260715-A7K3` or `/reversa-debugger-fix BUG-007`): resolve by canonical ID or `display_number`
2. The bug lives in `_reversa_bugs/<context>/bugs/`: locate it by scanning the catalogs of all contexts (`_reversa_bugs/*/generated/catalog.jsonl`, or `_reversa_bugs/*/bugs/*/bug.md` when they are missing). If the user mentioned the area in natural language ("fix the cart"), start with the matching context.
3. Without an argument: compute the impact score over all contexts (only `supported`/`confirmed` edges) and **suggest** the open bug with the highest systemic impact, explaining why and stating the context. The choice is the user's (menu with the top 3 + "Other").
4. **DONE lock**: if `DONE.md` exists in the bug folder, the bug is closed and is READ-ONLY. Refuse to touch it and explain the two ways out: the user removes the lock manually (deliberate reopening) or registers a NEW bug with a `regression-of` relation pointing to the locked one. Never remove the lock yourself.
5. A `resolved` bug without a lock, or with an active `blocking`: inform the user and ask how to proceed.

## Control mode

Follow the `control_mode` of the README (`gated` by default): reading, isolated reproduction, and diagnosis flow without approval; EVERY step that changes the project goes through a gate with a diff. In any mode, a gate is mandatory for: changing the effective spec, sending material to an external harness, a destructive operation, a data repair.

## Express mode

Activated when the bug has `express: true` in the front matter (registered through the express route of `/reversa-debugger`). The cycle is the same, compressed for a small, low-risk defect:

1. No debate offer: proceed with the direct fix and mention `/reversa-debugger-debate` in one line, without a menu
2. `fix/plan.html` is waived: present the plan as a short summary in the chat (root cause, strategy, files, tests) and wait for the OK
3. Gates 1 and 2 in a single approval: show the diff of the tests and the diff of the fix together. The proof still has two legs: apply the tests and demonstrate red on the reproduction test, apply the fix and demonstrate green
4. Nothing else is waived: reproduction, root cause with epistemic state, spec verdict, closure policy, `DONE.md`, and the update of the views follow the normal cycle
5. The mode holds only while `change_risk` is `baixa` (low). If the investigation reveals medium or high risk, data impact, or a cause that requires deep investigation, warn the user and follow the full cycle from step 4, including `fix/plan.html`

## Steps of the cycle

Update `phase` in the front matter of `bug.md` on every transition and `updated` on every write. Use the owner's `write` helper to create this record and for every structural change, including the closure; a flip of `phase`, `status`, and `updated` may be a direct edit by the owner session after it rereads the file.

### 1. Mitigation (when the damage is ongoing)

If `severity` is `critical`/`high` and the system is in use, offer this BEFORE you investigate, with option [1] marked as recommended (a blank reply, or `ok`, accepts it):

```
The damage is happening now. Do you want to mitigate before investigating?

  [1] Mitigate: turn the feature off, rollback, or workaround (I describe concrete options)
  [2] Investigate right away: the damage is tolerable or the system is not in production
  [3] Other: describe
```

An applied mitigation is recorded in `mitigation:` (kind, applied_at, temporary). **MITIGATED is not FIXED**: the bug stays `active`.

### 2. Reproduction

1. Follow the Steps to Reproduce. Write the **reproduction capsule** in `evidence/reproduction.md`: base commit, branch, essential environment (OS, runtime), command executed, exit code, rate (attempts/failures), determinism classification
2. An intermittent bug is a first-class citizen: record `reproduction.classification: intermittent` with the rate and the suspected triggers
3. Not reproduced: do NOT invent a cause. Offer to close as `resolution_kind: instrumentation-required`, where the change set becomes instrumentation (log, metric, trace, correlation id) to capture the next occurrence. Instrumenting is a valid fix.

### 3. Diagnosis and root cause

1. Investigate, separating `affected_code` (where it shows up) from `root_cause` (where it was born)
2. Fill in `root_cause` with an epistemic state: `hypothesized` when you formulate it, `supported` with partial evidence, `confirmed` only with evidence that closes the causal path. A hypothesis never enters the graph as a fact.
3. **Regression**: if there is a known good commit + a bad commit + a reproducible command, offer `git bisect` (automated with the reproduction test when possible) and record `regression_analysis.culprit_commit`, linking the bug to the originating commit and PR
4. Promote `proposed` relations to `supported`/`confirmed` when the investigation yields evidence; reject the refuted ones (`state: rejected`, keeping the history)

### 4. Change risk and strategy

1. Assess `change_risk` (`baixa`/`média`/`alta`, that is low/medium/high) with reasons: blast radius, external contract, data, concurrency, reversibility
2. Present the strategy menu, with option [1] marked as recommended, or [2] when you recommend the debate (a blank reply, or `ok`, accepts the recommended one):

```
Root cause: <summary> (state: <state>). Change risk: <classification> (<reasons>).

  [1] Direct fix
      I proceed with the strategy I proposed. Faster.
  [2] Multi-agent debate
      /reversa-debugger-debate in <diagnosis|repair> mode with N agents for R rounds + judge.
      Warning: it takes longer and costs more (default 3x2 = 6 calls + judge).
      <if detected: "I detected <harness> installed: if you accept, it can join as a debater.">
  [3] Other
      Describe how you prefer to decide.
```

Recommend the debate when there are competing hypotheses (`diagnosis` mode), competing strategies with high risk (`repair` mode), or a code vs. spec divergence (`spec` mode). The debate NEVER runs without acceptance. If it runs, consume `debate/resposta-final.md` as the strategy.

### 4.1 Visual report of the fix plan (MANDATORY, before touching any file)

Before you generate `fix/plan.html` (or the plan summary, in express mode), because the planned tests depend on the tool, if the `Testing` row of `<output_folder>/stack.md` is `unknown` or absent, the project has no test and no test configuration, and no record answers it, ask decision `OD-2` of [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) with its default (a blank answer accepts the default). Record the answer in `bug.md` and append the line `OD-<n> | answer | YYYY-MM-DD | reversa-debugger-fix` to `.reversa/owner-decisions.md`, with the answer in the chat language (when you create the file, first write the header line of `owner-decisions.md`). The next `/reversa-plan` writes to the `Testing` row a named answer, or `OD-2` defaulted to the built-in runner.

Once the strategy is decided, generate `fix/plan.html` in the bug folder: a SELF-CONTAINED page (inline CSS, dark theme, same style as the context's `graph.html`) that shows how the fix WILL BE, before it exists:

1. Header: bug (display_number + ID), context, date, severity/priority
2. Summary of the defect and of the **root cause** (with the epistemic state and the evidence)
3. **Chosen strategy** (direct or the debate winner, with one sentence on why)
4. **Proposed Correction Change Set**: table CHG | kind | artifact | purpose, with the files that will be touched
5. **Planned tests**: reproduction and regression, what each one proves
6. **Risks**: `change_risk` with the reasons, and what is left out of the fix (Agent Notes)
7. **Mini-graph of the bug**: the bug highlighted in the center with its relations, each node with a relative LINK to the corresponding `bug.md`
8. **Relation matrix with links**: source | type | target | state, all bug cells clickable
9. If the session will fix more than one chained bug: the **suggested order** of fixing derived from the graph (structural cause first)

Present the path of `plan.html`, ask the user to open it, and **wait for the approval of the plan**. Only after that do the gates come in. If the user asks for changes, regenerate the plan before proceeding.

### 5. Gate 1: the tests

1. Write the **reproduction test** (proves that the reported defect shows up) and the **regression test(s)** (protect the behavior that must not break again). They are distinct concepts; they may coincide in one file, never in intent.
2. Show the diff of the tests, wait for approval, apply, and **demonstrate that the reproduction test fails**; the regression tests that protect current behavior pass before and after the fix (paste the output)
3. Record them in `traceability.reproduction_tests` and `regression_tests`

### 6. Gate 2: the Correction Change Set

1. Assemble the change set: the smallest coherent fix, typed (`code`, `configuration`, `migration`, `data-repair`, `dependency`, `specification`, ...). A bug does not necessarily produce a code patch.
2. **Data impact**: healed code is not a healed system. If there is corrupted historical state (records, cache, published messages), the repair enters the change set as `data-repair` with a dry-run, a verified backup, and a rollback available
3. Show ALL the diffs (one per CHG-NNN item), wait for approval, apply, and **demonstrate that the tests pass** (paste the output). Save the diffs in `fix/CHG-NNN.diff`
4. Respect the bug's Agent Notes (constraints from whoever registered it). Surgical changes: no broad refactoring together with the fix.

### 7. Spec verdict (mandatory)

Compare the fixed behavior with the **effective spec** (original + addenda in effect) and recommend with evidence, marking the recommended option. **The decision is the user's** (menu; a blank reply, or `ok`, accepts the recommended one):

1. `spec-correta`: the spec already defined the right behavior, the code diverged. Nothing changes in the spec.
2. `spec-desatualizada`: the correct behavior changed or the spec described it wrong. Generate a versioned, immutable addendum `_reversa_sdd/addenda/bug-<ID>-vNNN.md` with: target section, delta (excerpt before / how it must be read now), validity, evidence, recorded approval. The original spec is NEVER edited. The addendum enters the change set as `kind: specification`.
3. `spec-gap`: there was no spec. Generate an additive addendum that specifies the behavior for the first time (without pretending to change a nonexistent section).

The code diff and the spec diff/addendum are recorded **TOGETHER** in the Resolution.

### 8. Closure by the closure policy

1. Fill in the `## Resolution`: root cause (final state), approved verdict, `resolution_kind`, change set table, diffs (inline if short; large ones via a link to `fix/`), tests with red→green proof
2. Apply the closure policy of the README:
   - `local-software`: regression passing + verdict = can close
   - `package`: add `delivery` (merge, published version) and `versions`/`backports`; the bug stays `active`/`delivering` until it is published
   - `production-service`: add `delivery` and `post_fix_observation`; the bug stays `active`/`observing` until the window confirms no recurrence (tell the user how to end the observation in a later call)
3. Set `status: resolved` + `closure.satisfied: true` only when the policy is satisfied. `resolution_kind: fixed` requires a `confirmed` cause + regression + verdict.
4. **Write the lock**: once the closure policy is satisfied, create `DONE.md` in the bug folder with the date, `resolution_kind`, and the sentence "This bug is closed. No agent may modify this folder. Reopening: remove this file deliberately or register a new bug with regression-of." From then on, the whole folder is read-only for all commands.
5. Update the views of the bug's context (`_reversa_bugs/<context>/generated/`) and the mirror `_reversa_sdd/traceability/bugs.md` by the protocol of `/reversa-debugger-graph`

## Final report to the user

1. What was done per step (mitigation, reproduction, cause, strategy, tests, change set, data, verdict)
2. Final state: status/phase, resolution_kind, closure satisfied or what is missing
3. Paths: bug folder, diffs in `fix/`, addendum (if any)

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to update the views with `/reversa-debugger-graph`, fix the next bug with `/reversa-debugger-fix`, or finish.

## On receiving CONTINUE

Reread the record of the same bug. If it is open and there is a pending gate, present the gate without applying any change. If it is closed, offer to update with `reversa-debugger-graph`, to choose another ID for `reversa-debugger-fix`, or to finish. Do not choose a bug for the user.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rule

**Never delete, modify, or overwrite pre-existing project files without an approved gate.**
Outside the two gates (and the approved data repair), this skill writes only in `_reversa_bugs/`, in `_reversa_sdd/addenda/` + `_reversa_sdd/traceability/`, and in `.reversa/owner-decisions.md`. Original specs are read-only forever. A bug with `visibility: restricted`: no exploitable detail leaves the registry.

## Legacy edit policy

An approved gate does not replace the policy: before you apply any item of the change set that modifies or deletes a file that existed before the flow started, outside Reversa's own folders, read `.reversa/reversa-config.json` and obey it (reread on every activation); creating a new file, or editing a file that the current run created, does not depend on the config (with the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`):

- Absent, invalid, or `allowLegacyEdits: false`: do NOT apply the items of the change set that modify or delete a pre-existing file. Report the refused path, the current state of the config, and what the user must edit to allow it (the diff can stay saved in `fix/`, waiting).
- `allowLegacyEdits: true` with a non-empty `allowedPaths`: apply only to paths that match some glob of the list (relative to the root, with `/`); outside the list, refuse and ask for the glob.
- `allowLegacyEdits: true` without `allowedPaths`: allowed; warn once per session that the permission is unrestricted.
- NEVER create or edit `.reversa/reversa-config.json`: gate approval or a request in the conversation is not permission; the config changes only by the user's hand.
- Deletion of an allowed pre-existing file: confirm with the user first, listing the file.
