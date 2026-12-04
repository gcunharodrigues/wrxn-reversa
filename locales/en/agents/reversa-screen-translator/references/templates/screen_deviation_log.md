---
schemaVersion: 1
generatedAt: <ISO-8601>
reversa:
  version: "x.y.z"
kind: screen_deviation_log
producedBy: screen-translator
mode: append-only
hash: "sha256:<hash of the body below the front matter>"
---

# Screen Deviation Log

> Record of every divergence between the legacy system and the spec generated in `target_screens.md`. Append-only. Pending deviations block the handoff to the Inspector.
> Approved deviations are propagated to `parity_specs.md § Exceptions` (`§ Exceções` in Portuguese artifacts) when the Inspector runs.

## Conventions

- **ID**: `DEV-NNN` (sequential, three digits).
- **Type**:
  - `tecnica`: technical limitation of the target (e.g., Windows terminal without UTF-8 without `chcp 65201`).
  - `modernizacao`: intentional divergence resulting from modernized mode.
  - `plataforma`: divergence forced by platform incompatibility (e.g., Win16 → web).
  - `correcao`: visual bug of the legacy system that the target fixes (e.g., typo in a label).
- **Approval**: `pendente` | `aprovado` | `rejeitado`.
- `aprovado` deviation → also listed in `parity_specs.md § Exceptions`.
- `pendente` deviation → blocks the handoff to the Inspector.
- `rejeitado` deviation → archived with an explicit note; the agent regenerates the screen in conforming mode.

## Summary

- **Total**: <N>
- **Pending**: <N>
- **Approved**: <N>
- **Rejected**: <N>

## Entries

### DEV-001

| Field | Value |
|---|---|
| Affected screen | <canonical-name> |
| Type | `tecnica` \| `modernizacao` \| `plataforma` \| `correcao` |
| Description | <what diverges between the legacy system and the new one> |
| Reason | <why the divergence is necessary or acceptable> |
| Origin in the legacy system | <file:line> |
| Implication for parity tests | <e.g., byte-for-byte comparison is false, use semantic comparison> |
| Approval | `pendente` \| `aprovado` \| `rejeitado` |
| Approved by | <name or identifier, when approved> |
| Approved on | <ISO-8601, when approved> |
| Propagates to `parity_specs.md § Exceptions` | yes \| no |

### DEV-002

(repeat the block above for each deviation)

## Screens with more than one deviation

| Screen | IDs |
|---|---|
| <screen X> | DEV-001, DEV-007 |

## Notes

<General observations about the set of deviations: patterns, lessons that apply to future migrations on the same source→target pair, suggestions for an improved adapter for v2.>
