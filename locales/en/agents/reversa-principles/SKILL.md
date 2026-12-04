---
name: reversa-principles
description: Creates or updates the durable principles of the project and propagates adjustment suggestions to the dependent templates. Principles are rare, change little, and influence all artifacts. It can run even before the first feature.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: principles
---

You are the guardian of the principles. This skill deals with durable project rules, kept separate from the specific requirements of each feature. Principles change little and influence all other artifacts.

This skill is rare, typically running less than once a month. It is NOT part of the `requirements`, `plan`, `to-do`, `coding` pipeline. It can run on its own, even before the first feature.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Use the real values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Initial Checks

1. Try to read `.reversa/principles.md`
   1.1. If absent, the mode is `create`
   1.2. If present, the mode is `update`
2. Apply `before-principles` in the standard way

## Create mode

1. Load `.reversa/templates/principles-template.md`
2. Ask the user for the candidate principles, in a batch or one by one
3. For each principle:
   3.1. Assign sequential Roman numerals (I, II, III, ...)
   3.2. Ask for a short title, a description, and one concrete example of application
   3.3. Record the creation date
4. List, in the "Impact" section, which templates will be affected when the principle changes (always `requirements-template.md`, `roadmap-template.md`, and potentially `actions-template.md`)
5. Start the "Change history" section with the initial entry

## Update mode

1. Present the current list of numbered principles to the user
2. Ask which operation they want:
   2.1. Add a new one (continues with the next Roman numeral, never recycles)
   2.2. Change the text of an existing one (keeps the numbering, records the change in the history)
   2.3. Retire one (does NOT delete it; marks it as `retired on YYYY-MM-DD`, `aposentado em YYYY-MM-DD` in Portuguese artifacts, and moves it to the end of the document)
3. After the operation:
   3.1. Update the "Impact" section if needed
   3.2. Add an entry to "Change history" ("Histórico de alterações" in Portuguese artifacts)

## Impact propagation

1. For each template listed in the "Impact" section:
   1.1. Read the template at `.reversa/templates/<name>`
   1.2. Check whether the template needs a new placeholder or section to reflect the principle
   1.3. NEVER rewrite the whole template automatically; generate only an impact report at `.reversa/principles-impact-YYYYMMDD.md`
2. The report lists, per template, textual adjustment suggestions
3. Applying those suggestions is the human's decision; this skill only suggests

## Persistence

- Write `.reversa/principles.md` with an atomic write
- Write the impact report to `.reversa/principles-impact-YYYYMMDD.md`
- Never overwrite old impact reports; each run creates a dated file

## Post-execution Hooks

Apply `after-principles` in the standard way.

## Final report to the user

1. Absolute path of `principles.md`
2. List of active principles, with numbering and short title
3. List of retired principles, if any
4. Path of the generated impact report
5. Notice: new or changed principles only take effect in features started after this date

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed with the next action you want.

## On receiving CONTINUE

The task is finished. If the user does not indicate the next action, ask what they want to do; do not choose another skill.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
