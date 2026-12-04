# `--auto` defaults

When the user invokes `/reversa-migrate --auto`, the orchestrator skips the human pauses and applies these defaults. Before starting, the warning to the user lists each of them. Each auto-applied item is recorded in `ambiguity_log.md` with the tag `auto-decidido` (auto-decided) for later review.

## Paradigm Advisor

- Choose **option 1: adopt the natural paradigm of the target stack**.
- `derived_appetite` = `transformational`.

## Curator

- DECISÃO HUMANA (human decision) items are marked as pending in `ambiguity_log.md` and do not block the pipeline.
- 🟡 INFERRED items → MIGRAR (migrate), with the note "validate in the coding agent".
- 🔴 GAP and ⚠️ AMBIGUOUS items → DESCARTAR (discard) with the explicit note "auto-discarded, requires review".

## Strategist

- Adopts the strategy marked as **recommended**.
- Risks rated `critical` (`crítico` in Portuguese artifacts) that would depend on a human owner keep `owner = "to be defined"` (`"a definir"` in Portuguese artifacts) in `risk_register.md`.

## Designer

- **Topology (Phase 1)**: accepts the proposed modern topology (option 2). The justification recorded in `topology_decision.md` is the Designer's own; `ambiguity_log.md` carries the tag `auto-decidido` for later review. Rationale: `--auto` is for users who want the recommended path; refusing to decide would stop the pipeline and violate the `--auto` contract.
- **Architecture (Phase 2)**: approves the first proposal without iteration.
- Bounded contexts, events, and ADRs are accepted as proposed.

## Screen Translator

- **Mode (Phase 1)**: adopts the mode that the agent recommends for the detected source→target pair (literal for text-based pairs; modernized for platform changes; hybrid only with an explicit list, therefore never in `--auto`).
- **Interaction**: preserve the triggers, the granularity, and the validation of the legacy system, even when the visual design changes.
- Record insufficient evidence in `ambiguity_log.md` as pending; `--auto` does not approve interaction deviations.
- **Generation (Phase 2)**: accepts the generated `target_screens.md` and propagates deviations as `pendente` (pending). `--auto` does not approve deviations on its own; they stay in `ambiguity_log.md` as `auto-decidido` for later review, without blocking the handoff (exception to `--auto`: if a deviation is `tipo=correcao` (type=correction) in literal mode, the agent refuses and asks for human approval even in `--auto`, because changing text without sign-off breaks the expectation).
- The waiver of blocking above does not apply to a pending interaction deviation: keep the affected screen blocked.
- **Golden file capture**: not automated in `--auto` (the oracle driver is OQ-02). It only emits `manifest.yaml` with suggested commands.
- **Legacy system without UI**: sets the status `skipped` automatically, without asking.
- **Missing Discovery prerequisites** (`_reversa_sdd/design-system/` or `_reversa_sdd/ui/inventory.md`): creates a minimal `tokens-derived.md` and builds the inventory from the source code only; raises an alert in `ambiguity_log.md`.

## Inspector

- Uses parity criteria derived directly from the chosen paradigm (see `parity-coverage-matrix.md` in the agent).
- Does not negotiate the "accepted parity" criterion with the user.

## Manual modifications detected

- Adopts **option (a)**: preserve the manually modified version and abort the regeneration of that artifact. Never destroys human work.

## Mandatory warning

Always before starting `--auto`, present:

> "⚠️ `--auto` mode activated. The defaults below will be applied without a pause for confirmation:
>
> - Paradigm Advisor: adopt the natural paradigm of the stack (transformational).
> - Curator: ⚠️/🔴 items will be marked DESCARTAR (discard) with a note; 🟡 items will be marked MIGRAR (migrate) with a note.
> - Strategist: the recommended strategy will be adopted.
> - Designer (topology): the proposed modern topology will be adopted (option 2).
> - Designer (architecture): the first architecture proposal will be accepted.
> - Screen Translator (mode): adopts the recommended mode for the source→target pair. Hybrid mode never in `--auto`. On a legacy system without UI, status `skipped`.
> - Screen Translator (generation): deviations stay pending in `ambiguity_log.md` (not approved). Golden file capture is not automated (manifest only).
> - Inspector: parity criteria derived from the paradigm without interactive adjustment.
>
> The final `handoff.md` will highlight all the auto-decided items for later review.
> Confirm? (y/N; `s` also works for yes)"
