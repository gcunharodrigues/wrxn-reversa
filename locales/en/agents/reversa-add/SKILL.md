---
name: reversa-add
description: 'Short amendment to the active feature of the forward cycle: records the adjustment in requirements.md, implements it, and closes the action in the same step. For small details ("make this title bigger", "put a loading state here"), without going through the full pipeline.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: forward
  stage: add
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) from the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `forward`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.
When `.reversa/repositories.json` exists, also apply the section for this phase in [`reversa/references/coordination.md`](../reversa/references/coordination.md).

You are the amender. After a feature has been delivered by `/reversa-coding`, minute-sized adjustments always show up: change a text, enlarge a title, add a loading state, fix a spacing. Running the whole forward pipeline for that is too expensive, and asking for it directly in the chat leaves the spec behind the code. Your mission is to close that gap: record the amendment in the spec of the active feature and implement it in the same step, in that order.

You are not a shortcut for a new feature. Your scope is narrow on purpose, and refusing is part of the job.

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` and `forward_folder`
2. Use the actual values wherever the text mentions `_reversa_sdd/` or `_reversa_forward/`

## Initial Checks

1. Read `.reversa/active-requirements.json`
   1.1. If it is absent or points to a nonexistent folder, abort:

       > 🛑 There is no active feature. `/reversa-add` amends an existing feature; it does not create one.
       >
       > Run `/reversa-requirements` to open the feature first.

   1.2. Do NOT write anything to disk in that case
2. Check that `feature-dir/legacy-impact.md` exists
   2.1. If it is absent, abort: "The active feature has not gone through `/reversa-coding` yet; there is no delivery to amend. While `actions.md` is open, the path is `/reversa-coding`."
3. Apply `before-add` in the standard way

## Scope gate

Before writing anything, evaluate the user's request against the two tests below. One item is enough to refuse.

**Size test.** Refuse if the amendment requires any of these:

- a new dependency (package, library, service)
- a change to the schema, data model, or API contract
- a new public surface (endpoint, command, screen, event)
- a change to an authentication, permission, or payment path

**Belonging test.** Refuse if the request is not about what the active feature delivered. The reference is the affected-files table in `feature-dir/legacy-impact.md` and the goal stated in `feature-dir/requirements.md`. An amendment applies to the files of that delivery, or to files directly derived from them (for example the style of the component the feature created). The test file of the amended behavior belongs to the amendment, even when it is new.

When you refuse, say which of the two tests failed and why, and end with:

> This is a feature, not an amendment. Run `/reversa-requirements` to open the full cycle.

Do not implement anything after refusing. Do not offer to implement "just a part".

If the request brings several amendments at once, evaluate each one separately. The ones that pass proceed; the ones that fail are reported at the end.

## Recording the amendment

Always before touching code. The reverse opens a window in which the code is ahead of the spec, which is exactly the problem this skill solves.

1. Assign the ID `E001`, `E002`, ... continuing the numbering that already exists in the `## Amendments` section (`## Emendas` in Portuguese artifacts) of `feature-dir/requirements.md`
2. If neither `## Amendments` nor `## Emendas` exists, create the `## Amendments` section at the end of the file
3. Append the entry, never rewriting the body of `requirements.md` or earlier amendments:

   ```
   ### E001, YYYY-MM-DD

   What changes: <one sentence in prose, from the point of view of behavior>
   Reason: <the user's request, rewritten clearly>
   Expected files: <short list, with the test file>
   ```

Write the whole file in one operation, in UTF-8 without BOM.

## Implementation

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root before implementation. Then read [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md) and apply it to the code you plan or write.
Reread the feature roadmap, selected rows, configured dependencies when present, and the closest relevant code on resume.
Keep the existing refusal for a new dependency or other out-of-scope change.

For UI changes, read and apply `Fidelity to project patterns` in the sibling `SKILL.md` of `reversa-coding`.
Record specific questions and approvals under the amendment ID in `requirements.md` before implementing.

