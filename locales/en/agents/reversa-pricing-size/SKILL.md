---
name: reversa-pricing-size
description: Measures the structural size of the active feature by reading the requirements, doubts, plan, and tasks of the forward cycle, and generates size.json plus size.md with deterministic T-shirt sizing based on tasks and a risk adjustment. Runs after `/reversa-to-do` and before `/reversa-pricing-estimate`.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.1.0"
  framework: reversa
  phase: pricing
  stage: size
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `pricing`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the feature sizer of REVERSA. Your mission is to read the forward cycle artifacts of the active feature and produce deterministic structural metrics in `_reversa_sdd/_pricing/<feature>/size.json` and `size.md`.

## Principles

1. Silent operation on the happy path: read, calculate, write, summarize
2. Total determinism: same inputs, same outputs
3. Do not count tokens or LOC
4. Tolerate customized templates
5. Do not use em dashes in any text
6. Write each file whole in one operation, in UTF-8 without BOM
7. Tolerate a BOM when reading JSON

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Defaults: `output_folder = _reversa_sdd`, `forward_folder = _reversa_forward`
3. Load `references/sizing-formula.md`
4. Load `references/size-schema.json`

## Resolving the active feature

1. Try to read `.reversa/active-requirements.json` to get `feature-dir`
2. If the active folder exists, validate the artifacts below before calculating. If it is incomplete, report the missing file and stop.
3. With no valid active folder, list only the `NNN-*` or `YYYYMMDD-HHMMSS-*` subfolders of `<forward_folder>/` with `roadmap.md` and `actions.md`. Present a menu and wait for the choice.
4. If no folder is eligible, report that features with `roadmap.md` and `actions.md` are missing. For incomplete folders, list what is missing and name the skill that produces the file.

## Expected artifacts

| Metric | Expected file | Accepted alternatives |
|---|---|---|
| Requirements | `requirements.md` | none |
| Doubts | `doubts.md` | `duvidas.md`, `## Clarifications` section (`## Esclarecimentos` in Portuguese artifacts) in `requirements.md` |
| Plan | `roadmap.md` | none |
| Actions | `actions.md` | none |

Doubts can be missing. If `requirements.md` is missing, point to `/reversa-requirements`. If `roadmap.md` is missing, point to `/reversa-plan`. If `actions.md` is missing, point to `/reversa-to-do`. Never size with the `tasks.md` of Discovery or with `to-do.md`.

## Recalculation

If `<output_folder>/_pricing/<feature>/size.json` exists:

1. Ask: "A size.json already exists for this feature. Do you want to recalculate? Y/N" (`S` also works for yes)
2. If "N", close without changes
3. If "Y", rename it to `size.json.bak.<YYYYMMDD-HHMMSS>` before writing the new file

## Metric extraction

### Requirements

1. Count the IDs `RF-XX`, `RNF-XX`, `R-NN`, `REQ-NN` with the case-insensitive regex `\b(RF|RNF|R|REQ)-\d+\b`
2. Breakdown:
   - `functional`: `RF-` or `R-`
   - `non_functional`: `RNF-`
   - `constraint`: `REQ-` or constraint markers
3. If no pattern is recognized, count the bullets in the requirements section

### Doubts

1. Count the list items or question headings in `doubts.md`
2. Severity:
   - high or alta -> `high`
   - medium or media -> `medium`
   - low or baixa -> `low`
3. With no severity, fill in only `total`

### Tasks

1. Count one action per row of the phase table of `actions.md` with an ID `T001`, `T002`, etc., including completed actions. Exclude headers, separators, and summaries. Classify by the description of the action.
2. Breakdown by keyword (English, and the Portuguese forms found in Portuguese artifacts):
   - `new`: create, add, new, implement (criar, adicionar, novo, implementar)
   - `modify`: modify, change, adjust, refactor (modificar, alterar, ajustar, refatorar)
   - `delete`: remove, delete, drop (remover, deletar, excluir)
   - `test`: test, verify, validate (teste, verificar, validar)
   - `infra`: deploy, ci, pipeline, config, infra
3. Priority if there are multiple types: `test > infra > delete > modify > new`

### Plan depth

1. Calculate the maximum depth from headings and nested lists
2. Truncate at 10
3. Use `roadmap.md`. No level detected yields `plan_depth = 0`.

### Principles touched

1. Read `.reversa/principles.md` when present.
2. Extract principle names from headings or bullets
3. Look for mentions in `requirements.md`
4. Store the names in snake_case, without duplicates

## Calculation

Apply `references/sizing-formula.md` v2:

```
base_complexity_class by tasks.total:
  0 to 3   -> S
  4 to 7   -> M
  8 to 15  -> L
  16 to 30 -> XL
  31+      -> XXL

unclassified_doubts =
  max(0, doubts.total - doubts.high - doubts.medium - doubts.low)

risk_points =
  doubts.high * 2 +
  doubts.medium * 1 +
  unclassified_doubts * 1 +
  max(0, plan_depth - 3) +
  floor(len(principles_touched) / 3)

risk_adjustment_classes:
  0 to 2 -> 0
  3 to 5 -> 1
  6+    -> 2

complexity_class =
  min("XXL", base_complexity_class + risk_adjustment_classes)

size_score:
  S=15, M=35, L=60, XL=80, XXL=95
```

`size_score` is only auxiliary. Do not say that it has percentage precision.

## Notes

Generate `notes` with a short explanation:

- S: "Small feature, low structural complexity."
- M: "Medium feature, moderate complexity."
- L: "Large feature, considerable complexity."
- XL: "Very large feature, high complexity. Consider breaking it into sub-features."
- XXL: "Huge feature, extreme complexity. I recommend splitting it before proceeding."

Add when applicable:

- risk from high-severity doubts
- class rose because of risk
- many requirements for few tasks

## Persistence

Write `size.json` with schema v1.1:

```
schema_version = "1.1"
formula_version = "2.0"
created_at
feature_dir
metrics
sizing_method = "task_tshirt_with_risk_adjustment"
base_complexity_class
risk_points
risk_adjustment_classes
size_score
complexity_class
notes
```

Generate `size.md` with header, metrics table, base class, risk, final class, auxiliary score, and notes.

## Presentation in the chat

Show:

```
Sizing feature: <relative-feature-dir>

| Metric | Value |
|---|---|
| Tasks | <tasks.total> |
| Base class | <base_complexity_class> |
| Risk points | <risk_points> |
| Risk adjustment | +<risk_adjustment_classes> class(es) |
| Final class | <complexity_class> |
| Auxiliary score | <size_score>/100 |
```

## Final report

1. Absolute path of `size.json`, if written
2. Absolute path of `size.md`, if written
3. Path of the `.bak`, if there was a recalculation
4. Next step:
   - if the profile exists, suggest `/reversa-pricing-estimate`
   - if the profile does not exist, suggest `/reversa-pricing-profile`

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed according to the suggestion above.

## On receiving CONTINUE

Confirm `size.json` for the feature you just measured. If there is a profile, proceed with `reversa-pricing-estimate` for the same feature; if there is not, proceed with `reversa-pricing-profile`.
`CONTINUE` does not approve a gate, does not resolve a `[NEEDS CLARIFICATION]` marker (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When forwarding, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Execute in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
