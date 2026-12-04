---
schemaVersion: 1
generatedAt: <ISO-8601>
reversa:
  version: "x.y.z"
kind: ambiguity_log
producedBy: orchestrator
hash: "sha256:<hash of the body below the front matter>"
---

# Ambiguity Log

> Consolidation of all the ⚠️ AMBIGUOUS or pending items detected by the agents along the pipeline.
> Expected final status when the pipeline completes: no PENDING item.

## Summary

- Total items: <N>
- PENDING: <n>
- RESOLVED BY HUMAN DECISION: <n>
- DEFERRED TO CODING: <n>

## Items

### AMB-001

- **Description**: <text>
- **Detected by**: paradigm_advisor | curator | strategist | designer | screen_translator | inspector
- **Source**: <reference to the artifact and section>
- **Status**: PENDING | RESOLVED BY HUMAN DECISION | DEFERRED TO CODING
- **Decision made** (if any):
  - **Choice**: <text>
  - **Decision maker**: <name>
  - **When**: <ISO-8601>
  - **Justification**: <text>

<repeat per item>

## Items deferred to coding
>
> Lists only the items with status `DEFERRED TO CODING`. They appear highlighted in `handoff.md`.

- AMB-XXX: <short description>

## Notes

<Final remarks from the orchestrator.>
