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
The command shows the installed version and the version it applies.
Run it in an interactive terminal and confirm the preview.
An upgrade ends with `Updated Reversa from <old> to <new>.`
A same-version update reports a refresh or names the changed Impeccable policy.
A no-op or refusal ends with `Update wrote nothing: <reason>` and exits nonzero.
If a flow owns the checkout, ask its session to save progress and release it, then run the command again.
It restores missing bundled files and replaces every Reversa file that differs from the bundle, tracked or not: skills, templates, hook scripts, native agent files, and an edited Reversa block in an instruction file.
After the confirmation it asks whether to save a backup first; the copies go into one compressed archive, `.reversa/_backup/<timestamp>.tar.gz`.
If the update fails after writing changes, the final message names the backup location or says no backup was saved.
Use `update --keep-edits` to keep local versions instead.
Project configuration in `.reversa/`, files the bundle does not ship, and your text outside the Reversa block stay in place.
Running `install` in a project that already has Reversa does the same as `update`.
An edited `.reversa/hooks.yml` is project configuration and stays.
An instruction file that you chose to skip, and that has no Reversa block, stays untouched.
A `CLAUDE.md` that imports `AGENTS.md` and has no Reversa markers stays untouched, including its other instructions.
If both files contain a marked Reversa block, update refreshes both and explains how to keep just one copy.
The command reports each instruction target as updated, unchanged, or skipped.
`AGENTS.md` is the shared marked block; `.agents/rules/reversa.md` is a separate shared card.
Claude Code also gets `.claude/rules/reversa.md` and a compact block in `CLAUDE.md` unless that file imports `AGENTS.md`.
Other engines use their own instruction targets if configured or if an existing marked block identifies the file.
To add an engine to an existing installation, use `add-engine`.
The command previews which compatibility copies it can replace with links.
Retargeted links stay in place and are reported; an unowned compatibility copy is refreshed file by file.
Use `update --copy` to turn managed links into physical copies before downgrading or sharing a checkout that cannot use links.
This is useful for Git checkouts on Windows that materialize links as text files.
Verify engine discovery in a fresh session after switching modes.
Use `update --symlink` to switch back when the copies have no local changes.
By default, update uses the Impeccable version in the running package and reports the installed version.
Use `--impeccable=skip` to leave the skill, engine copies, and native agents alone.
Use `--impeccable=4.7.0` to retain exactly an already installed 4.7.0; the command never downloads an older bundle.
Both choices persist for later updates and `add-engine`.
Use `--impeccable=bundled` to resume following the packaged version.
The update keeps the skills language recorded at install time.
Use `update --lang=en` or `update --lang=pt` to convert an installation to the other language.
Use `--keep-edits` with a language conversion to leave local changes in place.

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

Removes every file that Reversa installed, from the current bundle or an earlier one, and removes its metadata.
This includes edited files and everything inside a Reversa skill folder.
After the typed confirmation, the command asks whether to save a backup first; the copies go into one compressed archive, `_reversa_backup/<timestamp>.tar.gz`.
A later `install` in the same project finds that archive and offers to restore from it: only the files the new installation does not have, or everything.
The command preserves project configuration in `.reversa/`, your own files outside the skill folders, and the text around the Reversa block in instruction files.
It unlinks managed mirrors even when their canonical target is missing.
It never removes an unrelated or retargeted link or follows it into another checkout.
It asks separately whether to remove the specifications folder.

---

### `role set`

```bash
npx wrxn-reversa role set satellite
npx wrxn-reversa role set standalone
```

Changes the role of an existing installation and rewrites the Reversa card to match it.
`install --role=satellite` sets the role of a new installation; `install` over an existing one keeps its role.
`role set satellite` is refused while the repository has flow state.
See [Installation](instalacao.md) for hubs and satellites.

---

### `repo`

```bash
npx wrxn-reversa repo add <id> <path>
npx wrxn-reversa repo remove <id>
npx wrxn-reversa repo list
```

Run these commands in the hub.
They manage `.reversa/repositories.json` and the `coordinator` block of each satellite.
`repo list` reports a satellite with another version, a moved satellite, and edited skill files.
