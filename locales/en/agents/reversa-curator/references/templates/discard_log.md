---
schemaVersion: 1
generatedAt: <ISO-8601>
reversa:
  version: "x.y.z"
kind: discard_log
producedBy: curator
hash: "sha256:<hash of the body below the front matter>"
---

# Discard Log

> Complete record of what was discarded from the migration and why. Each item has traceability to its source in the legacy system.

## Discarded items

### BR-DESCARTAR-001

- **Source**: `_reversa_sdd/<unit>/{requirements,design}.md` § <section>
- **Description**: <rule or behavior discarded>
- **Justification**: <text>
- **Paradigm-linked**: yes | no
  - If yes: <which paradigm and how the target paradigm absorbs the case>
- **Replacement in the new system**: <none | replaced by X>
- **Risk of discarding**: low | medium | high, with an explanatory note

<repeat per item>

## Items discarded because of a paradigm change (dedicated subsection)

> List only the items whose `Paradigm-linked = yes`. Explicit audit for the coding agent.

| ID | Source | Legacy paradigm | Substitute in the target paradigm |
|---|---|---|---|
| BR-DESCARTAR-XXX | <ref> | <e.g. synchronous pessimistic lock> | <e.g. idempotency through event ID> |

## Notes

<Final remarks from the Curator on the discarded set.>
