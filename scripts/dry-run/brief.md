# Dry-run brief: execute a Reversa flow in a sandbox and report where it breaks

You test a framework of AI-agent skills called Reversa by behaving exactly like an agent that has it installed.
Your sandbox is a throwaway project folder (path given in your task). Work ONLY inside that folder. Never read or write the Reversa repository or any other path outside the sandbox. Do not use the network. Do not run git push or anything outside the sandbox.

## How to run

1. Start as a fresh agent would: read the instruction file at the sandbox root (`AGENTS.md` or `CLAUDE.md`), then follow it. Skills are in `.agents/skills/<id>/SKILL.md` (same content in `.claude/skills/`). Read each skill IN FULL before you execute it, and follow every Markdown link and file reference it tells you to read.
2. Execute the flow named in your task for real, step by step, in the sandbox: create the state files and artifacts each step requires, in the smallest valid form. When a flow reaches code, write the small amount of real code and tests it asks for and run them with `node --test` or `node`.
3. You also play the project owner. When a skill asks the owner a question, answer it yourself with the persona in your task, record that you asked, and continue. When a skill says to wait for `CONTINUAR` / `CONTINUE` / `INICIAR` / `START`, note the stop and then continue as if the owner typed it. Never skip a question the skill requires; never invent a question it does not ask.
4. The session-state helper (`.agents/skills/reversa/scripts/session-state.mjs`) is real: use it as `modo-de-execucao.md` describes when a skill requires ownership or checkpoints.
5. Do exactly what the text says, including when it looks wrong. The goal is to find where the instructions fail, not to produce a good project. If two instructions conflict, record the conflict, pick the reading a careful agent would pick, and continue. If you cannot continue, record the dead end and move to the next step of the chain by the most reasonable path.
6. Keep the project tiny. One small feature, one small bug, one small target, as your task says.

## What to look for

- Dead end: a step that cannot be completed as written (missing file, missing permission to write a required record, a question nobody is allowed to ask, a required artifact no step produces).
- Contradiction: two instructions that cannot both be followed (give both file:line).
- Broken reference: a link or path that does not resolve in the installed tree.
- Ambiguity: an instruction a careful agent could read two ways with different results.
- Missing behavior: something the flow promises (in the routing card or in a skill description) that no step performs.
- Language leak: Portuguese prose in an English installation, or the reverse (machine tokens such as `[DÚVIDA]`, state values, file names, and `CONTINUAR` accepted-alias notes are expected and are not leaks).
- Friction: a step that works but costs a careful agent many extra reads or re-reads.
Pay special attention to the newest rules: `reversa/references/engineering-defaults.md` (code structure, twelve-factor, secrets, test-first for new code) and `reversa/references/owner-decisions.md` (the owner interview `OD-1`..`OD-9`, who asks, where answers are recorded, `.reversa/owner-decisions.md`), and to relative Markdown links between skills.

## Final report (max 70 lines, plain text)

1. Flow executed and how far you got (list each skill you ran, in order, with DONE / BLOCKED / SKIPPED and one line why).
2. Questions the skills made you ask the owner, and where each answer was recorded (path).
3. Findings, most severe first. For each: type (dead end / contradiction / broken reference / ambiguity / missing behavior / language leak / friction), installed file and line, what happened, and a concrete wording fix.
4. Evidence: the artifacts you created (paths) and the result of each test run.
Report only what you observed by executing. If you did not reach a step, say so; do not guess what it would have done.
