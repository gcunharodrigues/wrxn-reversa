# Installation

## Requirements

- **Node.js 18+** installed on your machine

If you don't have Node.js, install it at [nodejs.org](https://nodejs.org) and come back here.

---

## One command, that's all

In the root of the legacy project you want to analyze:

```bash
npx wrxn-reversa install
```

The installer does all of this for you:

1. Detects the AI engines present in the environment (Claude Code, Codex, Cursor, Gemini CLI, Windsurf)
2. Confirms which engines to configure; installs the full bundle without team selection
3. Collects project name, language, and preferences
4. Installs the skills in `.agents/skills/` and creates per-skill links or copies for selected Claude Code and Kiro installations
5. Writes the routing card in a marked block in `AGENTS.md`, in `CLAUDE.md` for Claude Code, and in the engine rule files.
6. Creates the `.reversa/` structure with state, configuration, and plan
7. Generates the SHA-256 manifest for safe future updates

It's like `npm install`, but for your reverse engineering agent team.

---

## What gets created in the project

```
legacy-project/
├── .reversa/               ← analysis state, config, and context
├── .agents/skills/         ← universal agents (all engines)
├── .claude/skills/         ← mirror for Claude Code
├── .claude/rules/reversa.md ← routing card for Claude Code (if selected)
├── .agents/rules/reversa.md ← routing card for OMP and other harnesses
├── AGENTS.md               ← marked Reversa routing block
├── CLAUDE.md               ← marked Reversa routing block (if Claude Code is selected)
└── _reversa_sdd/           ← where specs will be generated (empty initially)
```

!!! success "Your files stay intact"
    The installer creates new files. In an existing instruction file it only adds a marked Reversa block, and only if you choose "Merge". It never deletes your files.

---

## Backup before starting

!!! warning "Strong recommendation: make a backup"
    Although Reversa never modifies your files, AI agents can make mistakes. Before starting the analysis:

    1. Make sure all files are committed in Git
    2. Have the repository on GitHub, GitLab, or Bitbucket
    3. Make a local copy of the folder as extra safety: `cp -r my-project my-project-backup`

    If something unexpected happens, `git restore .` fixes it.

---

## Adding another engine later

If you want to add support for another engine later (for example, you installed only for Claude Code and now want Codex too):

```bash
npx wrxn-reversa add-engine
```

The installer detects what already exists and adds only what's missing.

---

## Code repositories coordinated from a hub

A team can keep the specs, plans, and Reversa flow state in one repository, the hub, and the code in other repositories.
Each code repository gets a satellite installation: the skills and agent rules, but no specs and no flow state.

```bash
# In the code repository
npx wrxn-reversa install --role=satellite

# In the hub
npx wrxn-reversa repo add web ../shop-web
npx wrxn-reversa repo list
```

The installer asks for the role of the repository; `standalone` is the default and the recommended answer.
A satellite gets the skills, the worker card in the instruction files, `.reversa/state.json` with `role: "satellite"`, the legacy edit policy, and `.reversa/hooks/`.
It gets no `plan.md`, `hooks.yml`, `setup.json`, `config.toml`, `config.user.toml`, forward templates, or specs folder.
The worker card replaces the routing card: no Reversa flow starts in a satellite.
In a satellite, `.reversa/` is the only folder that Reversa owns.

`repo add <id> <path>` checks that the path is a Git repository with a satellite installation of the same package version as the hub.
It writes the hub's `.reversa/repositories.json` and the `coordinator` block of the satellite's `.reversa/state.json`.
The ID uses 2 to 32 lowercase letters, digits, or hyphens, and starts with a letter; `hub` is reserved.
A different skills language is allowed and reported.
`repo list` reports a satellite with a different version, a satellite that was moved, and a satellite whose skill files differ from its bundle.
`repo remove <id>` removes the registration and the satellite's `coordinator` block.
Only the owner changes `.reversa/repositories.json`; agents give the owner the command to run.

`role set satellite` turns an existing standalone installation into a satellite.
It is refused while the repository has flow state: an active flow, completed phases, or a Reversa output folder.
`role set standalone` asks for confirmation and recommends keeping the satellite.
The hub keeps the dispatch records of coordinated delegations in `.reversa/context/delegations/`, which the installer keeps out of Git.
