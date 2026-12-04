---
schemaVersion: 1
generatedAt: <ISO-8601>
reversa:
  version: "x.y.z"
kind: migration_brief
producedBy: orchestrator
hash: "sha256:<hash of the body below the front matter>"
---

# Migration Brief

> Migration criteria document collected in an interview at the start of `/reversa-migrate`.
> Consumed by the six agents of the Migration Team. It does not ask about paradigm (responsibility of the Paradigm Advisor) or appetite (derived in `paradigm_decision.md`).

## Migration objective

<Why does this migration exist? What changes in the business if it happens or not.>

## Success metrics

- <metric 1, with a clear numeric or qualitative target>
- <metric 2>
- <metric 3>

## Constraints

- **Deadline**: <date or window>
- **Budget**: <range, team, hiring involved>
- **Technical**: <external APIs that cannot change, contracts, regulatory rules>
- **Operational**: <maintenance windows, SLAs during the migration>

## Known risk factors

- <risk 1: short description>
- <risk 2>

## Stakeholders

| Name / role | Responsibility in the migration |
|---|---|
| <name> | <responsibility> |

## Target stack

Use the [migration target](../stack.md#migration-target) as the decision record.

| Layer and scope | Current value and source | Approved target | Reason to keep or change |
|---|---|---|---|

## Owner decisions

Answers to the decisions of `owner-decisions.md` collected in the interview; `OD-2` and `OD-5` come from the target stack question.

| ID | Answer | Date |
|---|---|---|

## Interaction and persistence

| UI scope | Persistence at the source | Validation at the source | Target model (default: preserve) | Evidence | Approval if different |
|---|---|---|---|---|---|

Identify the trigger and the granularity of persistence and the moment of validation.
When you do not know, record the gap; do not use `preserve` to invent a behavior.

## Declared scope

- **Included**: <legacy modules that are in>
- **Excluded**: <modules that stay out or will be discontinued>

## Free notes

<Any context that the user wants to leave on record for the agents to read.>
