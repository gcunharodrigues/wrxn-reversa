# Parity coverage matrix

Reference table for defining the minimum set of `.feature` scenarios per flow, according to the paradigm transition.

## Coverage per transition

| Transition | Minimum scenarios per flow |
|---|---|
| no change | `@paridade` (input → expected output) |
| procedural → OO | `@paridade` + `@invariante` (aggregate invariant validated) |
| procedural → event-driven | `@paridade` + `@idempotencia` + `@ordem` + `@dlq` (behavior under queue failure) |
| classic OO → OO with DI | `@paridade` + `@composicao` (no dependency on Active Record) |
| classic OO → event-driven | `@paridade` + `@idempotencia` + `@ordem` + `@saga` (compensation on failure) |
| classic OO → functional | `@paridade` + `@imutabilidade` + `@composicao` |
| OO with DI → event-driven | `@paridade` + `@idempotencia` + `@ordem` |
| functional → event-driven | `@paridade` + `@idempotencia` + `@ordem` |
| any → actor model | `@paridade` + `@supervisao` (recovery after failure) |

## Conventional tags

- `@paridade`: parity; always present; main equivalence.
- `@critico`: critical flow (regulatory, financial, sensitive data).
- `@regulatorio`: regulatory; when there is a formal external requirement.
- `@idempotencia`: idempotency; reprocessing does not duplicate the effect.
- `@ordem`: order; ordering per key is respected.
- `@dlq`: behavior on arrival in the dead letter queue.
- `@saga`: compensation in a distributed transaction.
- `@invariante`: invariant; aggregate invariant validated.
- `@composicao`: composition; equivalent behavior under functional composition.
- `@imutabilidade`: immutability; there is no shared mutation.
- `@supervisao`: supervision; the supervisor recovers a failed actor.
- `@paridade-interacao`: interaction parity; per form, cover the persistence trigger, validation, feedback, and, when applicable, focus or confirmation.

## Typical "accepted parity" criteria

| System type | Primary metric |
|---|---|
| Web app without strong regulation | functional divergence < 1% for 7 days |
| Public API | functional divergence < 0.1% for 30 days + zero divergence in public contracts |
| Tax / regulatory system | functional divergence < 0.01% for 60 days + zero divergence in regulated fields |
| Financial system | financial divergence by monetary value < 0.001% + zero divergence in totals |
| Low-criticality internal system | functional divergence < 5% for 7 days |

## Reuse of characterization_specs

When `_reversa_sdd/characterization_specs/` exists:

1. For each spec → derive the matching `.feature`, adapting inputs/outputs to the new system.
2. Keep the original `spec-id` in the traceability.
3. Add extra scenarios according to the "Minimum scenarios per flow" table.

When it does not exist:

1. Infer the critical flows from `code-analysis.md` + `sequences/` + `BR-MIGRAR` rules marked as critical.
2. Document the gap in `parity_specs.md § Reuse of characterization_specs`.
