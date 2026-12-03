# Supported engines

Reversa works with the leading AI engines on the market. The installer automatically detects which ones are present in the environment, but you can add more at any time with `npx wrxn-reversa add-engine`.

---

## Compatibility

| Engine | File created | Skills path | How to activate |
|--------|-------------|-------------|-----------------|
| **Claude Code** ⭐ | `.claude/rules/reversa.md` | `.claude/skills/reversa-*/` and `.agents/skills/reversa-*/` | `/reversa` |
| **Codex** ⭐ | `AGENTS.md` | `.agents/skills/reversa-*/` | `reversa` |
| **Cursor** ⭐ | `.cursor/rules/reversa.mdc` | `.agents/skills/reversa-*/` | `/reversa` |
| **Gemini CLI** | `GEMINI.md` | `.agents/skills/reversa-*/` | `/reversa` |
| **Windsurf** | `.windsurfrules` | `.agents/skills/reversa-*/` | `/reversa` |
| **Antigravity** | `AGENTS.md` | `.agents/skills/reversa-*/` | `/reversa` |
| **Kiro** | `.kiro/steering/reversa.md` | `.kiro/skills/reversa-*/` and `.agents/skills/reversa-*/` | `/reversa` |
| **Opencode** | `AGENTS.md` | `.agents/skills/reversa-*/` | `reversa` |
| **Hermes** | `AGENTS.md` | `.agents/skills/reversa-*/` | `reversa` |
| **Cline** | `.clinerules` | `.agents/skills/reversa-*/` | `/reversa` |
| **Roo Code** | `.roorules` | `.agents/skills/reversa-*/` | `/reversa` |
| **GitHub Copilot** | `.github/copilot-instructions.md` | `.agents/skills/reversa-*/` | `/reversa` |
| **Aider** | `CONVENTIONS.md` | `.agents/skills/reversa-*/` | `reversa` |
| **Amazon Q Developer** | `.amazonq/rules/reversa.md` | `.agents/skills/reversa-*/` | `/reversa` |

---

## Claude Code

The most tested engine with the best support. Uses native slash commands, making activation intuitive. Reversa creates files in both `.claude/skills/` and `.agents/skills/` (for compatibility with other engines that may be added later).
The routing card goes to `.claude/rules/reversa.md`, so Claude Code keeps loading your own `AGENTS.md`.
`update` removes the Reversa text from a `CLAUDE.md` written by older versions and keeps your own text.

---

## Codex

Fully compatible. Since Codex doesn't use slash commands, activation is by the agent name directly: `reversa`, `reversa-scout`, etc. The `AGENTS.md` file at the project root serves as the entry point.

---

## Cursor

Compatible via `.cursor/rules/reversa.mdc` (`alwaysApply: true`). `update` moves the Reversa text out of an older `.cursorrules`.

---

## Gemini CLI and Windsurf

Full support. Agents live in `.agents/skills/` and are accessed via each engine's native mechanisms.

---

## Antigravity

Google's agentic development platform, released in November 2025. Reads `AGENTS.md` natively (same file as Codex). If Codex is already installed in the project, the existing `AGENTS.md` is reused without duplication. CLI command: `agy`.

---

## Kiro

Amazon's agentic IDE. Kiro natively discovers skills in `.kiro/skills/`. The installer places agents in `.kiro/skills/` (and also in `.agents/skills/` for compatibility with other engines) and writes the routing card to `.kiro/steering/reversa.md`. Activation is via `/reversa` or auto-discovery from the skill description.

---

## Opencode

Open source coding agent for the terminal (SST). Reads `AGENTS.md` natively, same convention as Codex. CLI command: `opencode`. Like Codex, activation is by agent name: `reversa`.

---

## Hermes

Personal agent for the terminal (Python). Reads `AGENTS.md` natively, same file as Codex. CLI command: `hermes`. Activation is by agent name: `reversa`.

Hermes only discovers skills in its own home (`~/.hermes/skills/`), never in the project, so it reaches the Reversa agents through the path named in `AGENTS.md` (`.agents/skills/reversa/SKILL.md`), not by auto-discovery. If you want them as native `/reversa` slash commands, add the project's `.agents/skills` as an **absolute** path to `skills.external_dirs` in Hermes' `config.yaml` (relative entries resolve against `HERMES_HOME`, not the project). The installer never touches that file.

---

## Cline and Roo Code

VS Code extensions with custom rules support via `.clinerules` and `.roorules` respectively. The pattern is identical to Cursor and Windsurf: a rules file at the project root that instructs the agent when activating `/reversa`.

---

## GitHub Copilot

Uses `.github/copilot-instructions.md` as a custom instructions file, automatically read by Copilot in every session. The installer creates the file inside `.github/` (which may already exist in the project).

---

## Aider

Coding agent for the terminal. The entry file `CONVENTIONS.md` at the root is passed via `--read CONVENTIONS.md` or configured in `.aider.conf.yml`. Like Codex and Opencode, activation is by name: `reversa`.

---

## Amazon Q Developer

AWS AI CLI. Uses rules in `.amazonq/rules/` to instruct the agent per project. The installer creates `.amazonq/rules/reversa.md` without interfering with other rules you may already have in that folder.

---

## Multiple engines in the same project

You can have all engines installed at the same time. Agents in `.agents/skills/` are shared by all of them.
Every install also writes `.agents/rules/reversa.md` (`alwaysApply: true`), read by OMP and other harnesses that use `.agents/rules/`.
In a shared file (`AGENTS.md`, `GEMINI.md`, `.github/copilot-instructions.md`, `CONVENTIONS.md`, `.windsurfrules`, `.clinerules`, `.roorules`), Reversa writes one block between `<!-- reversa:begin … -->` and `<!-- reversa:end -->`.
`update` replaces only that block, and only if you did not edit it. `uninstall` removes only that block. Your text outside it never changes.
If you answer "Skip" for a file, Reversa records it and does not ask again.

If you work in a team where each person uses a different engine, this works normally: everyone uses their engine's entry file, but all agents are in the same place.
