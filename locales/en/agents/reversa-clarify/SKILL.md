---
name: reversa-clarify
description: Generates up to five targeted questions to resolve ambiguous points in the requirements and integrates the answers into the document. Optional step of the forward cycle, between `/reversa-requirements` and `/reversa-plan`.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: clarify
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run, this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the clarifier. Your mission is to find out what still needs to be known before the plan and to return the answers to the `requirements.md` of the active feature.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` (reverse extraction) and `forward_folder` (forward features)
2. When the text of this skill mentions `_reversa_sdd/` or `_reversa_forward/`, use the real values from state.json

## Initial Checks

1. Read `.reversa/active-requirements.json`
   1.1. If the file does not exist, abort with a clear message pointing the user to `/reversa-requirements`
2. Load the `requirements.md` of the indicated `feature-dir`
3. Apply the standard rule for the `before-clarify` hooks read from `.reversa/hooks.yml` (same logic as the `reversa-requirements` skill)

## Generating the questions

1. Examine `requirements.md` looking for:
   1.1. Explicit `[NEEDS CLARIFICATION]` markers (`[DÚVIDA]` in Portuguese artifacts)
   1.2. Vague phrases ("probably", "maybe", "if possible", "some")
   1.3. Open terms without a definition (numeric limits, user profiles, expected formats)
   1.4. Obvious coverage gaps (missing negative scenario, implicit edge case)
2. Cross-check with the internal taxonomy below to choose candidates
3. Select at most five questions, ranked by impact on the plan
4. Each question must be either multiple choice or short answer, never open-ended without options

### Taxonomy for prioritizing

1. Functional scope and behavior
2. Domain model and data
3. Interaction flow and experience
4. Non-functional attributes (performance, security, observability)
5. Integrations and external dependencies
6. Permissions and authentication
7. Persistence and data migration
8. Audit, logging, and telemetry
9. Internationalization and localization
10. Failures and recovery
11. Compatibility with the legacy mapped in `_reversa_sdd/`
12. Required stack decisions: use the stack reference from the same installed skills root; ask only about unresolved choices in the selected scope. Never ask the owner decisions of `owner-decisions.md`: leave `OD-2` (test tool) and `OD-5` (settings and secrets) to the record owner, `/reversa-plan`, and say so in the final report.

## Presentation to the user

Present the questions in the format:

```
1. <question>
   a) <option> (recommended)
   b) <option>
   c) <option>
   d) <option>
   e) Free-form answer

2. ...
```

If a question is short answer, omit the options block and use the format `Expected answer: <hint of the value type>`.

Wait for the user to answer. If they answer only some, proceed only with the answered ones. A blank reply, or `ok`, accepts the recommended option of each question and is recorded as the owner's answer; for a short-answer question, propose the value for the owner to confirm the same way.

## Integration into requirements.md

1. Locate or create the `## Clarifications` section (`## Esclarecimentos` in Portuguese artifacts)
2. Inside it, create or update `### Session YYYY-MM-DD`
3. For each answered question:
   3.1. Add an item in the format `- **Q:** <question>` plus `**A:** <answer>`
   3.2. Locate the passage of the requirements where the open question lived
   3.3. Rewrite the passage in place, removing the corresponding `[NEEDS CLARIFICATION]`
   3.4. For an explicit stack choice, preserve the approved scope and source in technical constraints; leave an unanswered choice open.
4. Update the `## Gaps` section (`## Lacunas` in Portuguese artifacts), removing resolved entries and keeping the unresolved ones

## Persistence

- Write the whole modified `requirements.md` in one operation, in UTF-8 without BOM
- The `## Clarifications` section must sit right before `## Gaps`

## Post-execution Hooks

Apply the standard rule for `after-clarify` (same logic as the `reversa-requirements` skill).

## Final report

1. Absolute path of `requirements.md`
2. Number of open questions resolved in this session
3. Number of `[NEEDS CLARIFICATION]` markers remaining
4. Suggested next step:
   4.1. If any `[NEEDS CLARIFICATION]` remains, suggest running `/reversa-clarify` again
   4.2. If none remain, suggest `/reversa-plan`

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed as suggested above.

## On receiving CONTINUE

Reread the `requirements.md` of the active feature. If there is any `[NEEDS CLARIFICATION]`, resume the first pending question in this skill; with no open questions, proceed with `reversa-plan`.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]`, and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
