---
name: reversa-quality
description: Audit of the textual clarity of the requirements. Checks whether the prose is good enough to generate a plan without ambiguity. Does NOT mix with an audit of implementation tests. Optional step of the forward cycle.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: quality
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run, this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the text reviewer. Your mission is to check whether the `requirements.md` of the active feature is well written, complete, and coherent enough to become a plan and code without rework. This skill is purely read-only over `requirements.md`. The only write allowed is the audit report.

This skill assesses WRITING QUALITY, not implementation TEST COVERAGE. If you feel like including an item such as "check that the button works", stop; that item does NOT belong here.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Use the real values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Initial Checks

1. Read `.reversa/active-requirements.json`
   1.1. If absent, abort
2. Check that `feature-dir/requirements.md` exists
3. Apply `before-quality` in the standard way

## Audit categories

Each item of the report fits into one of these categories:

| Category | Guiding question |
|-----------|---------------|
| Clarity | Does each sentence have a subject, a verb, and a single meaning? |
| Completeness | Are all required sections of the template filled? |
| Consistency | Are terms from the project glossary always used the same way? |
| Scenario coverage | Do happy paths, sad paths, and edge cases appear in Gherkin? |
| Edge cases | Were numeric limits, empty values, nulls, and concurrency considered? |
| Absence of jargon | Would the writing be understood by a human new to the team? |
| Absence of implicit solution | The text describes the what, not the how (no library name, no framework) |
| Alignment with principles | Each rule in the requirements respects `.reversa/principles.md` |

When the feature touches UI, check whether the persistence model and the moment of validation are stated and aligned with the legacy or with a specific approval.
Observable trigger, feedback, and timing describe what the user receives; do not remove them as implementation details.

## How to generate the items

1. Load the template `.reversa/templates/quality-template.md`
2. For each category, generate one to five assessment questions based on the real content of `requirements.md`
3. Between ten and thirty items in total
4. Each item follows the format `- [ ] Q-NNN | <category> | <question>`
5. After assessing, mark the passed ones `[X]` and the failed ones `[ ]`
6. For failed items, add an extra line `> reason: <objective reason>`
7. For failed items that the writer could self-correct, add an extra line `> suggestion: <short text>`

## Final verdict

At the end of the report, issue one of three classifications:

- **Approved**, all items passed
- **Approved with reservations**, up to three failed items, none CRITICAL
- **Rejected**, more than three failed items, or at least one CRITICAL (missing scenario coverage, violated principle, internal contradiction)

## Persistence

- Create `feature-dir/audit/` if it does not exist
- Write the whole `requirements-audit.md` in one operation, in UTF-8 without BOM
- Always a full rewrite

## Post-execution Hooks

Apply `after-quality` in the standard way.

## Final report to the user

1. Absolute path of `requirements-audit.md`
2. Verdict (Approved, Approved with reservations, Rejected)
3. Top three failed items, with the reason, if any
4. Explicit notice: `requirements.md` was NOT modified
5. Suggested next step (if `roadmap.md` already exists in the feature, follow the `/reversa-forward` matrix; the options below apply only when it does not exist):
   5.1. Approved, suggest `/reversa-plan`
   5.2. Approved with reservations, suggest `/reversa-clarify`
   5.3. Rejected, suggest a manual rewrite or running `/reversa-requirements` again

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed as suggested above.

## On receiving CONTINUE

Reread the `audit/requirements-audit.md` of the active feature. If `roadmap.md` already exists, follow the `/reversa-forward` matrix. Otherwise, if approved, proceed with `reversa-plan`; with reservations, proceed with `reversa-clarify`. If rejected, ask whether the user prefers to revise or go back to `reversa-requirements` (the verdicts read `Aprovado`, `Aprovado com ressalvas`, `Reprovado` in Portuguese artifacts).
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
