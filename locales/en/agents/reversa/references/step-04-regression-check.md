# Step 4, semantic regression check

> This step runs only on **re-extractions**, that is, when a reverse pipeline is executed in a project that already went through at least one `/reversa-coding` cycle. In projects without `_reversa_forward/` or without `regression-watch.md`, the regression check is silently skipped (the "Addenda reconciliation" at the end is still checked).

## Why it exists

Reversa is not only one-shot extraction. Each `/reversa-coding` leaves in `_reversa_forward/<feature>/regression-watch.md` a list of rules that must remain true in the next extraction. The reverse pipeline, when it re-runs, has the duty to check those rules against the current code and report regressions. This is Reversa's competitive differentiator against pure forward frameworks.

## When to run

After the **last line of Phase 5** of `.reversa/plan.md` is marked (✅ or `- [~] skipped: <reason>`), before the final "extraction completed" message. The trigger is position (last line of Phase 5), not agent name, because the last agent varies with the optional agents selected at install (the Reviewer can be absent, for example). Do the checks in this order:

1. Check whether `_reversa_forward/` exists at the project root. If it does not exist, skip straight to the "Addenda reconciliation" section.
2. List all subfolders of `_reversa_forward/` that contain `regression-watch.md`.
3. If the list is empty, skip straight to the "Addenda reconciliation" section.
4. Otherwise, proceed with the procedure below, one feature at a time.

## Procedure per feature

For each `_reversa_forward/<feature>/regression-watch.md`:

1. Load the file. Identify the main table of watch items (columns `ID | Source (file, section) | Expected rule after the change | Verification type | Violation signal`; in Portuguese artifacts, `ID | Origem | Regra esperada após mudança | Tipo de verificação | Sinal de violação`).
2. For each watch item of the main table (not the archived ones):
   2.1. Identify the `Verification type` (`Tipo de verificação` in Portuguese artifacts), possible values: `presença`, `ausência`, `redação`, `confidência`.
   2.2. Apply the matching check against the newly generated artifacts in `_reversa_sdd/`:
        - `presença` (presence): the rule must be present in `_reversa_sdd/domain.md` (or in the file named by the Source column) with the same semantic essence.
        - `ausência` (absence): the original rule must NOT appear in the SDD anymore.
        - `redação` (wording): the text was changed deliberately; check whether the new version matches the expectation.
        - `confidência` (confidence): the rule is still present, but the confidence (🟢, 🟡, 🔴) must be equal to or higher than expected.
   2.3. Assign a verdict:
        - 🟢 **green**, the expectation matched in full.
        - 🟡 **yellow**, there is semantic equivalence but the text differs, or the evidence is partial. Default verdict when there is ambiguity. It waits for human judgment.
        - 🔴 **red**, the expectation did NOT match. The rule confirmed before became a broken rule.
3. After you evaluate all watch items, update the `## Re-extraction history` section (`## Histórico de re-extrações` in Portuguese artifacts) of the same `regression-watch.md` by adding a dated block:

```
### Re-extraction YYYY-MM-DD HH:MM

| ID | Verdict | Note |
|----|----------|------------|
| W001 | 🟢 green | rule preserved in _reversa_sdd/domain.md#regra-X |
| W005 | 🔴 red | rule removed from the current code; unintended change |
| W010 | 🟡 yellow | equivalent text but it differs literally; waits for judgment |
```

4. DO NOT change the main table of watch items. DO NOT recycle IDs. DO NOT move watch items to "Archived" automatically.

5. For each watch item with three consecutive green verdicts (`verde` in Portuguese artifacts) in the history, and provided that `setup.json#watch.archive-after` allows it, move the item from the main table to the `## Archived` section (`## Arquivadas` in Portuguese artifacts) at the end of the file. Keep the original ID.

## Write policy

- Write the whole `regression-watch.md` in one operation, in UTF-8 without BOM.
- Never rewrite or delete entries of the re-extraction history.
- The new re-extraction block always goes at the top of the `## Re-extraction history` section (descending order).

## Report to the user

After you go through all the features, present:

1. Total features checked
2. Total watch items checked
3. Breakdown by verdict: green, yellow, red
4. Detailed list of the red verdicts (ID, feature, rule, reason for the divergence)
5. Detailed list of the yellow verdicts that asked for human judgment

If there is at least one red verdict, present a highlighted warning:

> 🔴 **Attention**, **N semantic regressions** were detected in previously coded features. Review before you go on.

If `setup.json#watch.block-on-red` is `true`, suggest that the user **not** proceed with new `/reversa-requirements` until each red verdict is triaged. Reversa only alerts; it never blocks the user's flow automatically.

## Addenda reconciliation

After you go through the features (or even if none has `regression-watch.md`), check whether `_reversa_sdd/addenda/` exists with `.md` files created by `/reversa-sync`. If it exists:

1. For each addendum whose `## Validity` section (`## Vigência` in Portuguese artifacts) does NOT contain a line `Superseded by the re-extraction of ...` (`Superado pela re-extração de ...` in Portuguese artifacts), append this line to the end of that section:

   ```
   Superseded by the re-extraction of YYYY-MM-DD.
   ```

2. Never delete the addendum, never rewrite the previous lines of the Validity section, never touch the other sections. Append-only; write the whole file in one operation, in UTF-8 without BOM.
3. Addenda already superseded in previous re-extractions stay as they are (they are history).
4. Include in the report to the user how many addenda were marked as superseded in this re-extraction.

The reason: the addenda are bridges between a forward delivery and the re-extraction. With the extraction regenerated from the current code, the deltas described in the addenda are already absorbed into the main artifacts, and the consumers (for example `/reversa-requirements` and `/reversa-plan`) must consider only addenda in effect.

## Special case, no `_reversa_sdd/`

If during the procedure `_reversa_sdd/` does not have the expected files (because the re-extraction was partial or the documentation level was reduced), record a 🟡 yellow verdict with the note `evidence missing, _reversa_sdd/<file> was not generated in this extraction` and go on.

## Known gap

Semantic equivalence between the expected rule and the extracted rule is a subjective assessment. When in doubt, prefer a yellow verdict. Reserve a red verdict for cases where the rule simply disappeared or was explicitly contradicted.
