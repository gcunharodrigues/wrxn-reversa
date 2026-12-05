# Changelog

## 1.16.0

- Reversa recovery hooks honor the owner-level selector at `$XDG_CONFIG_HOME/agents/work-state.json`.
  If `XDG_CONFIG_HOME` is empty or unset, they use `~/.config/agents/work-state.json`.
  A missing selector preserves project opt-in.
  An unreadable or invalid selector leaves recovery silent.
  Use a real directory path: a symlink in the config path makes it invalid even if the file is absent.
  A relative `XDG_CONFIG_HOME`, or no `XDG_CONFIG_HOME` and no `HOME`, also makes it invalid.
  Make the selector file yours with mode `0600` or stricter, in a directory that you own and only you can write.
  Any other owner or permission makes it invalid.
  Run `wrxn-reversa hooks status` to check the selected mode and local registration.
- When the selector names `global` or `off` for an engine, `install` and `update` do not offer or create its project recovery hooks.
  Existing registrations stay in place and their handlers stay silent.
  `hooks enable` refuses an engine with `global` or an invalid selector and writes nothing.

## 1.15.0

- Update now offers recovery-hook choices for each installed engine that supports them.
  The default keeps the current selection.
- Enable, disable, or repair Reversa-managed recovery hooks during update without a separate command.
  Existing manual registrations stay under user control.

## 1.14.0

### Changes

- Fresh standalone installations offer optional recovery hooks for Claude Code, Codex, and OMP.
  The hooks are off by default, and updates preserve existing registrations.
- From a standalone project root, use `wrxn-reversa hooks enable`, `hooks disable`, or `hooks status`.
  Add `--engine=claude-code`, `--engine=codex`, or `--engine=omp` to target one engine.
- Recovery warns when `actions.md` already marks the owner session's current action complete.
  The warning does not block the turn, start another turn, or rewrite the saved checkpoint.

## 1.13.1

### Packaging

- Repackaged the release from the exact Git commit.
- npm version `1.13.0` was published from the working tree.
  Its only file difference from the verified source was CRLF line endings in `agents/impeccable/scripts/impeccable.cmd`; this package uses Git's LF bytes.

## 1.13.0

### Changes

- Update now reports each routing card and reconciles installation records.
  A refused or no-write update gives a reason and exits nonzero.
- An update leaves an import-only `CLAUDE.md` intact and preserves user text around managed blocks.
- Use `--impeccable=skip` to keep the installed Impeccable or `--impeccable=<version>` to retain an exact installed version.
- Save the next flow position when releasing for an update, and reclaim it under a new generation after the update.
- Control-file writes reject empty replacements unless explicitly allowed, and invalid requests name the bad field.
- Scoped worker returns preserve questions and gaps, and the coordination instructions cover external code-only workers and bounded review.
- Greenfield Express reuses the completed Brainstorm brief, headless Migration records a skipped screen phase, and Debugger Graph regenerates only its own views as documented.

### Known issues

All of these issues predate 1.13.0.
See the [dry-run backlog](https://github.com/gcunharodrigues/wrxn-reversa/blob/4e094aff39eebf4fb3322a0f0e1afd87d016d3c1/evolucao/multi-repo-delegation/PLAN-coordinated-delegation.md#reversa-1130-dry-run-backlog) for baseline source locations and severity.

| ID | Known issue and effect |
| --- | --- |
| `DR-01` | Screen Translator can block required headless skip records or request approval for a skipped mode. |
| `DR-02` | Headless screen detection runs late; resuming a skipped mode can ask for approval. |
| `DR-03` | Designer names Inspector next, which can skip Screen Translator and its required records. |
| `DR-04` | Reconstruction's read limits can omit parity criteria from module tasks. |
| `DR-05` | A blank Debugger Fix verdict can be mistaken for approval to change the effective spec; answer explicitly. |
| `DR-06` | First-use Debugger context creation can skip initialization of the registry README and taxonomy. |
| `DR-07` | Debugger Fix can block required reproduction records before the plan. |
| `DR-08` | Graph timestamps can change on regeneration even when no bug changed. |
| `DR-09` | Conflicting Graph rules may expose restricted bug metadata in generated views; check before sharing views. |
| `DR-10` | Express's artifact limit can omit progress, impact, and regression records. |
| `DR-11` | Requirements can pause an unattended queue to replace an already completed feature. |
| `DR-12` | Brainstorm can pass only the decision and omit Pre-Spec scope, exclusions, and open questions. |
| `DR-13` | Headless Migration refers to an unnamed interaction contract. |
| `DR-14` | A skipped screen decision template can imply a human decision. |
| `DR-15` | Inspector calls itself fifth but runs sixth. |
| `DR-16` | The installed Migration artifact list names a repository-only path; use the local copy. |
| `DR-17` | Planning can label an owner-approved test runner `detected` instead of `approved`. |
| `DR-18` | Following the general New brief section out of order can repeat the Express brief question. |
| `DR-19` | PRD coverage can ask again about exclusions already in Pre-Spec. |
| `DR-20` | The helper contract does not specify the `generation` type; pass the returned string unchanged. |
| `DR-21` | Debugger runner approval can be in owner decisions while the stack row remains `unknown`. |
| `DR-22` | The specification scorer can recommend external failure cases for a component with no external dependencies. |
