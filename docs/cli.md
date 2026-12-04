# CLI

Reversa has a simple CLI to manage the installation and lifecycle of agents in your project. All commands run with `npx wrxn-reversa` in the project root.

---

## Initial behavior

When the CLI starts and before it shows the Reversa ASCII logo, it must clear the terminal screen. The logo should appear at the top of the terminal, with no previous content above it.

The `by sandeco` signature must appear in white on the last line of the artwork, after a right-side margin from the end of the large `Reversa` word. It must not float in the middle of the logo height.

Expected format:

```text
  ______
  | ___ \
  | |_/ /_____   _____ _ __ ___  __ _
  |    // _ \ \ / / _ \ '__/ __|/ _` |
  | |\ \  __/\ V /  __/ |  \__ \ (_| |
  \_| \_\___| \_/ \___|_|  |___/\__,_|  by sandeco

  AI-Powered Reverse Engineering Framework
```

---

## Available commands

### `install`

```bash
npx wrxn-reversa install
```

Installs Reversa in the current legacy project. Detects present engines, asks for your preferences, and creates the entire required structure.

Use once, in the root of the project you want to analyze.

#### Installation Menu Layout

The installer must treat the menu as the main interface, not as a text dump. Questions must be numbered, have a blank line before the question, and, when options are shown, a blank line between the question and the list.

After the user confirms a multi-select question, the CLI must not print every selected item in one continuous line. This is forbidden because it creates a long, unreadable paragraph. Use one of these alternatives:

- Do not render the full selection and continue to the next question.
- Render a short summary, one line per team.

The installer includes all 79 skills and reports counts across 11 teams. Select engines, not teams or individual skills.

The complete skill bundle lives in `.agents/skills/`.
Claude Code discovers it through `.claude/skills/`; Kiro discovers it through `.kiro/skills/`.
On macOS and Linux the installer creates one relative directory link per skill in each selected compatibility directory.
Windows defaults to independent compatibility copies, and the installer uses a copy if a filesystem refuses a requested link.
Use `install --copy` or `install --symlink` to select the requested mode.
Do not pass both flags.

The installer asks for the language of the installed skills and agent rules: Português (default) or English.
The choice covers the skills, the Reversa block in `AGENTS.md` and `CLAUDE.md`, and the templates in `.reversa/`.
It is independent of the chat language and of the language of generated documents.
Use `install --lang=en` or `install --lang=pt` to answer that question on the command line.
English skills ask for `CONTINUE` and `START` and also accept `CONTINUAR` and `INICIAR`.
State values, file names, and identifiers are the same in both languages.

---

### `status`

```bash
npx wrxn-reversa status
```

Shows the current analysis state: which phase is in progress, which agents have already run, what's left to complete.

Useful for a quick overview before resuming a session.

---

### `update`

```bash
npx wrxn-reversa@latest update
```

Applies the skills and assets from the running package.
Use `npx wrxn-reversa@latest update` to request the latest published bundle.
The command restores missing bundled files and replaces skill files that differ from the bundle, tracked or not.
It saves the previous content of each replaced file under `.reversa/_backup/<timestamp>/`.
Use `update --keep-edits` to keep local versions of skill files instead.
Files the bundle does not ship, edited instruction blocks, and edited templates stay in place.
It also leaves instruction files untouched if the installer skipped or merged them.
The command previews which compatibility copies it can replace with links.
Retargeted links stay in place and are reported; an unowned compatibility copy is refreshed file by file.
Use `update --copy` to turn managed links into physical copies before downgrading or sharing a checkout that cannot use links.
This is useful for Git checkouts on Windows that materialize links as text files.
Verify engine discovery in a fresh session after switching modes.
Use `update --symlink` to switch back when the copies have no local changes.
The update keeps the skills language recorded at install time.
Use `update --lang=en` or `update --lang=pt` to convert an installation to the other language.
The conversion rewrites only files that match the installed bundle; edited files stay in place and appear as `Keep` in the preview.

---

### `add-engine`

```bash
npx wrxn-reversa add-engine
```

Adds support for an AI engine that wasn't present when you installed. For example: you installed only for Claude Code and now want to add Codex.
The command reuses the canonical bundle and the installed layout mode.

---

### `uninstall`

```bash
npx wrxn-reversa uninstall
```

Removes unchanged files from the installation and removes its metadata.
The command preserves local edits, untracked files, and project configuration.
It unlinks managed mirrors even when their canonical target is missing.
It never removes an unrelated or retargeted link or follows it into another checkout.
It asks separately whether to remove the specifications folder.
