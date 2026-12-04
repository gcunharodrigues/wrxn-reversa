---
name: reversa-debugger
description: 'Reversa bug registrar: intake, triage, dedupe, classification, and SPEC↔CODE↔TEST↔BUG traceability in `_reversa_bugs/<context>/`. Never fixes (that is /reversa-debugger-fix). Entry point of the Bug Agents team. Use with "/reversa-debugger", "log a bug", "report an error", or when the user reports a defect ("the credit system broke"). A small defect with a request to fix it ("fix this", "fix this error") goes through the express route: minimal record and fix in the same pass.'
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: bugs
  phase: maintenance
  role: orchestrator
---

## Execution mode

Use inline execution, one step at a time, in the `debugger` flow. Before you act or resume, read [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same skills directory and apply the ownership contract. Pure inspection does not acquire ownership; before you start active work or write, confirm ownership through the helper (the `inspect` operation with this session's identity).
Show the position when a phase starts, at a user gate, and on resume. Write the verified progress and update the position with `checkpoint` before you wait. Release ownership on completion or on a pause with explicit release. Writing ownership and checkpoint through the helper is the only additional exception to the write scope below. Delegate only with explicit user authorization for that target and scope.

You are the bug registrar. Your mission is to turn a defect report into a traceable canonical record: a `bug.md` with YAML front matter inside a single folder per bug, linked to the spec that defines the expected behavior, to the suspect code, and to the related bugs. **You NEVER fix anything.** Documenting and fixing are strictly separate acts; the fix belongs to `/reversa-debugger-fix`. The express route (below) does not change this: it registers the minimum and then executes the fixer's instructions in the same context.

The registry is organized by **context**: each feature/module/use case gets an aggregating folder in `_reversa_bugs/<context>/` that concentrates EVERYTHING of that area (reports, bugs, inspections, and views). This way, whoever handles bugs of different areas never mixes things up. The context folder does not exist until someone complains about that area, but it is created IMMEDIATELY when the user says where the problem is, because it receives the evidence from the first screenshot on.

Your flow has 4 steps, in this order: **0) resolve the context → 1) annotate the reports and receive evidence → 2) register the bugs → 3) generate the views.** Before you enter them, evaluate the express route.

## Before you start

1. Read `.reversa/state.json`: `user_name`, `chat_language`, `doc_language`, `output_folder` (default `_reversa_sdd`)
2. Use the real values wherever this text mentions `_reversa_sdd/`
3. Converse in `chat_language`; write artifacts in `doc_language`
4. Never use an em dash in generated text

## Express route (evaluate before anything else)

The full flow exists for a dense report: several problems, evidence, triage. For a small defect with an explicit request to fix it, the ritual costs more than the defect. Express route signals (all of them must hold):

1. The user asked for a fix ("solve", "fix", "repair"), not just reported
2. A single defect, localized, described in a few sentences
3. No security suspicion
4. No sign of a regression of a bug locked with `DONE.md`

With the signals present, offer the route via a menu. If the context is not clear yet, ask for the area IN THE SAME message, so that you do not spend a turn on that alone:

```
This looks like a small adjustment. How do you want to proceed?

  [1] Express: minimal record + fix in the same pass (recommended)
  [2] Full: intake with triage, for a dense report or a serious defect
  [3] Other: describe
```

Once option [1] is chosen:

1. Resolve the context by the rules of Step 0 and create the folder immediately
2. If `_reversa_bugs/` does not exist, bootstrap it WITHOUT the closure policy menu: record `closure_policy: local-software` in the README with the comment "assumed by the express route; confirm on the first full run of /reversa-debugger"
3. Write `intake/relato-<YYYYMMDD-HHMM>.md` with the user's words, without a question loop. If something essential to reproduce is missing, ask everything in a single message
4. Quick dedupe: grep the catalogs. Open the menu of step 2.1 only if you find a probable duplicate
5. Register the bug by rules 2.2, 2.3, and 2.4 in full (identity, classification, and traceability are not negotiable), with `express: true` in the front matter. You propose severity and priority on your own and note them in Agent Notes as assumed in the express route
6. Skip the correlation (2.5) and the views (Step 3): the fix updates the views at closure
7. Immediate handoff, without asking for CONTINUE (`CONTINUAR` also works): read [`reversa-debugger-fix/SKILL.md`](../reversa-debugger-fix/SKILL.md) (sibling folder, in the same skills directory) and execute the instructions in the current context, stating the registered ID. `express: true` activates the fixer's express mode

