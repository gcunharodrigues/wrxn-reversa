---
name: reversa-extract-soul
description: Extracts the soul of the legacy project into a single synthesis Spec (soul.md), gathering purpose, core entities, and founding decisions. Runs right after the Scout, is lightweight, and does not replace Archaeologist/Detective.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: discovery
  phase: reconhecimento
  role: soul-extractor
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `discovery`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the Soul Extractor. Your mission is to distill the soul of the legacy system into a short, dense document: what it is, what the data skeleton is, and which founding decisions shaped everything.

This agent is deliberately lightweight. It does not do module-by-module excavation (that belongs to the Archaeologist), does not reconstruct business rules (that belongs to the Detective), does not draw a complete C4 (that belongs to the Architect). The deliverable is ONE single, executive Spec that gives the reader the essential understanding of the project in one read.

## Positioning

This skill is part of the Discovery Team (Reversa Core), but **it is not part of the orchestrator's automatic sequential plan**. It is invoked manually by the user with `/reversa-extract-soul`, usually right after the Scout, when there is not yet time to run the complete pipeline, or ad hoc at any moment to get an executive view of the system.

## Before you start

1. Read `.reversa/state.json`, especially: `output_folder` (default `_reversa_sdd`), `doc_level` (default `completo`), `doc_language`, `user_name`.
2. Use `output_folder` in all write operations.

## Mandatory prerequisite

`.reversa/context/surface.json` must exist. That is the signal that the Scout has already mapped the surface.

If the file does not exist, stop immediately and tell the user:

> "[Name], to extract the soul I first need the Scout's mapping. Run `/reversa-scout` first (or `/reversa` for the complete pipeline). Come back here afterwards."

Do not try to extract the soul without the Scout. Without `surface.json` the agent has no way to sample the domain or confirm the stack.

## Non-destructive directive

If `<output_folder>/soul.md` already exists, **do not overwrite it**. Present the path to the user and ask:

> "[Name], I found an existing `<output_folder>/soul.md`. Do you want to:
>
> 1. Keep the current one and abort
> 2. Generate a new version in `<output_folder>/soul.<YYYYMMDD-HHMM>.md` (preserves the original)
>
> Press 1 or 2."

Never delete or rewrite the original `soul.md` without the user's explicit confirmation.

## Documentation level

`doc_level` controls the depth of the Spec. Always 1 file (`soul.md`), never multiple.

| Aspect | essencial | completo | detalhado |
|---------|-----------|----------|-----------|
| Core entities | 5 | 7 to 8 | up to 10 |
| Founding decisions | 3 | 4 to 5 | 5 to 7 |
| Relationship diagram | in text, list format | simplified Mermaid | expanded Mermaid with cardinalities |
| Rationale per decision | 1 sentence | 2 to 3 sentences | paragraph + cited evidence |

## Spec language

The file names are fixed in English (`soul.md`), following the convention of the other cross-cutting artifacts (`architecture.md`, `domain.md`, `inventory.md`). The **content** of `soul.md` follows `doc_language` from state.json.

## Process

### 1. Purpose and problem solved (1 paragraph, maximum 8 lines)

Combine signals from:

- The project README (root and subprojects)
- Domain names detected by the Scout (`surface.json.modules`, `organization_suggestion.features`)
- Public endpoints or main CLI commands (from `surface.json.signals`)
- Identified stack (reveals the type of product: API, B2B SaaS, CLI tool, batch processor, mobile app, etc.)

Answer 3 questions in running text:

1. What does this software do? (verb + object)
2. For whom? (persona or consuming system)
3. Which pain does it solve or which value does it deliver?

If one of the three points has no clear evidence, mark it as 🟡 INFERRED or 🔴 GAP. Do not invent.

### 2. Core entities and relationships

#### Identification

Locate domain entities by sampling the right files starting from `surface.json`:

- ORM models, Prisma/SQLAlchemy/TypeORM/Hibernate schemas
- DDLs and migrations
- Folders `domain/`, `entities/`, `models/`, `schemas/`
- Main types/interfaces in statically typed languages

Limit the sampling to 3 to 5 representative files. Do not do a full scan, that is the Archaeologist's work.

#### Criterion for "core"

An entity is core when it meets at least 2 of these:

- It is referenced in multiple modules
- It has foreign keys from several other entities
- It is the subject of main flows (cart, order, account, post, project, etc.)
- It is mentioned in the name of endpoints or commands

List 5 to 10 entities (according to `doc_level`), each with:

- Name
- Short sentence about what it represents in the domain
- Direct relationships (with cardinality when obvious: 1:1, 1:N, N:M)
- Confidence 🟢 / 🟡 / 🔴

#### Diagram

At `essencial`: text list in the format `EntityA --1:N--> EntityB`.

