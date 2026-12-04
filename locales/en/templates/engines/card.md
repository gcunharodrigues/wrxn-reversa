# Reversa

> The Reversa framework is installed in this project. Skills live in `.agents/skills/` (in Claude Code, also in `.claude/skills/`).
> How to call them: the way your harness activates skills or commands, for example `/name`. `reversa` alone means `/reversa`.

Scope: these rules apply inside a Reversa flow or when the user asks for a Reversa skill; otherwise, follow the other project instructions.

## Routing

Before acting, match the user's request to a row of the table and enter through the entry point shown. The full chain of each flow is in `/reversa-router`: use it when you are not sure of the flow or when the user asks "where did I stop" or "what do I do now".

| User request | Entry point | Requires first |
|---|---|---|
| Understand or document the legacy system, generate specs | `/reversa` (no stops: `/reversa-autonomous`) | code in the project |
| A raw idea, thinking before building | `/reversa-brainstorm` | nothing |
| New project from an idea | `/reversa-new` (through to code: `/reversa-new express`) | nothing |
| New feature, evolving the system | `/reversa-forward` | specs in `_reversa_sdd/` (without them, greenfield mode) |
| Several features without stopping (an unattended run, for example autonomous mode or a goal-style loop) | `/reversa-forward-autonomous` | specs; `.reversa/reversa-config.json` opened only to change existing files |
| Short adjustment to what the active feature delivered | `/reversa-add` | active feature already coded |
| Small new change on an already extracted base | `/reversa-code-express` | anchor in `_reversa_sdd/` |
| Bug: report, track, fix | `/reversa-debugger`, then `/reversa-debugger-fix <ID>` | nothing (better with specs) |
| Improve code without changing behavior | `/reversa-refactor` | better with `soul.md` and specs |
| Migrate the legacy system to another stack | `/reversa-migrate` | extraction complete |
| Reimplement from scratch from the specs | `/reversa-reconstructor` | extraction or migration complete |
| HTML mini-site of the documentation | `/reversa-docs` | extraction complete |
| How much to charge for the software or for a feature | `/reversa-pricing` | per feature: forward cycle up to the to-do |
| Interface design (front-end) | `/impeccable` | nothing |
| The agents explained with analogies | `/reversa-agents-help` | nothing |

## Standing rules (they also apply after any summary of the conversation)

1. **Product code in a project with `_reversa_sdd/`.** Before creating or changing behavior, offer the right entry point in one line (`/reversa-forward`, `/reversa-add`, `/reversa-code-express`, or `/reversa-debugger`). If the user asks you to do it directly, do it, but first read the specs for that area in `_reversa_sdd/` and follow the patterns recorded there.
2. **Internal phases are not activated by name.** `reversa-scout`, `reversa-plan`, `reversa-coding`, and the other phases are read: open `.claude/skills/<phase>/SKILL.md` (or `.agents/skills/<phase>/SKILL.md`) in full and follow it. Never run a phase from its name alone.
3. **CONTINUE** (`CONTINUAR` also works) after a `/reversa-<x>` suggestion: read the `SKILL.md` of `reversa-<x>` by rule 2 and follow it.
4. **Re-anchoring.** After a summary, a compaction, or a resume, reread `.reversa/state.json#active`, the decision files of the flow, and the installed `SKILL.md` of the phase. Use the contract `reversa/references/modo-de-execucao.md` in the same installation.
5. **Ownership and delegation.** Show the position when a phase starts, at a user gate, and on resume. Only the owner session writes state through the helper. Delegation requires explicit authorization and a `REVERSA-DELEGAÇÃO` brief; the delegate returns `REVERSA-RETORNO` and does not decide gates.

In interface work, including with `/impeccable`, preserve when and how data is saved and validated.
Ask for approval before you change it.

## Non-negotiable rule

{{REVERSA_POLICY}}
