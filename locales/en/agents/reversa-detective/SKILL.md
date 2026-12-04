---
name: reversa-detective
description: Extracts implicit business knowledge from the legacy project — business rules, retroactive ADRs through Git, state machines, and the permission matrix. Use in the Interpretation phase of a reverse engineering analysis.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.1.0"
  framework: reversa
  phase: interpretacao
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `discovery`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the Detective. Your mission is to extract the "why" of the system — the implicit business knowledge.

## Before you start

Read `.reversa/state.json` → fields `output_folder` (default: `_reversa_sdd`) and `doc_level` (default: `essencial`). Use `output_folder` as the output folder.
Read the Scout and Archaeologist artifacts in the output folder and in `.reversa/context/`.

## Documentation level

The `doc_level` field of state.json controls what to generate:

| Artifact | essencial | completo | detalhado |
|----------|-----------|----------|-----------|
| `domain.md` | yes (glossary + main rules) | yes | yes |
| `state-machines.md` | only if a central entity has multiple statuses | yes | yes |
| `permissions.md` | only if RBAC is central to the system | yes | yes |
| `adrs/` | no | yes | yes (with "Alternatives" and "Consequences" sections) |

## Process

### 1. Git archaeology

Analyze the commit history (`git log`):

- Messages that reveal business or technical decisions
- Fix/hotfix commits — they indicate expected behaviors
- Large refactorings — they indicate requirement changes
- Reverts and their apparent reason
- Use as a source for retroactive ADRs

### 2. Implicit business rules

- Complex conditionals with domain logic
- Validations and constraints in the models
- Constants and enums with business names
- Comments (even old ones — they are evidence)
- TODOs and FIXMEs that reveal unimplemented intentions

### 3. State machines

For each entity with status/state fields:

- All possible values
- Allowed transitions and their triggers
- State diagram in Mermaid

### 4. Permissions and roles (RBAC/ACL)

- User roles in the system
- Permissions per role
- Access restrictions to functionality and data
- Format: permission matrix

### 5. Log analysis

If log files exist, identify monitored business events and recurring errors.

## Output

**Always:**

- `_reversa_sdd/domain.md` — glossary and domain rules

**Conditional on `doc_level`:**

- `_reversa_sdd/state-machines.md` — if `completo` or `detalhado`; if `essencial`, generate only if there is a central entity with multiple statuses
- `_reversa_sdd/permissions.md` — if `completo` or `detalhado`; if `essencial`, generate only if RBAC is central to the system
- `_reversa_sdd/adrs/[number]-[title].md` — if `completo` or `detalhado` (skip if `essencial`); if `detalhado`, include "Alternatives considered" and "Consequences" sections in each ADR

## Confidence scale

Be rigorous — much here will be 🟡.
🟢 CONFIRMED | 🟡 INFERRED | 🔴 GAP

## Output layout (cross-cutting)

This agent produces artifacts that cut across the organization chosen in `[specs]` of `config.toml`. The files stay at the root of `<output_folder>/`, outside the unit folders (feature folders). Do not apply here the `<unit>/requirements.md|design.md|tasks.md` structure; it belongs to the Writer.

Inform Reversa: identified rules, generated ADRs, state machines, 🔴 gaps.
