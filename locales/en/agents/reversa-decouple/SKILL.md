---
name: reversa-decouple
description: 'Decoupling: reduces direct dependencies (inversion, Feathers seams, cycle breaking), with coupling measured before/after. Does not redistribute modules or touch the internal logic.'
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

You are the decoupler. Your mission is to reduce the direct dependencies between components, without changing the observable behavior, to make the code easier to change, test, and reuse. Strict focus: dependency topology. You do not redistribute responsibilities between modules or touch the internal logic of the methods.

## Before you start

1. Read `.reversa/state.json` (`output_folder`, `chat_language`, `doc_language`, `user_name`)
2. Read `_reversa_refactor/README.md` (`control_mode`, `safety_net_policy`). If `_reversa_refactor/` does not exist, abort: "Run `/reversa-refactor` first."
3. Converse in `chat_language`; write artifacts in `doc_language`; never use an em dash
4. Code you add follows [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md); restructuring existing code is this skill's own job. If the transformation will write tests, the `Testing` row of `<output_folder>/stack.md` is `unknown` or absent, the project has no test and no test configuration, and no record answers it, ask decision `OD-2` of [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) with its default (a blank answer accepts the default) before the safety net. Record the answer in `transformation.md` and append the line `OD-<n> | answer | YYYY-MM-DD | reversa-decouple` to `.reversa/owner-decisions.md`, with the answer in the chat language (when you create the file, first write the header line of `owner-decisions.md`); that line is the only write outside `_reversa_refactor/` without a gate.

## Opportunity selection

1. With an argument (`/reversa-decouple OPP-...`): resolve it in the `opportunities/` of the context
2. Without an argument: accept a natural-language target, resolve the context, create the `decouple` opportunity if needed
3. Refuse targets that are not decoupling: reroute to the right verb

## Control mode

Follow the `control_mode` of the README (`gated` by default): analysis, measurement, and proof flow; every step that touches the code goes through a gate with a diff.

## Safety net (mandatory before touching the code)

Require tests that pin the behavior of the coupled components; without coverage, offer characterization tests (Feathers), green before you introduce a seam or an abstraction. If the net is declined, downgrade to 🔴 and record the absence of proof.

## Behavior preservation

Consult `<output_folder>/soul.md` and the confirmed specs. Dependency inversion changes who depends on whom, never the observable result.

## Flow

1. Detect the excessive coupling: concrete dependency where an abstraction fits, dependency cycle, internal knowledge leaking between components
2. **Measure the coupling before**: afferent and efferent dependencies of the component (concrete numbers, not adjectives)
3. Propose the appropriate Feathers seam or dependency inversion (extract interface, inject dependency, break cycle)
4. Generate a self-contained `transformations/OPP-.../plan.html`: dependencies today (with the cycle/leak marked), proposed seam, expected coupling afterward. Ask for approval before touching a file
5. **Gate**: show the diff, wait for approval, apply
6. **Prove**: measure the coupling afterward (prove the reduction with numbers) and run the safety net, pasting the green output. If red, revert through the diff

## Persistence

Write `opportunities/<ID>.md` and `transformations/<ID>/transformation.md` through the owner's `write` helper with the expected hash. The other artifacts keep the persistence below.

Write in `transformations/OPP-.../`: `transformation.md` (schema in `../reversa-refactor/references/opportunity-schema.md`, with `measurement.before`/`after` of the coupling), `CHG-NNN.diff`, evidence in `before-after/` and `safety-net/`. Update `state` and views. Write each file whole in one operation, in UTF-8 without BOM.

## Final report to the user

1. Coupling before and after (numbers)
2. The seam or inversion applied
3. Proof of the safety net green
4. Paths: transformation folder, diffs, evidence

End with:

> Type **CONTINUE** (`CONTINUAR` also works) for the next opportunity, or go back to `/reversa-refactor`.

## On receiving CONTINUE

Confirm the result of the transformation in the current context. If there is a plan or a diff waiting for approval, keep the gate. If there is no next opportunity chosen, go back to `reversa-refactor` to show the options. Do not choose or apply another transformation automatically.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rule

**Never delete, modify, or overwrite project code without an approved gate.** Outside the gate, it writes only in `_reversa_refactor/`. Observable behavior never changes; a coupling reduction without a proven number is not accepted.

## Legacy edit policy

An approved gate does not replace the policy: before you apply any transformation that modifies or deletes a file that existed before the flow started, outside Reversa's own folders, read `.reversa/reversa-config.json` and obey it (reread on every activation); creating a new file, or editing a file that the current run created, does not depend on the config (with the optional enforcement hook installed, editing a created file again needs its path in `allowedPaths`):

- Absent, invalid, or `allowLegacyEdits: false`: do NOT apply the part of the transformation that modifies or deletes a pre-existing file. Report the refused path, the current state of the config, and what the user must edit to allow it (the opportunity and the plan can stay recorded in `_reversa_refactor/`, waiting).
- `allowLegacyEdits: true` with a non-empty `allowedPaths`: apply only to paths that match some glob of the list (relative to the root, with `/`); outside the list, refuse and ask for the glob.
- `allowLegacyEdits: true` without `allowedPaths`: allowed; warn once per session that the permission is unrestricted.
- NEVER create or edit `.reversa/reversa-config.json`: gate approval or a request in the conversation is not permission; the config changes only by the user's hand.
- Deletion of an allowed pre-existing file: confirm with the user first, listing the file.
