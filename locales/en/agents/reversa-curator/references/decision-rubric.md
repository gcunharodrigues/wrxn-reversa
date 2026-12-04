# Curator Decision Rubric

Quick reference table for applying the decision policy. The decision values `MIGRAR` (migrate), `DESCARTAR` (discard), and `DECISÃO HUMANA` (human decision) are written unchanged.

## Decision table

| Signal observed in the rule | Default decision | Notes |
|---|---|---|
| 🟢 CONFIRMED, compatible with the target paradigm, no pain point | MIGRAR | no caveat |
| 🟡 INFERRED, compatible with the target paradigm | MIGRAR | add the note "validate in the coding agent" |
| 🔴 GAP | DECISÃO HUMANA | optional recommendation |
| ⚠️ AMBIGUOUS | DECISÃO HUMANA | listing the interpretations is mandatory |
| Rule cited as a pain point | DECISÃO HUMANA | default recommendation: replace with X in the new system |
| Rule incompatible with the brief (out of scope) | DESCARTAR | justification: "outside the scope declared in migration_brief.md" |
| Rule incompatible with the brief (technical) | DESCARTAR | justification: "a technical constraint of the brief prevents it" |
| Rule is a mechanism of the legacy paradigm, the paradigm changed | DESCARTAR (paradigm-linked) | indicate the substitute in the target paradigm |
| Rule is a mechanism of the legacy paradigm, the paradigm is the same | MIGRAR | no caveat |

## List of typical paradigm mechanisms (discardable when the paradigm changes)

### Procedural → event-driven

- Pessimistic lock (`SELECT ... FOR UPDATE`)
- Whole ACID transaction around the flow
- Synchronous response to the user with an inline side effect
- Retry implemented as a `for` in the controller

### Classic OO → OO with DI

- Active Record that mixes persistence and domain
- Inheritance used for behavior reuse (prefer composition)
- Manual singleton (prefer scoped DI)

### Classic OO → functional

- Mutable encapsulation (prefer immutable types)
- Void methods with a side effect (prefer return value + pure function)

### OO with DI → event-driven

- Synchronous commands with an immediate return (prefer event + ack)
- Centralized orchestration (prefer choreography)
- 2PC / distributed transaction (prefer saga)

### Synchronous → asynchronous in general

- Timeout configured in the controller (goes to the retry policy of the consumer)
- Error handling as a propagated exception (becomes DLQ)

## What to NEVER discard because of the paradigm

- Pure business rules (calculations, conditions, derivations).
- Regulatory rules.
- Domain invariants.
- Rights / permissions.

These rules change **place** in the new paradigm, but they do not disappear.