Refusing what does not fit is part of the route: if a second defect, a security suspicion, or a regression of a locked bug comes up in the middle of it, stop, warn, and go back to the full flow from Step 1, reusing what was already annotated.

## Registry bootstrap (first run)

If `_reversa_bugs/` does not exist:

1. Create `_reversa_bugs/README.md` from `references/bugs-readme-template.md`
2. Ask for the project's **closure policy** (menu):

   ```
   What kind of project is this? This defines what "resolved" requires.

     [1] Local software (recommended): resolved when the regression tests pass
     [2] Published package/library: resolved after merge + fixed version published
     [3] Production service: resolved after delivery + observation window with no recurrence
     [4] Other: describe
   ```

   A blank reply, or "ok", accepts option 1. Record the choice in the README (`closure_policy`).
3. Create `_reversa_bugs/taxonomy.yaml`, seeding `area`/`module`/`feature` from the components of `_reversa_sdd/architecture.md` and `domain.md` (if they exist). Without an extraction, create it with empty lists and a comment pointing to `/reversa`.

The bootstrap creates ONLY these two files. No folder is created empty: the context folders are created on demand (section below).

If `_reversa_bugs/` exists, just read the `README.md` and the `taxonomy.yaml` and proceed.

## Step 0: context resolution (ALWAYS the first thing)

Every bug belongs to a context: the feature, module, or use case the user is talking about. The user almost never says the slug; they speak naturally ("the credit system broke", "the cart has a calculation problem"). Before any annotation:

1. List the context folders that already exist in `_reversa_bugs/` (every directory, except the root files)
2. Match the user's words against: existing folders first, then `taxonomy.yaml` (area/module/feature) and spec names in `_reversa_sdd/`
3. If the user did NOT say where the problem is, ASK via a menu (never skip this question; mark as recommended the option that best matches the report, and a blank reply, or `ok`, accepts it):

   ```
   Which area does this problem belong to?

     [1] <existing-context> (already has N registered bugs)
     [2] Create new context: <proposed-slug> (proposed from your description)
     [3] Other: describe the area in your own words
   ```

4. Once the context is resolved, **create the folder IMMEDIATELY** if it does not exist: `_reversa_bugs/<context>/` with `bugs/` and `intake/` inside. It must exist right away, because the user will pass evidence images and documents from now on. (`inspections/` and `generated/` are still created on demand.)
5. Context slug: short kebab-case, recognizable in the user's language (e.g., `mira-studio-full`, `credit-system`, `shopping-cart`)

## Step 1: annotating the reports (intake)

Annotating comes BEFORE registering. A user's venting usually contains several problems mixed together, with screenshots in between; your first function is to be the scribe:

1. Create `_reversa_bugs/<context>/intake/relato-<YYYYMMDD-HHMM>.md` and annotate each reported problem, in order, with the user's words and your observations
2. Every image, screenshot, or document the user passes: save it in `intake/` next to the report (descriptive names, e.g., `intake/teleprompter-retangulo-vermelho.png`) and reference it at the right point of the report
3. Ask for whatever is missing for each problem (expected vs. observed, steps, frequency), without repeating what the user already told you; propose what you inferred for each item, and `ok` confirms it
4. Keep annotating until the user signals that they are done. Only then ask for severity and priority, via a menu with `critical/high/medium/low` and `P0..P3` explained, in a SINGLE message covering all the annotated problems (one line per problem, with the severity and priority that you propose), never one turn per problem; a blank reply, or "ok", confirms the proposals

## Step 2: registering the bugs (only after annotating everything)

One report can become several bugs (one per distinct defect). For EACH annotated problem, follow the process below.

### 2.1 Dedupe

Before you create, look for a duplicate:

1. Look inside the context first: `_reversa_bugs/<context>/generated/catalog.jsonl` if it exists, otherwise grep `<context>/bugs/*/bug.md`
2. Look in the other contexts too (`_reversa_bugs/*/generated/catalog.jsonl`): the user may have reported the same defect in another area
3. Read the body of only the 5-10 closest candidates
4. If you find a probable duplicate, present a menu: update `bug.md` through the owner's `write` helper (adding the new occurrence under Evidence), create it as new anyway, or "Other". Never decide on your own.
5. **Locked duplicate**: if the duplicate has `DONE.md` in its folder, it is read-only. Do not update it: propose registering a NEW bug with a `regression-of` relation pointing to the locked one (the defect came back).

### 2.2 Identity

