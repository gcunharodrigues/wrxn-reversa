# Checklist for honoring the target paradigm

Quick checklist that the Designer applies before closing `target_architecture.md` and `target_domain_model.md`.

## Event-driven

- [ ] Events are named in the past tense (`PedidoCriado`, order created, not `CriarPedido`, create order).
- [ ] Each event has an explicit schema with versioning.
- [ ] Commands and events are distinct.
- [ ] Idempotency is guaranteed by construction (event ID, deduplication key).
- [ ] Message order is handled by partition key.
- [ ] Saga / orchestrator for distributed transactions, with compensation.
- [ ] Outbox table for the at-least-once guarantee between DB and queue.
- [ ] DLQ defined for terminal failures.

## OO with DI

- [ ] Explicit interfaces for external dependencies.
- [ ] Injection container configured per bounded context.
- [ ] Aggregates do not depend on infra (no persistence inside the aggregate).
- [ ] Concrete repositories live in the infra layer.
- [ ] Active Record explicitly forbidden.

## Functional

- [ ] Immutable types in the domain.
- [ ] Pure functions in the core; side effects at the edge.
- [ ] State is a sequence of transformations, not mutation.
- [ ] Composition used to build flows.
- [ ] Algebraic types (sum types) for disjoint states.

## Actor model

- [ ] Each actor has a mailbox and isolated state.
- [ ] Hierarchical supervision defined.
- [ ] Messages between actors are immutable.
- [ ] Persistence through event sourcing or snapshot.

## Procedural / dataflow

- [ ] Flow expressed as a pipeline of transformations.
- [ ] No shared mutation.
- [ ] Stages are independent and testable in isolation.

## General (any paradigm)

- [ ] Each element points to its source in the legacy system or to `discard_log.md`.
- [ ] Bounded contexts justified by cohesion, not by legacy structure.
- [ ] The Mermaid diagram renders without error.
- [ ] Architectural decisions documented in the summarized ADR format.
