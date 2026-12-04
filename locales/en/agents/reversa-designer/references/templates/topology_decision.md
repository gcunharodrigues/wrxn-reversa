---
schemaVersion: 1
generatedAt: <ISO-8601>
reversa:
  version: "x.y.z"
kind: topology_decision
producedBy: designer
hash: "sha256:<hash of the body below the front matter>"
---

# Topology Decision

> Conscious decision on how to organize the new system: preserve the legacy topology, adopt a modern topology, or apply a hybrid.
> This artifact is required reading for the Designer itself (to decompose bounded contexts) and for the coding agent (to create the folder tree).

## Legacy topology detected

- **Organizational pattern**: <package-by-layer | package-by-feature | feature-sliced | modules by domain | DDD with bounded contexts | monorepo | monolith without clear boundaries | hybrid: ...>
- **Confidence**: 🟢 CONFIRMED | 🟡 INFERRED | 🔴 GAP | ⚠️ AMBIGUOUS
- **Evidence**:
  - <evidence 1, with a reference to a `_reversa_sdd/` artifact (architecture.md, inventory.md, dependencies.md)>
  - <evidence 2>
- **Map of the legacy tree** (summarized):

  ```
  <short tree with the main folders/modules>
  ```

## Structural diagnosis

- **Coupling**: <high | medium | low, with evidence>
- **Cohesion per module**: <high | medium | low, with evidence>
- **Orphan / dead modules**: <list, or "none">
- **Redundant layers**: <list, or "none">
- **Boundary violations**: <list, or "none">
- **Mixed paradigms/styles**: <description, or "homogeneous">
- **Overall assessment**: <healthy | problematic | partially problematic>

## Proposed modern topology

- **Pattern**: <hexagonal architecture | vertical slices | feature-sliced | DDD with bounded contexts | package-by-feature | modularization by capability | monorepo with pnpm/turborepo | ...>
- **Justification**: <why this pattern fits the target stack, the domain, the team size, and the chosen migration strategy>
- **Expected concrete gains**:
  - <gain 1: e.g. isolated testability per feature>
  - <gain 2: e.g. independent deploy per bounded context>
  - <gain 3: e.g. faster onboarding>
- **Cost / risk**:
  - <cost 1: e.g. learning curve of the team>
  - <cost 2: e.g. reorganization effort>
- **Sketch of the proposed tree**:

  ```
  <short tree with folders/modules in the modern pattern>
  ```

## Options presented to the user

1. **Preserve the legacy topology** (conservative)
   - Consequences: keeps the mental map of the current team; perpetuates any structural debt; reduces the migration risk.
2. **Adopt the proposed modern topology** (transformational)
   - Consequences: breaks with the structural debt; requires learning; maximizes the gains of the target stack.
3. **Hybrid** (balanced)
   - Consequences: <describe which edges preserve the legacy topology and which adopt the modern one, with a justification per edge>

## User decision

- **Choice**: <1 | 2 | 3>
- **User justification**: <free text>
- **Decided at**: <ISO-8601>

## Legacy → new mapping

| Legacy module / folder | New bounded context | Type | Remarks |
|---|---|---|---|
| <legacy A> | <new X> | preserved | <remark> |
| <legacy B + C> | <new Y> | merged | <justification> |
| <legacy D> | <new Y1, Y2> | split | <justification> |
| (empty) | <new Z> | new | <justification> |
| <legacy E> | (discarded) | removed | see `discard_log.md` |

## Pending implications for the next Designer steps

| Designer step | Implication | How to honor it |
|---|---|---|
| Bounded contexts | <implication> | <expected action> |
| target_architecture | <implication> | <expected action> |
| target_domain_model | <implication> | <expected action> |
| target_data_model | <implication> | <expected action> |

## Notes

<Any additional point that the coding agent needs to know to create the folder tree and respect the chosen topology.>