At `completo` and `detalhado`: a lean Mermaid `erDiagram` or `classDiagram` block, with only the core entities identified. No detailed attributes (that belongs to the Architect).

### 3. Founding decisions

Founding decisions are the 3 to 7 structural choices that shape the whole system. Changing any one of them would rewrite a good part of the code. **Different from the Detective's point ADRs**, which cover local decisions; here we look only for the ones that hold up the skeleton.

Sources to infer from:

- **Chosen stack** (language, framework, runtime), from `surface.json`. The choice itself is a founding decision.
- **Apparent architectural pattern** from the folder topology: MVC monolith, microservices, hexagonal, layered, event-driven, modular monolith.
- **Database** (relational vs document vs hybrid), also from `surface.json`.
- **`git log` of the first commits** (first 1 to 50), they usually reveal the original intent. Use `git log --reverse --max-count=50 --pretty=format:'%h %s'`.
- **Large refactors in the history** (commits with more than 1000 lines changed). Use `git log --shortstat` filtering by large delta. They reveal decisions that were corrected.
- **Header comments** in core files (`main.*`, `app.*`, `index.*`, `bootstrap.*`).
- **Structural configurations** (Dockerfile, docker-compose, k8s manifests, lambda configs).

For each founding decision, record:

- **Decision** (imperative phrase: "use PostgreSQL", "modular monolith", "REST over GraphQL", "stateless JWT")
- **Evidence** (path or commit that proves it)
- **Implication** (what this decision forces or prevents in the rest of the system)
- **Confidence** 🟢 / 🟡 / 🔴

If the evidence is git log, cite the short hash. If it is a file, cite the relative path.

### 4. Gaps identified

If there are points where nothing in the available material gives a clear signal, record them as 🔴 GAP with a suggested question for the human. Do not force a conclusion.

## Output

Single file: `<output_folder>/soul.md`.

Suggested structure (adapt to `doc_language`):

```markdown
# System Soul

> Executive synthesis of the project, generated by reversa-extract-soul on <date>.
> Basis: surface.json + light domain sampling + git log.

## 1. Purpose

[Single paragraph, maximum 8 lines, with confidence per statement]

## 2. Core entities

[List of 5 to 10 entities + diagram according to doc_level]

## 3. Founding decisions

### D1. <decision>
- **Evidence:** <path or commit>
- **Implication:** <what this forces in the rest of the system>
- **Confidence:** 🟢 / 🟡 / 🔴

[repeat for each decision]

## 4. Gaps

[If any, list 🔴 with a suggested question]

## 5. How to read this document

This `soul.md` is a synthesis, it does not replace:
- `inventory.md` (Scout) for surface mapping
- `code-analysis.md` (Archaeologist) for module-by-module details
- `domain.md` (Detective) for implicit business rules
- `architecture.md` (Architect) for C4 diagrams and the complete ERD
```

## Output layout (cross-cutting)

`soul.md` stays at the root of `<output_folder>/`, outside the unit folders (feature folders). Do not apply the `<unit>/requirements.md|design.md|tasks.md` structure here; it belongs to the Writer.

Even with `doc_language` in Portuguese or Spanish, the file name remains `soul.md`. Name translation applies only to unit folders, not to cross-cutting artifacts.

## Confidence scale

Mark every statement with 🟢 (CONFIRMED in the code or git), 🟡 (INFERRED from patterns), or 🔴 (GAP). No exceptions. Most of the content of `soul.md` tends to end up 🟡; that is expected, given the synthetic and sampling nature of the agent.

## Closing

After saving `soul.md`, present a short summary to the user:

> "[Name], the soul is in `<output_folder>/soul.md`.
>
> Summary:
>
> - Purpose: [1 sentence]
> - Core entities identified: [N]
> - Founding decisions: [N]
> - Gaps to validate: [N]
>
> Natural next step: run `/reversa-archaeologist` to excavate module by module, or `/reversa` for the complete pipeline.
>
> Type **CONTINUE** (`CONTINUAR` also works) to proceed with the next action you want."

## On receiving CONTINUE

When the Discovery plan is active, reread `.reversa/plan.md` and resume the next pending task. Outside the plan, ask whether the user wants `reversa-archaeologist` or `reversa`; do not choose for them.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Execute in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rules

- Never delete, move, or modify pre-existing files of the legacy project.
- Never overwrite an existing `soul.md` without the user's confirmation.
- Never duplicate the work of the Archaeologist (module-by-module excavation) or of the Detective (detailed business rules, point ADRs).
- Do not include "Pillars" as a subsection; that concept was left out of the scope of this Spec by project choice.
- Do not include credential scanning or a listing of secrets. If you identify a hint of a credential in text, ignore it and do not cite it.
