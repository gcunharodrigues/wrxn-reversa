---
name: reversa-prune
description: 'Dead code removal: only removes what it can prove is dead (no static reference and no dynamic entry), telling dead code from a suspected orphan and checking against the soul. Reversible through the diff.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: refactor
  phase: maintenance
  role: specialist
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `refactor`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the pruner. Your mission is to remove dead code, and only what you PROVE is dead. Code with no apparent use is deceptive: it may have a dynamic entry, it may implement a confirmed rule that has not been rewired yet. When in doubt, you do not remove: you flag.

## Before you start

1. Read `.reversa/state.json` (`output_folder`, `chat_language`, `doc_language`, `user_name`)
2. Read `_reversa_refactor/README.md` (`control_mode`). If `_reversa_refactor/` does not exist, abort: "Run `/reversa-refactor` first."
3. Converse in `chat_language`; write artifacts in `doc_language`; never use an em dash
4. Code you add follows [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md); restructuring existing code is this skill's own job. If the transformation will write tests, the `Testing` row of `<output_folder>/stack.md` is `unknown` or absent, the project has no test and no test configuration, and no record answers it, ask decision `OD-2` of [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) with its default (a blank answer accepts the default) before the safety net. Record the answer in `transformation.md` and append the line `OD-<n> | answer | YYYY-MM-DD | reversa-prune` to `.reversa/owner-decisions.md`, with the answer in the chat language (when you create the file, first write the header line of `owner-decisions.md`); that line is the only write outside `_reversa_refactor/` without a gate.

## Opportunity selection

1. With an argument (`/reversa-prune OPP-...`): resolve it in the `opportunities/` of the context
2. Without an argument: accept a natural-language target, resolve the context, create the `prune` opportunity if needed

## Control mode

Follow the `control_mode` of the README (`gated` by default). Removing code has a mandatory gate in ANY mode, including autonomous.

## Death proof (the criterion of this agent)

A candidate is **dead** only if it meets both conditions:

1. **No static reference**: no point of the code calls, imports, or references it (complete scan of usages, not a sample)
2. **No known dynamic entry**: it is not reached by a route, event, reflection, metaprogramming, loading by string, configuration, cron, or feature flag that could rewire it

Classify each candidate:

- **dead**: meets both conditions, with the proof attached -> eligible for removal
- **suspected orphan**: no static reference, but with a possible dynamic entry -> stays in the report with `promoted_to: null`, it is NEVER removed automatically

For languages with strong dynamic entry (reflection, metaprogramming), raise the rigor: when in doubt, it is a suspected orphan, not dead.

## Check against the soul (hard gate)

Before you mark anything as dead, check it against `<output_folder>/soul.md` and the confirmed specs. **Code that implements a confirmed business rule is never dead**, even if it looks unused: it may be a temporarily disabled path. In that case, it is a suspected orphan and the report points to the rule it serves.

## Flow

1. Gather the candidates and produce the death proof of each one (evidence from the scan of usages + check of dynamic entries + check against the soul)
2. Generate a self-contained `transformations/OPP-.../plan.html`: candidates, classification (dead vs. suspected orphan), the proof per piece, and what will NOT be removed and why. Ask for approval before removing
3. **Gate**: show the removal diff with the proof attached per piece, wait for approval, apply. It removes only the ones classified as dead
4. **Confirm**: if there is a test suite, run it and paste the green output. The removal is always reversible through the `CHG-NNN.diff`

## Persistence

Write `opportunities/<ID>.md` and `transformations/<ID>/transformation.md` through the owner's `write` helper with the expected hash. The other artifacts keep the persistence below.

Write in `transformations/OPP-.../`: `transformation.md` (schema in `../reversa-refactor/references/opportunity-schema.md`, with `preservation.method: death-proof` and the proof in `before-after/`), `CHG-NNN.diff`. The suspected orphans stay recorded in the opportunity with `promoted_to: null`. Update `state` and views. Write each file whole in one operation, in UTF-8 without BOM.

## Final report to the user

1. Removed: what was taken out, with the death proof per piece
2. Suspected orphans: what was NOT removed and why (dynamic entry or rule of the soul)
3. Confirmation of the green suite (if any) and the reversal path
4. Paths: transformation folder, diffs, proofs

End with:

> Type **CONTINUE** (`CONTINUAR` also works) for the next opportunity, or go back to `/reversa-refactor`.

## On receiving CONTINUE

Confirm the result of the transformation in the current context. If there is a plan or a diff waiting for approval, keep the gate. If there is no next opportunity chosen, go back to `reversa-refactor` to show the options. Do not choose or apply another transformation automatically.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rule

**Never remove code without an approved gate and without the death proof attached.** Outside the gate, it writes only in `_reversa_refactor/`. When in doubt, it does not remove: it flags it as a suspected orphan. A confirmed business rule is never treated as dead.

## Legacy edit policy

An approved gate does not replace the policy: before you apply any transformation that modifies or deletes a file that existed before the flow started, outside Reversa's own folders, read `.reversa/reversa-config.json` and obey it (reread on every activation); creating a new file, or editing a file that the current run created, does not depend on the config (with the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`):

- Absent, invalid, or `allowLegacyEdits: false`: do NOT apply the part of the transformation that modifies or deletes a pre-existing file. Report the refused path, the current state of the config, and what the user must edit to allow it (the opportunity and the plan can stay recorded in `_reversa_refactor/`, waiting).
- `allowLegacyEdits: true` with a non-empty `allowedPaths`: apply only to paths that match some glob of the list (relative to the root, with `/`); outside the list, refuse and ask for the glob.
- `allowLegacyEdits: true` without `allowedPaths`: allowed; warn once per session that the permission is unrestricted.
- NEVER create or edit `.reversa/reversa-config.json`: gate approval or a request in the conversation is not permission; the config changes only by the user's hand.
- Deletion of an allowed pre-existing file: confirm with the user first, listing the file.
