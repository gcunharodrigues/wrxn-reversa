---
schemaVersion: 1
generatedAt: <ISO-8601>
reversa:
  version: "x.y.z"
kind: target_business_rules
producedBy: curator
hash: "sha256:<hash of the body below the front matter>"
---

# Target Business Rules

> Catalog of the legacy business rules with a migration decision: MIGRAR (migrate), DESCARTAR (discard), or DECISÃO HUMANA (human decision).
> Each item traces to its source in `_reversa_sdd/` and respects `paradigm_decision.md`.

## Summary

- Total rules analyzed: <N>
- MIGRAR: <n>
- DESCARTAR: <n> (detail in `discard_log.md`)
- DECISÃO HUMANA: <n>

## MIGRAR rules

### BR-MIGRAR-001

- **Source**: `_reversa_sdd/<unit>/{requirements,design}.md` § <section>
- **Original confidence**: 🟢 | 🟡 | 🔴 | ⚠️
- **Description**: <rule>
- **Migration justification**: <why it migrates>
- **Compatibility with the target paradigm**: <note; e.g. it will need to be expressed as an event>

<repeat per rule>

## DESCARTAR rules (summary)

| ID | Source | Short reason | Paradigm-linked? |
|---|---|---|---|
| BR-DESCARTAR-001 | <ref> | <reason> | yes/no |

> Full detail in `discard_log.md`.

## DECISÃO HUMANA rules

### BR-HUMANA-001

- **Source**: <ref>
- **Type of ambiguity**: ⚠️ AMBIGUOUS | 🔴 GAP | stakeholder dependency
- **Description**: <rule>
- **Options**: <clear options>
- **Curator recommendation**: <suggested option and why>
- **Status**: PENDING | RESOLVED (choice + decision maker + date)

<repeat per item>

## Interaction conventions

| ID or source | Scope | Behavior preserved | Approved deviation and decision, if any |
|---|---|---|---|

## Notes

<General remarks from the Curator. Items that will be consolidated in `ambiguity_log.md`.>
