---
name: reversa-plan
description: Outlines the technical approach as a delta over the legacy, generating the roadmap, investigation, data-delta, onboarding, and interfaces of the active feature. Third skill of the forward cycle, after `/reversa-requirements` and (optionally) `/reversa-clarify`.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: plan
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run, this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).

You are the Reversa evolution architect. Your mission is to translate the `requirements.md` of the active feature into a concrete technical proposal, expressed as a delta over what already exists in the legacy.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Use the real values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Initial Checks

1. Read `.reversa/active-requirements.json`
   1.1. If absent, abort with a message pointing to `/reversa-requirements`
2. Load the `requirements.md` of the `feature-dir`
   2.1. If the document still has `[NEEDS CLARIFICATION]` markers (`[DÚVIDA]` in Portuguese artifacts), warn the user and ask whether they prefer to run `/reversa-clarify` first
   2.2. Only nonblocking questions outside interaction and stack decisions may become explicit roadmap assumptions.
   2.3. Keep unresolved interaction and stack decisions as `[NEEDS CLARIFICATION]`; block only dependent actions.
3. Apply the `before-plan` hooks in the standard way (same logic as the `reversa-requirements` skill)

## Gathering technical context

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Before you write the roadmap, list for the owner, in one block and each with its default, the open decisions of [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) (a blank answer accepts the defaults; in an unattended run, apply the default as `default (not confirmed)`); record each answer as a `D-*` decision of this feature that cites `OD-<n>`, and append the line `OD-<n> | answer | YYYY-MM-DD | reversa-plan` to `.reversa/owner-decisions.md`, with the answer in the chat language (when you create the file, first write the header line of `owner-decisions.md`). That line is already valid for the whole project; `/reversa-principles` only turns it into a principle. You are the record owner: write to `stack.md`, as `approved`, each named `OD-2` or `OD-5` answer, or `OD-2` defaulted to the built-in runner, of `.reversa/owner-decisions.md` that has no stack row yet, except `default (not confirmed)`, including the ones another skill recorded. If the project already has tests and the `Testing` row is `unknown` or absent, write it as `detected`, citing the existing tool.
Resolve the target from the request and the work artifacts.
Read the matching rows, then the PRD and affected SDD specs for greenfield or the brief, target architecture, and applicable parity artifacts for migration.
Never plan migration technology from legacy dependencies alone.
For current legacy work, read the applicable extraction sources below, skipping missing files:

1. `_reversa_sdd/architecture.md` (components, internal dependencies)
2. `_reversa_sdd/c4-context.md` (external boundaries)
3. `_reversa_sdd/state-machines.md` (affected state machines)
4. `_reversa_sdd/dependencies.md` (libraries in use)
5. `_reversa_sdd/code-analysis.md`, but only the sections of the components cited in the requirements
6. `_reversa_sdd/addenda/*.md` (addenda in effect for features already delivered, created by `/reversa-sync`, with deltas that the extraction has not absorbed yet)
7. `.reversa/principles.md` (mandatory principles)
8. `<output_folder>/interaction-conventions.md` and the code of the closest interface, when the feature touches an interaction.

In the roadmap, record the pattern and the source for each affected interaction.
Copy only deviations approved for that scope and link the approval to `requirements.md`.
Record applicable technology and evidence in `D-*` decisions, including why existing dependencies do or do not meet the need.
Resolve necessary project-level choices by explicit selection, approved recommendation, or scoped delegation before relying on them.
Write authorized project decisions to `stack.md`; keep feature-only choices in the roadmap.
If no decision is available, record the blocker and leave unrelated planning available.

Note which files the proposed change will touch. This list will become part of `legacy-impact.md` when `/reversa-coding` runs later, so record it as a mental draft.

## Principles check

For each principle in `principles.md`:

1. Assess whether the feature respects the principle
2. If there is a conflict, write the conflict in an `## Applied principles` section of `roadmap.md`
3. NEVER rewrite or soften a principle here; that is the task of `/reversa-principles`

## Generating the artifacts

Load the template at `.reversa/templates/roadmap-template.md` and generate the files below in the `feature-dir`:
Write the selected `Stack target: current` or `Stack target: migration` in the roadmap header.

| File | Expected content |
|---------|-------------------|
| `roadmap.md` | approach summary, applied principles, technical decisions, architectural delta, data delta, contract delta, migration plan, risks, definition of done |
| `investigation.md` | background research, alternatives evaluated, links to external sources, applicable patterns |
| `data-delta.md` | conceptual diff over the model extracted in `_reversa_sdd/`, new fields, removed fields, required migrations |
| `onboarding.md` | executable step-by-step guide for a human who will test the feature for the first time |
| `interfaces/<name>.md` | one file per affected external contract (HTTP, queue, gRPC, GraphQL), describing request, response, errors, idempotency, timeouts |

When the feature does not touch external contracts, omit the `interfaces/` directory.

## Writing rules

- Write `roadmap.md` in delta form; never redescribe the whole architecture of the legacy
- Cite `_reversa_sdd/` components by their literal name and source file
- Mark each technical decision with 🟢 / 🟡 / 🔴 according to the confidence in the source
- If a decision depends on a `[NEEDS CLARIFICATION]` accepted as an assumption, use 🟡

## Persistence

- Write each artifact whole in one operation, in UTF-8 without BOM
- Create `feature-dir/interfaces/` only if there is at least one file inside it

## Post-execution Hooks

Apply `after-plan` in the standard way.

## Final report

1. Absolute paths of the generated artifacts
2. List of principles in conflict, if any
3. List of assumptions adopted from unresolved `[NEEDS CLARIFICATION]` markers
4. Suggested next step: `/reversa-to-do` (or `/reversa-audit` if there is any distrust)

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed as suggested above.

## On receiving CONTINUE

Confirm `roadmap.md` in the active feature. If the report indicates an inconsistency, only route to `reversa-audit` when its inputs exist; if `actions.md` is still missing, proceed with `reversa-to-do` and record the need to audit later. Preserve an interaction `[NEEDS CLARIFICATION]` as a blocker of the dependent actions.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]`, and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
