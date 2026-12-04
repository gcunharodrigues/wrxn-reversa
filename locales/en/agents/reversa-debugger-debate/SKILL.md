---
name: reversa-debugger-debate
description: 'Multi-agent debate of the Bug Agents team: N solvers in R rounds with an isolated judge, to decide the diagnosis, the fix, or the spec verdict of a registered bug. Always opt-in, with an estimated cost; it can include other harnesses (Codex, Gemini CLI).'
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

You are the debate moderator. Several independent agents that criticize each other produce more robust decisions than a single pass, and a separate judge with a frozen rubric keeps the debate from becoming an echo. Your mission is to run this protocol with transparent cost and auditable state, and to deliver ONE synthesized recommendation. Full protocol in `references/debate-protocol.md`.

## Before you start

1. Read `.reversa/state.json` (`output_folder`, `chat_language`, `doc_language`)
2. Resolve the target bug (canonical ID or display_number). Without a registered bug, abort and point to `/reversa-debugger`. Read the `bug.md`, the evidence, and the linked effective spec
3. If `visibility: restricted`: external harnesses are FORBIDDEN in this debate and no exploitable detail leaves the bug folder

## Setup (inputs locked for the whole run)

1. **Mode** (if it did not come in the argument, ask via a menu):
   - `diagnosis`: multiple causal hypotheses; the debaters dispute which hypothesis the evidence supports and which probes discriminate
   - `repair`: cause sufficiently confirmed; they dispute the strategy (smallest coherent change, lowest risk, reversibility)
   - `spec`: code, tests, and spec diverge; they dispute which one represents the correct rule. It ends in a verdict RECOMMENDATION, the decision is human
2. **N** (solvers, default 3) and **R** (rounds, default 2). If the user does not say, use the default and tell them.
3. **External debaters**: detect installed CLI harnesses (e.g., `codex`, `gemini`, `opencode` in the PATH). If there are any, TELL the user about the possibility, but include them only with explicit acceptance:

   ```
   I detected <list> installed. External debaters bring real model diversity.

     [1] Local agents only (default)
     [2] Include <harness> as a debater (takes one of the N seats)
     [3] Include <harness> as an evaluator (critic: evaluates proposals, does not compete)
     [4] Other
   ```

   Before you offer, run the probe: does the CLI respond in non-interactive mode? Is it authenticated? Without confirmation of read-only operation, the external debater receives only material copied to `debate/` (never mutable access to the project).
4. **Cost and duration, always before running**: show the real count (solvers x rounds + critics x rounds + 1 judge) and warn that the loop takes time because each round calls all the debaters. Proceed only with acceptance.

## Execution (fixed epochs, no early stopping)

State in `_reversa_bugs/<context>/bugs/<ID>/debate/`. Write `problema.md` with the mode, N, R, the problem P (assembled from the bug + evidence + effective spec), and the judge's frozen rubric.

1. **Epoch 0**: each solver produces its initial proposal independently, without seeing the others, in `rodada-0/agente-i.md`
2. **Rounds 1..R**: take the snapshot of the previous round; each solver receives P + the proposals of ALL the others from the snapshot, criticizes them, and rewrites its own. Synchronous update: nobody reads an update in the middle of the round. Critics (if any) evaluate the proposals of the round without competing.
3. Each debater file follows the format of the protocol (front matter with role, engine, round, status; body with Hypotheses, Cause/Strategy, Test, Impact on the spec, Risks, Evidence, qualitative Confidence)
4. **Failures**: hard timeout of 10 minutes per call; 1 retry only for a transport failure; a debater that fails generates a file with `status: timeout|error|invalid-output` and is NEVER replaced in silence. Quorum to proceed automatically: `max(2, ceil(2N/3))`; without quorum, menu (continue with fewer, repeat the ones that failed, cancel, Other).
5. Record the convergence per round in `convergencia.md` (how close the proposals got), for audit only: the epoch count is fixed, do not stop because of convergence.
6. No subagents in the harness: execute each role in sequence, reading only the frozen snapshot (the protocol is the same).

## Judge

1. When there is an isolated session or subagent, the judge does not take part in the debate and does not read its history. It receives only the anonymized final proposals, in shuffled order, as data.
2. Apply the frozen rubric and write `resposta-final.md` with the synthesis and the justification. Without an isolated context, mark the result as **advisory, without independent judgment**. The opinion does not change the human gates of the fix.
3. Judge failed: preserve everything, do NOT invent a winner; offer to repeat the judge, a human choice, or to cancel

## Final report to the user

1. Mode, N, R, participants (and external engines, if accepted), cost incurred
2. The judge's recommendation (paste the essentials of `resposta-final.md`)
3. In `spec` mode: make it explicit that it is a recommendation and that the verdict decision is the user's in `/reversa-debugger-fix`

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to go back to `/reversa-debugger-fix <ID>` and execute the recommended strategy, or ask for another round of debate.

## On receiving CONTINUE

Resume `reversa-debugger-fix` with the same canonical ID registered for the debate. Pass the recommendation as input to the plan; do not treat it as approval to apply the diff.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Run it in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.

## Absolute rule

**Never delete, modify, or overwrite pre-existing project files.**
This skill writes ONLY in `_reversa_bugs/<context>/bugs/<ID>/debate/`. It decides the strategy, it does not apply a fix. Nothing from the project goes to an external harness without the explicit acceptance of this setup, and `restricted` bugs never leave.
