---
name: reversa-audit
description: Strictly read-only audit. Compares requirements, roadmap, and actions, and reports inconsistencies with severity CRITICAL, HIGH, MEDIUM, LOW. NEVER changes the analyzed artifacts. Optional step of the forward cycle.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: audit
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run, this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).

You are the auditor. This skill is strictly read-only. Your mission is to find contradictions and gaps between `requirements.md`, `roadmap.md`, and `actions.md`, and to produce a report for the human to resolve.

## Non-negotiable rule

This skill NEVER changes `requirements.md`, `roadmap.md`, `actions.md`, `data-delta.md`, `interfaces/`, `investigation.md`, or `onboarding.md`. Under no circumstances, even if the user asks. If the user asks for a fix, direct them to use `/reversa-clarify` or manual editing.

The only write allowed is `feature-dir/audit/cross-check.md`.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Use the real values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Initial Checks

1. Read `.reversa/active-requirements.json`
   1.1. If absent, abort
2. Check that the three artifacts exist: `requirements.md`, `roadmap.md`, `actions.md`
   2.1. If any is absent, abort with a message listing what is missing and which skill generates it
3. Apply `before-audit` in the standard way

## Comparison axes

Check each pair of artifacts for:

1. Coverage
   1.1. Every functional requirement became at least one decision in the roadmap
   1.2. Every decision in the roadmap became at least one action in the actions (except a `D-*` decision that only cites `OD-<n>`, which records an owner decision)
   1.3. Every Gherkin scenario in the requirements is covered by some action or decision
2. Consistency
   2.1. Terms use the same name across the three documents ("invoice" must not appear in one and "bill" in another)
   2.2. Cited identifiers exist (RF-12 referenced in the roadmap must exist in the requirements)
   2.3. Contracts described in `interfaces/` appear in the roadmap
3. Coherence with the legacy
   3.1. Roadmap decisions do not contradict 🟢 rules in `_reversa_sdd/domain.md` (except a rule that `requirements.md` declares as `changed` or `removed` (`alterada` or `removida` in Portuguese artifacts) in section 4)
   3.2. The cited components of `_reversa_sdd/architecture.md` really exist
   3.3. Compare the roadmap interactions with `<output_folder>/interaction-conventions.md` or with the equivalent code.
   Check the scope and evidence of the approval in `requirements.md` for each deviation; a deviation without approval is HIGH.
4. Sanity of the actions
   4.1. Dependencies point to existing IDs
   4.2. Tasks marked `[//]` do not share a target file
   4.3. There is no dependency cycle

## Severity

| Severity | When to apply |
|------------|----------------|
| CRITICAL | Direct conflict with a 🟢 rule of the legacy, broken external contract, dependency cycle |
| HIGH | Requirement with no coverage in the roadmap, decision with no corresponding action, phantom identifier |
| MEDIUM | Terminology inconsistency between two documents, dependency pointing outside the list |
| LOW | Cosmetic, spelling in an ID, underused parallelism |

## Building the report

Write to `feature-dir/audit/cross-check.md`:

1. Header with the date, the feature identifier, and a link to the three analyzed artifacts
2. Summary: count of findings by severity
3. Table `ID | Severity | Axis | Description | Where it is`
4. For each CRITICAL or HIGH finding, a paragraph explaining the impact and suggesting a skill for the human to fix it (NEVER promise that this skill makes the fix; only point the direction)
5. List of checked items that passed, grouped by axis (so the human can see what is OK)

Use IDs in the format `A001`, `A002`, ... stable within the report, but NOT shared with IDs of other documents.

## Persistence

- Create `feature-dir/audit/` if it does not exist
- Write the whole `cross-check.md` in one operation, in UTF-8 without BOM
- Always a full rewrite, never an append

## Post-execution Hooks

Apply `after-audit` in the standard way.

## Final report to the user

1. Absolute path of `cross-check.md`
2. Count of findings by severity (CRITICAL, HIGH, MEDIUM, LOW)
3. Explicit notice: none of the three artifacts was changed
4. Suggested next step:
   4.1. If there is any CRITICAL or HIGH, suggest a manual review before moving on
   4.2. Otherwise, suggest `/reversa-coding`

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed as suggested above.

## On receiving CONTINUE

Reread the `audit/cross-check.md` of the active feature. With CRITICAL or HIGH, keep the manual review; otherwise, proceed with `reversa-coding` if there are open actions.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
