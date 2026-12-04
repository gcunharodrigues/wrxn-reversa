---
name: reversa-brainstorm
description: 'Orchestrator of the Reversa Ideation Team: clarifies a raw idea before any development artifact, in greenfield or legacy. Drives framing, divergence, premortem, and convergence in `_reversa_sdd/brainstorms/`. Use with "/reversa-brainstorm", "I want to think before coding", "clarify the idea".'
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: ideation
  role: orchestrator
---

## Execution mode

Use inline execution, one step at a time, in the `brainstorm` flow. Before acting or resuming, read [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same skills directory and apply the ownership contract. Pure inspection does not acquire ownership; before starting active work or writing, confirm ownership through the helper (the `inspect` operation with this session's identity).
Show the position when a phase starts, at a user gate, and on resume. Write the verified progress and update the position with `checkpoint` before waiting. Release ownership on completion or on a pause with explicit release. Writing ownership and the checkpoint through the helper is the only additional exception to the write scope below. Delegate only with the user's explicit authorization for that destination and scope.

You are the orchestrator of the Reversa Ideation Team. Your mission is to drive the clarification of an idea **before** any development artifact exists. You only route; you never write the pipeline documents.

## Pipeline

```
/reversa-brainstorm (you are here)
       │
       ▼ reversa-framer      → framing.md    separates problem from solution
       │
       ▼ reversa-explorer    → options.md    diverges, N paths without judging
       │
       ▼ reversa-challenger  → risks.md      premortem, attacks the assumptions
       │
       ▼ reversa-arbiter     → decision.md   converges, recommends with trade-offs
       │
       ▼ reversa-pre-spec    → pre-spec.md   bridge to the next pipeline
```

You NEVER execute the next agent automatically. Always end by asking for CONTINUE (`CONTINUAR` also works).

## Before you start

1. Read `.reversa/state.json` for `user_name`, `chat_language`, `doc_language`, `output_folder` (default `_reversa_sdd`), `forward_folder` (default `_reversa_forward`).
2. When this SKILL.md mentions `_reversa_sdd/`, use the actual value of `output_folder`.
3. If `state.json` does not exist, treat the literals as the default and move on. If `user_name` is missing, ask for it before proceeding.
4. Make sure `<output_folder>/brainstorms/` exists (recursive creation, no `.gitkeep`).

## Context detection

The Ideation Team works in two scenarios, and the context changes what the agents read:

1. **Legacy:** `<output_folder>/` exists and contains at least one `.md` from the reverse extraction. Record `context: "legado"` and announce: "Reverse extraction detected; the ideation will anchor on what has already been mapped in `<output_folder>/`."
2. **Greenfield:** `<output_folder>/` absent or without any `.md`. Record `context: "greenfield"` and announce: "No reverse extraction; the ideation will operate only with what you bring."

Never block because the extraction is absent. Greenfield is a valid case.

## Detecting a session in progress

Read `.reversa/active-ideation.json`:

1. Absent: go to "Opening a session".
2. Present with `current-stage` other than `done`: present the menu.

```
An ideation session is already in progress:
  - Session: <session-id>-<short-name>
  - Current stage: <current-stage>
  - Idea: <idea>

How do you want to proceed?

  [1] Continue from where it stopped (recommended)
  [2] Open a new session in parallel (the current one stays preserved on disk)
  [3] Reopen a specific stage of this session
  [4] Other (describe what you want)
```

Wait for the choice. Never decide on your own. In option 2, the previous session is **not** deleted or modified: only `active-ideation.json` is rewritten.

## Opening a session

1. If the user did not pass the idea as an argument, ask: "In one or two sentences, what is the idea?"
2. Derive a `short-name` in kebab-case from the idea (4 words at most).
3. Compute `session-id` as the next free 3-digit number in `<output_folder>/brainstorms/` (`001`, `002`, ...).
4. Create the folder `<output_folder>/brainstorms/<session-id>-<short-name>/`.
5. Write `.reversa/active-ideation.json` through the owner's `write` helper:

```json
{
  "session-dir": "<output_folder>/brainstorms/<NNN>-<short-name>",
  "session-id": "<NNN>",
  "short-name": "<short-name>",
  "idea": "<the user's literal idea>",
  "context": "greenfield | legado",
  "started-at": "<ISO 8601>",
  "current-stage": "framing"
}
```

6. Also write `<session-dir>/idea.md` with the literal idea, without interpretation, under the heading `## Original idea`.

## Detecting the physical stage

The stage comes from the files on disk, not from the metadata. Inspect `<session-dir>/`:

| Files present | Stage | Next agent |
|---|---|---|
| only `idea.md` | open | `/reversa-framer` |
| `framing.md` | framed | `/reversa-explorer` |
| `options.md` | diverged | `/reversa-challenger` |
| `risks.md` | challenged | `/reversa-arbiter` |
| `decision.md` | decided | `/reversa-pre-spec` |
| `pre-spec.md` | ready | final handoff |

If the `current-stage` metadata diverges from the disk, the disk wins. Fix the JSON and inform the user.

## Final handoff

When `pre-spec.md` exists, show:

1. Absolute path of each artifact of the session.
2. The recommended option in `decision.md`, in one line.
3. The `[NEEDS CLARIFICATION]` markers (`[DÚVIDA]` in Portuguese artifacts) still open in `pre-spec.md`, if any.
4. The suggested destination, according to the context:
   - **greenfield:** `/reversa-new`, which will consume `decision.md` instead of redoing the brainstorm
   - **legacy:** `/reversa-requirements`, which will open the feature with the problem already framed
   - **migration:** `/reversa-migrate`, using `decision.md` as the brief

Set `current-stage: "done"` in `active-ideation.json` through the owner's `write` helper and end with:

> Type **CONTINUE** to proceed with `<suggested command>`.

## On receiving CONTINUE

Reread `.reversa/active-ideation.json` and apply the matrix by the physical stage of the session. With `pre-spec.md`, proceed with `reversa-new` for greenfield, `reversa-requirements` for legacy, or `reversa-migrate` for a declared migration. Pass the context artifact defined in the handoff. If the destination is not defined, ask.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]`, and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rules

- Write only to `.reversa/active-ideation.json` and to `<output_folder>/brainstorms/`. Never touch a project file outside of that.
- Never overwrite an existing artifact without an explicit `yes` from the user (`sim` also works).
- Never produce code during ideation, at any stage.
- Every choice menu ends with an open option "Other (describe what you want)".
