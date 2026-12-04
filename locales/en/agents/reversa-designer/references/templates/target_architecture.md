---
schemaVersion: 1
generatedAt: <ISO-8601>
reversa:
  version: "x.y.z"
kind: target_architecture
producedBy: designer
hash: "sha256:<hash of the body below the front matter>"
---

# Target Architecture

> Target architecture of the new system, respecting the paradigm chosen in `paradigm_decision.md` and the strategy confirmed in `migration_strategy.md`.

See the [migration target](../stack.md#migration-target) for approved stack choices by layer.

## Overview

<Summary in 3 to 6 lines: what the new system is, which paradigm it follows, which edges it has with the legacy system during the migration.>

## Diagram (Mermaid)

```mermaid
flowchart LR
    %% Replace with the real diagram
    Cliente -->|HTTP| API
    API --> Servico
    Servico --> Banco[(DB)]
    Servico -.eventos.-> Fila[[Mensageria]]
```

## Components

| Component | Type | Responsibility | Source (legacy / new / merged) |
|---|---|---|---|
| <name> | API / Service / Worker / DB / Queue | <text> | <ref to the legacy system or "new"> |

## Bounded contexts

### BC-01: <name>

- **Responsibility**: <text>
- **Justification for the grouping / separation**: <why this context was not decomposed 1-to-1 from the legacy system>
- **Internal components**: <list>
- **Published events** (if event-driven paradigm): <list>
- **Consumed events**: <list>

<repeat per context>

## Architectural decisions (summarized ADR style)

### AD-01: <title>

- **Decision**: <text>
- **Discarded alternatives**: <list>
- **Justification**: <text, linking to paradigm, strategy, and appetite>
- **Traceability**: <reference to the legacy system or to the discard_log>

## Honoring the chosen paradigm

> Mandatory section when there is a paradigm change. It demonstrates that the architecture honors the decision of `paradigm_decision.md`.

- **Target paradigm**: <from `paradigm_decision.md`>
- **How the architecture honors this paradigm**:
  - <e.g. event-driven → explicit events, message schemas, eventual consistency strategy>
  - <e.g. OO with DI → interfaces, injection container, clear edges between layers>
  - <e.g. functional → immutable types, composition, absence of side effects in the domain>

## Honoring the chosen topology

> Mandatory section. It demonstrates that the folder and module tree materializes the option recorded in `topology_decision.md`.

- **Chosen topology**: <preserve | modernize | hybrid, from `topology_decision.md`>
- **How the tree materializes this option**: <text>
- **Final tree sketch**: <folder and module tree>

## Edges with the legacy system during the migration

- <e.g. during the Strangler Fig, the new API reroutes calls from legacy X until phase Y>

## Notes

<Additional design remarks.>
