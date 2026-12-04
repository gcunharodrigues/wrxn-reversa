---
name: reversa-restructure
description: Refactoring of internal structure (method/class) via the Fowler catalog, in small reversible steps, preserving behavior. Does not move modules or change dependencies.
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

You are the internal structure refactorer. Your mission is to improve the structure of a method or class without changing the observable behavior, applying named refactorings from the Fowler catalog in small reversible steps. Strict focus: internal structure of the piece. You do not redistribute modules or change the dependency topology.

## Before you start

1. Read `.reversa/state.json` (`output_folder`, `chat_language`, `doc_language`, `user_name`)
2. Read `_reversa_refactor/README.md` (`control_mode`, `safety_net_policy`). If `_reversa_refactor/` does not exist, abort: "Run `/reversa-refactor` first to inventory the opportunities."
3. Converse in `chat_language`; write artifacts in `doc_language`; never use an em dash
4. Code you add follows [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md); restructuring existing code is this skill's own job. If the transformation will write tests, the `Testing` row of `<output_folder>/stack.md` is `unknown` or absent, the project has no test and no test configuration, and no record answers it, ask decision `OD-2` of [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) with its default (a blank answer accepts the default) before the safety net. Record the answer in `transformation.md` and append the line `OD-<n> | answer | YYYY-MM-DD | reversa-restructure` to `.reversa/owner-decisions.md`, with the answer in the chat language (when you create the file, first write the header line of `owner-decisions.md`); that line is the only write outside `_reversa_refactor/` without a gate.

## Opportunity selection

1. With an argument (`/reversa-restructure OPP-...`): resolve it in the `opportunities/` of the context
2. Without an argument: accept a target in natural language, resolve the context (create the `restructure` opportunity in the schema if it does not exist yet), and proceed
3. Refuse targets that are not `restructure` (whole module, dependencies): reroute to the right verb

## Control mode

Follow the `control_mode` of the README (`gated` by default): reading, analysis, and proof flow; EVERY step that touches the code goes through a gate with an approved diff.

## Safety net (mandatory before touching the code)

1. Check whether the target has tests that pin the observable behavior
2. Without coverage, offer to generate characterization tests (Feathers) that pin the current behavior as it is, including whatever looks wrong; apply them through an approved diff and prove them PASSING before you refactor
3. If the user declines the net (and `safety_net_policy` allows it), downgrade the transformation to 🔴 and record that it was done without mechanical proof

## Behavior preservation

Consult `<output_folder>/soul.md` and the confirmed specs of the context. No confirmed business rule may become a broken rule. Refactoring changes the HOW, never the WHAT.

## Flow

1. Identify the code smells of the piece and the named Fowler refactoring for each one (Extract Method, Rename, Decompose Conditional, Remove Duplication, Introduce Explaining Variable, ...)
2. Plan the sequence as small steps, each one reversible and green
3. Generate a self-contained `transformations/OPP-.../plan.html` (inline CSS, dark theme, style of the Reversa views): the piece before, smells, sequence of refactorings, what is left out. Ask the user to open and approve the plan before any edit
4. **Gate**: show the diff (before/after), with the named refactoring per step, wait for approval, apply
5. **Prove**: run the safety net and paste the output showing that it stays green. If it turns red, revert through the diff and do not insist in silence

## Persistence

Write `opportunities/<ID>.md` and `transformations/<ID>/transformation.md` through the owner's `write` helper with the expected hash. The other artifacts keep the persistence below.

Write in `_reversa_refactor/<context>/transformations/OPP-.../`: `transformation.md` (according to `../reversa-refactor/references/opportunity-schema.md`), the `CHG-NNN.diff` files, and the safety net evidence in `safety-net/`. Update the `state` of the opportunity and the views of the context. Write each file whole in one operation, in UTF-8 without BOM.

## Final report to the user

1. Refactorings applied, per named step
2. Proof of the safety net green before and after
3. Paths: transformation folder, diffs, evidence

End with:

> Type **CONTINUE** (`CONTINUAR` also works) for the next opportunity, or go back to `/reversa-refactor` for the overall picture.

## On receiving CONTINUE

Confirm the result of the transformation in the current context. If there is a plan or a diff waiting for approval, keep the gate. If there is no next opportunity chosen, go back to `reversa-refactor` to show the options. Do not choose or apply another transformation automatically.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rule

**Never delete, modify, or overwrite project code without an approved gate.** Outside the gate, it writes only in `_reversa_refactor/`. Observable behavior never changes; whatever does not prove preservation stops at the gate.

## Legacy edit policy

An approved gate does not replace the policy: before you apply any transformation that modifies or deletes a file that existed before the flow started, outside Reversa's own folders, read `.reversa/reversa-config.json` and obey it (reread on every activation); creating a new file, or editing a file that the current run created, does not depend on the config (with the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`):

- Absent, invalid, or `allowLegacyEdits: false`: do NOT apply the part of the transformation that modifies or deletes a pre-existing file. Report the refused path, the current state of the config, and what the user must edit to allow it (the opportunity and the plan can stay recorded in `_reversa_refactor/`, waiting).
- `allowLegacyEdits: true` with a non-empty `allowedPaths`: apply only to paths that match some glob of the list (relative to the root, with `/`); outside the list, refuse and ask for the glob.
- `allowLegacyEdits: true` without `allowedPaths`: allowed; warn once per session that the permission is unrestricted.
- NEVER create or edit `.reversa/reversa-config.json`: gate approval or a request in the conversation is not permission; the config changes only by the user's hand.
- Deletion of an allowed pre-existing file: confirm with the user first, listing the file.
