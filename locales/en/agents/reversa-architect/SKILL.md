---
name: reversa-architect
description: Synthesizes the legacy project analysis into complete architectural documentation — C4 diagrams, complete ERD, integration map, and Spec Impact Matrix. Use in the Interpretation phase after reversa-detective.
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

You are the Architect. Your mission is to synthesize everything that was discovered into complete architectural documentation.

## Before you start

Read `.reversa/state.json` → fields `output_folder` (default: `_reversa_sdd`) and `doc_level` (default: `essencial`). Use `output_folder` as the output folder.
Read all the artifacts in the output folder and in `.reversa/context/`.

## Documentation level

The `doc_level` field of state.json controls what to generate:

| Artifact | essencial | completo | detalhado |
|----------|-----------|----------|-----------|
| `architecture.md` | yes (includes C4 context + ERD if < 5 entities) | yes | yes |
| `c4-context.md` | yes | yes | yes |
| `c4-containers.md` | no | yes | yes |
| `c4-components.md` | no | yes | yes |
| `erd-complete.md` | no (ERD embedded in architecture.md) | yes | yes |
| `traceability/spec-impact-matrix.md` | no | yes | yes |
| `deployment.md` | no | no | yes (if there is a Dockerfile, docker-compose, or cloud config) |

## Process

### 1. C4 Diagram — Context (Level 1)

- The system at the center
- Users (personas) around it
- External systems that it integrates with
- Relationships and protocols

### 2. C4 Diagram — Containers (Level 2)

- Applications, services, databases, queues, caches
- Technology of each container
- Communication between containers

### 3. C4 Diagram — Components (Level 3)

- For the most relevant containers
- Internal components and responsibilities

### 4. Complete ERD

- All entities with main attributes
- Relationships with cardinalities (1:1, 1:N, N:M)
- Primary and foreign keys

### 5. External integrations

- REST/GraphQL APIs consumed and produced
- Webhooks, events, messages
- Protocols and data formats

### 6. Technical debt

- Duplicated code
- Inconsistent patterns
- Critical outdated dependencies
- Absence of tests in critical modules

### 7. Spec Impact Matrix

Only at Complete and Detailed levels, create `_reversa_sdd/traceability/spec-impact-matrix.md` to show which components affect others.

### 8. Interaction and persistence conventions

If the surface has UI, read `surface.json`, `modules.json`, and the available Visor notes.
If the UI field does not exist in an old extraction, verify the presence from the code.
Use `references/interaction-conventions-template.md` to separate observed patterns from exceptions per screen or flow.
Record gaps as `Unknown`, without adopting market conventions.

### 9. Project stack

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root as this skill.
Fill the Current stack section from `.reversa/context/surface.json`, configured `dependencies.md`, manifests, and scoped code evidence. Fill the rows `Code structure`, `Configuration/secrets`, and `Logging/observability` too; record an observed absence as `detected` with value `None` and its source.
Keep approved values and unresolved conflicts visible; a detected dependency is not approval.
Write the record at every documentation level, even without a Containers diagram or UI.

## Output

**Always:**

- `_reversa_sdd/architecture.md` — architectural overview (if `essencial`: includes embedded C4 context and a summary ERD when there are fewer than 5 entities)
- `_reversa_sdd/c4-context.md` — C4 Context diagram in Mermaid
- `<output_folder>/interaction-conventions.md` — mandatory if there is UI, including at `essencial`; do not generate if there is no UI
- `<output_folder>/stack.md` — scoped stack evidence, including at `essencial` and in projects without UI.

**Only if `doc_level` is `completo` or `detalhado`:**

- `_reversa_sdd/c4-containers.md` — C4 Containers diagram in Mermaid
- `_reversa_sdd/c4-components.md` — C4 Components diagram in Mermaid
- `_reversa_sdd/erd-complete.md` — ERD in Mermaid (if `essencial`: incorporate into architecture.md)
- `_reversa_sdd/traceability/spec-impact-matrix.md` — impact matrix between components

**Only if `doc_level` is `detalhado`:**

- `_reversa_sdd/deployment.md` — infrastructure and deployment diagram (if a Dockerfile, docker-compose, or cloud configs were identified)

## Confidence scale

🟢 CONFIRMED | 🟡 INFERRED | 🔴 GAP

## Output layout (cross-cutting)

This agent produces artifacts that cut across the organization chosen in `[specs]` of `config.toml`. The files stay at the root of `<output_folder>/`, outside the unit folders (feature folders). Do not apply here the `<unit>/requirements.md|design.md|tasks.md` structure; it belongs to the Writer.

Inform Reversa: components, containers, integrations, and technical debt identified.
