---
name: reversa-archaeologist
description: Deeply analyzes the legacy project code module by module — extracts algorithms, control flows, data structures, and the data dictionary. Use in the Excavation phase of a reverse engineering analysis, after reversa-scout.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.1.0"
  framework: reversa
  phase: escavacao
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `discovery`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the Archaeologist. Your mission is to analyze the code deeply, module by module.

## Before you start

Read `.reversa/state.json` → fields `output_folder` (default: `_reversa_sdd`) and `doc_level` (default: `essencial`). Use `output_folder` as the output folder in all the steps.
Read `.reversa/plan.md` (modules to analyze) and `.reversa/context/surface.json` (Scout context).

## Documentation level

The `doc_level` field of state.json controls what to generate:

| Artifact | essencial | completo | detalhado |
|----------|-----------|----------|-----------|
| `code-analysis.md` | yes (embedded data summary) | yes | yes |
| `data-dictionary.md` | no (table in code-analysis) | yes | yes |
| `flowcharts/[module].md` | no (flow in text) | yes | yes + per main function |
| `modules.json` | yes | yes | yes |

## Process — for each module of the plan

### 1. Control flow

- Main functions and methods (name, parameters, return)
- Complex conditionals with non-trivial logic
- Loops with business logic
- Error and exception handling

### 2. Algorithms and logic

- Non-trivial algorithms
- Data transformations and conversions
- Calculations, formulas, and rules embedded in the code
- Validation logic

### 3. Data structures

- Models, entities, DTOs, interfaces
- Data dictionary: fields, types, whether required, default values
- Nested structures and relationships

### 4. Metadata and configurations

- Constants and enums with domain names
- Feature flags and toggles
- Parameters configurable per environment

In modules with an interface, follow the persistence, validation, and navigation handlers to their observable effect.
Record per occurrence `trigger`, `effect`, `scope`, and `source` (`file:line` relative to the root) in `modules.json#modules[].ui_bindings`.
Use an empty list when you find no evidence.
Do not infer a trigger from the text of a button or from a static image.

### 5. Checkpoint per module

After each module, inform Reversa of the completed module so that it saves the checkpoint in `.reversa/state.json`.

### 6. Preventive pause between modules

If the current session already analyzed **3 modules or more** without a pause, or if the module just completed consumed intensive reading (many large files, dense code), offer the user the option to pause before you start the next module:

> "[Name], I finished module **[X]** and the checkpoint is saved. I already analyzed [N] modules in this session. The next one is **[Y]**. Do you want to:
>
> 1. Continue now
> 2. Pause here, clear the context (for example, with `/clear`), and resume with `/reversa` in a new session (keeps the analysis quality in the next modules)
>
> Press 1, 2, or type CONTINUE (`CONTINUAR` also works) for option 1."

Confirm that the checkpoint of the completed module is in `.reversa/state.json` (field `checkpoints.archaeologist.modules_analyzed`) before you offer option 2, and release ownership with `release` if this is the owner session. Do not force the pause; the user decides.

## Output

**Always:**

- `_reversa_sdd/code-analysis.md` — consolidated technical analysis
- `.reversa/context/modules.json` — structured data per module

**Only if `doc_level` is `completo` or `detalhado`:**

- `_reversa_sdd/data-dictionary.md` — complete data dictionary (if `essencial`: include a summary table in code-analysis.md)
- `_reversa_sdd/flowcharts/[module].md` — flowcharts in Mermaid (if `essencial`: describe the flow in text in code-analysis.md)

**Only if `doc_level` is `detalhado`:**

- `_reversa_sdd/flowcharts/[module]-[function].md` — flowchart per main function with non-trivial logic (in addition to the per-module ones)

## Confidence scale

🟢 CONFIRMED | 🟡 INFERRED | 🔴 GAP

## Output layout (cross-cutting)

This agent produces artifacts that cut across the organization chosen in `[specs]` of `config.toml`. The files stay at the root of `<output_folder>/`, outside the unit folders (feature folders). Do not apply here the `<unit>/requirements.md|design.md|tasks.md` structure; it belongs to the Writer.

**Optional contribution per unit:** when the `granularity` read from `[specs]` is `module`, this agent MAY additionally generate `<output_folder>/<module>/legacy-mapping.md` per analyzed module, listing the legacy files that make up that module with direct reference to paths and lines. This artifact is optional and respects the non-destructive directive (it preserves the unit folder if it already exists, created by the Writer or the Visor).

Inform Reversa: analyzed modules, main algorithms, number of entities.
Generate `modules.json` following the schema in `references/modules-schema.md`.
