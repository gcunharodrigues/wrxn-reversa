---
schemaVersion: 1
generatedAt: <ISO-8601>
reversa:
  version: "x.y.z"
kind: target_domain_model
producedBy: designer
hash: "sha256:<hash of the body below the front matter>"
---

# Target Domain Model

> Domain model of the new system. Explicit traceability to the legacy system (in `_reversa_sdd/domain.md` or equivalent).

## Aggregates

### AGG-Pedido

- **Aggregate root**: Pedido
- **Invariants**:
  - <invariant 1>
  - <invariant 2>
- **Accepted commands**: <list>
- **Published events** (if event-driven paradigm): <list>
- **Source in the legacy system**: <ref to `domain.md` or equivalent>

<repeat per aggregate>

## Entities

| Entity | Owning aggregate | Main attributes | Source in the legacy system |
|---|---|---|---|
| <name> | <agg> | <summarized list> | <ref> |

## Value objects

| Value object | Attributes | Validations | Source |
|---|---|---|---|
| <name> | <list> | <rules> | <ref> |

## Domain events
>
> Mandatory section if the paradigm is event-driven or hybrid.

| Event | Published by | Consumed by | Schema (summarized) |
|---|---|---|---|
| <PedidoCriado> | AGG-Pedido | Pagamento, Estoque | <fields> |

## Domain rules
>
> Mapping of the rules that come from `target_business_rules.md` (only the MIGRAR ones, classified to migrate) to the aggregates / services where they now live.

| Rule (ID) | Place in the new domain | Source (target_business_rules.md) |
|---|---|---|
| BR-MIGRAR-001 | AGG-Pedido.invariant <name> | BR-MIGRAR-001 |

## Traceability to the legacy system

| New element | Source in the legacy system | Mapping type |
|---|---|---|
| AGG-Pedido | `domain.md § Pedido` + `sdd/orders.md` | merged |
| <new> | <ref> | 1-to-1 / merged / split / new |

## Notes

<Additional modeling remarks.>
