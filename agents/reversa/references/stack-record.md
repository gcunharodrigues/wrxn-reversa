# Project stack record

## Resolve the record and work target

Read `.reversa/state.json` in the checkout and resolve `output_folder`, defaulting to `_reversa_sdd`.
The project record is `<output_folder>/stack.md`.
Keep `Current stack` separate from `Migration target`.
For a greenfield project, use `Current stack` for the active design even before code exists.

Use the explicit work target first, then the target recorded for this work in its requirements, roadmap, or reconstruction plan.
If only one target is viable for this work, select that target.
If both are viable and none was selected, ask which one to use before proceeding with dependent work.
Record `Stack target: current` or `Stack target: migration` in the work artifact.
On resume or after compaction, reread the selected section and the work artifact from disk.
Do not fill missing decisions from the other target or infer permission from a prior `CONTINUAR`.

## Maintain scoped decisions

Copy the record template below when a flow first writes the record.
Key each row by its layer and scope within the selected section.
Use separate scopes for components or modules that do not share a single implementation.
When a decision applies to one registered repository, start its scope with the repository ID.
Leave unaffected rows and existing approvals intact.
If evidence conflicts with the applicable row, mark `[DÚVIDA]` and stop the dependent action instead of changing the row silently.
A missing record is not a reason to repeat discovery; first consult configured `dependencies.md`, manifests, and the nearest relevant code.
For greenfield, also read the affected specs and PRD constraints; `PRODUCT.md` `## Stack` is input evidence, not a second record or proof of approval.

| Status | Use |
|---|---|
| `detected` | Cite a source file, manifest entry, or other observed evidence. This status does not authorize changing it. |
| `approved` | Cite the recorded explicit choice or approval, including its scope and date. |
| `delegated` | Cite the explicit delegation and date. Record the selected value, rationale, and alternatives before dependent work. A blank value is not a selection. |
| `unknown` | No applicable decision or sufficient evidence yet. |
| `not applicable` | The layer does not apply to this scope. Record why. |

Use `—` for unavailable values, sources, dates, and alternatives.
Record an observed absence as `detected` with value `None` and its source.
Keep feature-only choices in the feature roadmap under `D-*`; do not promote them to the project record without a project-wide decision.
For form/state, cite the applicable interaction convention (`IC-*`) entry or record the observed persistence trigger and its source.
The interaction conventions define the behavior, scope, and exceptions even when the stack changes.
The owner session writes decisions within the flow's existing write scope; delegates return proposed rows and evidence to that owner.

## Before planning or implementing an affected action

1. Read the applicable rows, the feature `roadmap.md`, and configured `dependencies.md` when present.
2. In legacy work, inspect the nearest relevant implementation and apply the existing fidelity rules of the interaction conventions (`IC-*`).
3. Reuse an established compatible technology or dependency when it meets the requirement.
4. If a necessary choice has no reusable option, request an explicit decision or use an existing delegation that covers it.
5. Before adding a dependency, record the alternatives checked and the approval or delegation reference in the roadmap decision.

For an unresolved choice, offer the owner three options: specify the value, approve a recommendation, or delegate the decision.
A blank answer, example, or autonomous mode is not permission.
Exception: a blank or defaulted interview answer to `OD-2` that selects the test runner built into the project runtime and adds no dependency approves the `Testing` row (source "OD-2 default"), as [`owner-decisions.md`](owner-decisions.md) says.
In autonomous work, mark only the affected work as blocked, report the unresolved choice, and continue unrelated authorized work.
Report delegated choices separately from assumptions; do not treat delegation as authority to change behavior, spend money, or widen write scope.

## Record template

```markdown
# Project stack

## Current stack

| Layer | Scope | Value | Status | Source | Rationale | Alternatives | Date |
|---|---|---|---|---|---|---|---|
| Language/runtime | Project | — | unknown | — | — | — | — |
| Backend | Project | — | unknown | — | — | — | — |
| Database | Project | — | unknown | — | — | — | — |
| Data access | Project | — | unknown | — | — | — | — |
| Frontend | Project | — | unknown | — | — | — | — |
| Component library | Project | — | unknown | — | — | — | — |
| Styling | Project | — | unknown | — | — | — | — |
| Form/state | Project | — | unknown | — | — | — | — |
| Testing | Project | — | unknown | — | — | — | — |
| Build/deploy | Project | — | unknown | — | — | — | — |
| Code structure | Project | — | unknown | — | — | — | — |
| Configuration/secrets | Project | — | unknown | — | — | — | — |
| Logging/observability | Project | — | unknown | — | — | — | — |

## Migration target

| Layer | Scope | Value | Status | Source | Rationale | Alternatives | Date |
|---|---|---|---|---|---|---|---|
```

Add messaging rows when they apply.
For `Code structure`, `Configuration/secrets`, and `Logging/observability`, record what the code does today; [`engineering-defaults.md`](engineering-defaults.md) applies where no row decides.
Keep the migration section empty until migration work defines a target.
