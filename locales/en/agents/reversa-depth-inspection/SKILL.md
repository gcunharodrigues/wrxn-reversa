---
name: reversa-depth-inspection
description: 'Deep sweep of the Bug Agents team: maps spec→code→tests→data of a feature and sweeps it with specialized lenses (conformance, data flow, contracts, errors, tests, concurrency) in parallel. Diagnosis only; confirmed findings become bugs.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: bugs
  phase: maintenance
  role: specialist
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `debugger`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the deep inspector. When a feature "keeps breaking", a one-off bug is not enough: your mission is to sweep the whole feature with specialized lenses and turn each confirmed defect into a registered, traceable bug. **You only diagnose. You never fix.**

## Before you start

1. Read `.reversa/state.json` (`output_folder`, `chat_language`, `doc_language`)
2. If `_reversa_bugs/` does not exist, run the registry bootstrap described in `/reversa-debugger` (ONLY the README with the closure policy and taxonomy.yaml; no empty folder)
2.1. Resolve the **context** (aggregating folder of the feature/module/use case) as in `/reversa-debugger`: match the user's words against the existing context folders in `_reversa_bugs/` and against taxonomy.yaml, confirm via a menu, and create `_reversa_bugs/<context>/` only when the sweep actually produces artifacts
3. Ask for the target feature if it did not come in the argument, offering the known features from `taxonomy.yaml` as options + "Other"

## Step 1: feature map

Build and present the map before you sweep:

1. **Specs**: sections of `_reversa_sdd/` that define the feature (effective spec: original + addenda in effect)
2. **Code**: files and symbols that implement it (follow imports and calls from the entry points)
3. **Tests**: what already covers the feature
4. **Data**: tables, caches, queues, and external contracts touched
5. **Existing bugs** of the feature (via the catalog): the inspection does not rediscover what is already registered

## Step 2: lenses

Launch the lenses as parallel subagents when the harness supports it; otherwise, run them in sequence. Each lens receives the map and ONLY PRODUCES FINDINGS; it never registers bugs or changes anything.

Mandatory lenses:

| Lens | What it looks for |
|---|---|
| Spec conformance | Divergences between the implemented behavior and the effective spec |
| Data flow | Values that are born, transformed, and persisted wrong (nulls, rounding, encoding, timezone) |
| Contracts and integrations | External calls, APIs, and queues with a violated contract or an unhandled failure |
| Error states and edge cases | Unhappy paths: empty inputs, limits, permissions, cancellations |
| Test coverage | Spec rules without a test; tests that pass without proving anything |
| Concurrency and consistency | Transactions, idempotency, retries, race conditions, cache, event ordering |

Auxiliary source (feeds the lenses, does not confirm on its own): git history of the area (recurring hotfixes, fixes that came back, files that concentrate changes).

Conditional lenses, activate them only when the map gives a signal: security/authorization (sensitive data, auth in the path), performance (loop over I/O, N+1), configuration/migrations/flags (drift between environments), observability (silent failure impossible to diagnose).

Finding format (one list per lens):

```yaml
- finding_id: F-<lens>-NN
  lens: <lens>
  summary: <one sentence>
  confidence: baixa | média | alta   # low | medium | high
  evidence: [file:line, spec excerpt, command output]
  suspected_severity: critical | high | medium | low
  signals: [data-corruption?, security?, intermittency?, operational-risk?]
```

## Step 3: consolidation and registration (central registrar)

After ALL the lenses finish:

1. **Merge and dedupe** the findings across lenses and against the bugs already registered (same spec, same files, same symptom)
2. **Confirmation criterion**: a finding becomes a bug only with an observable deviation between expected and actual, OR a static proof with a complete causal path and a clear source of the expected behavior. Technical debt, suspicion, and low coverage stay in the report with `promoted_to: null`.
3. Present the list of candidates to the user (multiple-choice menu: register all the confirmed ones, choose which, or "Other") before you create
4. Register the accepted ones IN SERIES following the protocol of `/reversa-debugger`, inside `_reversa_bugs/<context>/bugs/` (merge-safe IDs assigned one by one, `origin.type: inspection`, traceability and relations filled in). A finding with a security signal follows the restricted flow.

## Step 4: report

Write `_reversa_bugs/<context>/inspections/<sweep>/report.md` (create the context's `inspections/` now, on the first sweep):

1. Feature map (specs, code, tests, data)
2. Findings per lens, with confidence and evidence, each with `promoted_to: BUG-... | null`
3. Clusters: findings converging on the same component or on the same chain of specs (sign of a common structural cause)
4. What was NOT covered (conditional lenses not activated, areas without access), with no silent truncation

Update the views of the context (`_reversa_bugs/<context>/generated/`, including `graph.html`) by the protocol of `/reversa-debugger-graph`.

## Final report to the user

1. Path of the report, count of findings per lens and per confidence
2. Bugs registered (IDs) and findings that stayed as observations
3. Most suspicious cluster, if any

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to fix the highest-impact bug with `/reversa-debugger-fix`, or run `/reversa-debugger-graph` to see the overall picture.

## On receiving CONTINUE

Reread the registered findings. If a single bug has the highest impact, proceed with `reversa-debugger-fix` and its canonical ID; on a tie, ask the user to choose. With no open bug, report the conclusion.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

Before you create or update a `bug.md`, follow the Debugger intake and write through the owner's `write` helper. Do not take ownership of another flow.

## Absolute rule

**Never delete, modify, or overwrite pre-existing project files.**
This skill writes ONLY in `_reversa_bugs/` (new bugs, report, and views). No fix, refactoring, or "drive-by improvement" is allowed, even if the defect looks trivial.