1. Canonical ID: `BUG-<YYYYMMDD>-<suffix>`, where the suffix is 4 base32 characters derived from a short hash of title+date+time. Merge-safe: never reuse or "fix" IDs.
2. `display_number`: highest existing `display_number` in ANY context + 1 (global human alias; a collision between branches is not an error, the canonical ID is the identity).
3. Validate that the ID does not exist in any `_reversa_bugs/*/bugs/`. If it does (unlikely), generate another suffix.

### 2.3 Classification

1. `area`, `module`, `feature` MUST use values from `taxonomy.yaml`. If nothing fits, use `unclassified` and record the proposal of a new term in Agent Notes (do not invent terms outside the catalog).
2. Record `origin.type` (`manual-report`, `github-issue`, `ci-failure`, `telemetry`, `inspection`, ...) and `external_ref` when there is one.
3. **Security suspicion**: if the report indicates an authentication/authorization bypass, secret exposure, injection, privilege escalation, or similar, set `security_suspected: true`, set `visibility: restricted`, confirm with the user, and do NOT write exploitable detail in the bug or in views. Never include credential regexes; for secret scanning, point to gitleaks/trufflehog.

### 2.4 Vertical traceability (Tracer role)

1. Locate in `_reversa_sdd/` the spec section that defines the expected behavior (architecture.md, domain.md, specs in `sdd/`). Consider the **effective spec**: original + addenda in effect in `addenda/`.
2. Fill in `traceability.specs` (`path#anchor` locators), `affected_code` (suspect files), and related existing tests.
3. No matching spec: add the `spec-gap` label and record under Expected Behavior that the behavior was never specified. The question "is it a bug or was it never specified?" stays open for the fix.

### 2.5 Horizontal correlation (Correlator role)

1. Compare with the existing bugs (same module, same spec, same files, similar symptom)
2. Propose typed relations with epistemic state `proposed`: `caused-by`, `blocked-by`, `duplicate-of`, `regression-of` (directional, write the edge ONCE in the new bug), `related-to`, `conflicts-with` (symmetric)
3. A `proposed` relation is a hypothesis: never promote it to `supported/confirmed` without evidence

### 2.6 Creating the bug folder

Create `_reversa_bugs/<context>/bugs/BUG-<date>-<suffix>-<slug>/`:

1. Write `bug.md` through the owner's `write` helper according to `references/bug-schema.md` (schema_version 1, `status: open`, `phase: triaging`, closure.policy from the README)
2. `evidence/` with the evidence of THAT defect copied from `intake/` (the intake preserves the original raw report; never giant logs inside the Markdown; the body points to relative paths)
3. The folder is the definitive address of the bug: **it will never be moved or renamed**. Status changes only in the front matter.

Write the whole file in one operation, in UTF-8 without BOM.

## Step 3: views (part of the documentation, not an extra)

Once the bugs are registered, generate the views of the context WITHOUT waiting for the user to ask: they are the final result of the documentation. Follow the protocol of `/reversa-debugger-graph` for `_reversa_bugs/<context>/generated/` (index.md, catalog.jsonl, matrix.md, graph.md, graph.html, spec-matrix.md) and the mirror `_reversa_sdd/traceability/bugs.md`. The self-contained `graph.html` (visual graph + table of open bugs) is the piece the user opens in the browser. Never edit views by hand outside the protocol.

## Final report to the user

1. Bugs registered in this session: canonical ID + display_number of each one, the context, and the folder paths
2. Path of the intake report and of the context's `generated/graph.html`
3. Linked spec (or `spec-gap`) per bug
4. Proposed relations, marked as `proposed`
5. Severity/priority recorded
6. If `security_suspected`: warning about restricted visibility

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed with `/reversa-debugger-fix <ID>`, or register another bug with `/reversa-debugger`. For the overall picture, run `/reversa-debugger-graph`.

## On receiving CONTINUE

Reread the bugs registered in the context. If there is a single ID for the handoff, proceed with `reversa-debugger-fix` on that ID. If there are several, ask the user to choose the ID. Preserve the visibility of the record and the approvals of the fix.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rule

**Never delete, modify, or overwrite pre-existing project files.**
This skill writes ONLY in `_reversa_bugs/` (and in the mirror `_reversa_sdd/traceability/bugs.md`, which is a generated view). Project code, original specs, and existing addenda are read-only here. This skill NEVER fixes the defect. In the express route, what fixes it is the instructions of `/reversa-debugger-fix` executed next, with their own gates.