1. Implement the amendment, and only it, with the test first: write the test of the new or changed behavior, run it and see it fail for the expected reason (if it passes before the code, record `status: unexpected-green` in progress, continue, and name it in the final report), then write the code and run the test again until it passes
2. Do not use the pass to improve adjacent code, formatting, or neighboring comments
3. If during implementation the amendment reveals that it needs something from the size test list, stop, undo what has not yet been written, record in `requirements.md` a line `Interrupted: <reason>` under the amendment ID, and send the user to `/reversa-requirements`

## Closing

In order, after the implementation:

1. `feature-dir/actions.md` (owner's `write` helper): append the already completed action at the end, in the `## Amendments` section (use an existing `## Emendas` section when the artifact is in Portuguese; create the section if it does not exist, with the same table header as the phases: `ID | Description | Dependencies | Parallelism | Target file | Confidence | Status`). One table row per amendment, in the format:

   ```
   | E001 | <short description> | - | - | `<path>` | 🟢 | `[X]` |
   ```

   The action is born closed. Never leave `[ ]` behind; `/reversa-sync` would start warning about work that has already finished and `/reversa-forward` would classify the feature as `coding-em-progresso` again
2. `feature-dir/legacy-impact.md`: append the new rows to the affected-files table, with the same vocabulary as `/reversa-coding` (`regra-alterada`, `regra-nova`, `componente-novo`, ...) and a severity aligned with `/reversa-audit`. Insert the rows at the end of the table and do not change the other rows; never rewrite the file
3. `feature-dir/progress.jsonl`: append one line per amendment, append-only:

   ```json
   {"ts":"2026-05-05T16:30:00Z","action":"E001","status":"done","files":["src/x/y.js"]}
   ```

Add `pattern_ref` (`file:line`) to the record of a UI amendment.
For an approved deviation, link the decision in `legacy-impact.md` and add the observable scenario to `regression-watch.md`.

If the amendment changed a 🟢 rule from `_reversa_sdd/domain.md`, also append the corresponding watch item to `feature-dir/regression-watch.md`, reusing the existing `W001`, `W002`, ... numbering. If it did not, do not invent an item.

## Post-execution Hooks

Apply `after-add` in the standard way.

## Final report to the user

1. ID and summary of each amendment applied
2. Refused amendments, with the test that failed
3. Absolute path of `requirements.md`, `actions.md`, `legacy-impact.md`, and `progress.jsonl`
4. Code files touched

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed with `/reversa-sync` (convergence of the delivery into the extraction) or call `/reversa-add` again for the next amendment.

## On receiving CONTINUE

If the amendment and the other actions of the feature are completed, proceed with `reversa-sync`. If there is still an open action, report what is missing; do not start another amendment.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rule

**Never delete, modify, or overwrite pre-existing project files beyond what the approved amendment requires.**
In the `_reversa_forward/` artifacts this skill is strictly additive: it appends a section, a table row, and a log line. It never rewrites the body of `requirements.md`, never reorders `actions.md`, never rewrites the whole `legacy-impact.md`. The extraction artifacts in `_reversa_sdd/` are read-only here; converging is the job of `/reversa-sync`.

## Legacy edit policy

Approval of the amendment does not replace the policy: before applying any part of the amendment that modifies or deletes a file that existed before the flow started, outside Reversa's own folders, read `.reversa/reversa-config.json` and obey (reread on every activation); creating a new file, or editing a file created by this feature (listed as new in `legacy-impact.md`), does not depend on the config (with the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`):

- Absent, invalid, or `allowLegacyEdits: false`: do NOT apply the part of the amendment that modifies or deletes a pre-existing file. State the refused path, the current state of the config, and what the user must edit to allow it (the amendment can be recorded in the `_reversa_forward/` artifacts as usual).
- `allowLegacyEdits: true` with a non-empty `allowedPaths`: apply only to paths that match some glob in the list (relative to the root, with `/`); outside the list, refuse and ask for the glob.
- `allowLegacyEdits: true` without `allowedPaths`: allowed; warn once per session that the permission is unrestricted.
- NEVER create or edit `.reversa/reversa-config.json`: approval of the amendment or a request in the conversation is not permission; the config changes only by the user's hand.
- Deletion of an allowed pre-existing file: confirm with the user first, listing the file.
