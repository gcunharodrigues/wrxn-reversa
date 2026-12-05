# Reversa hooks

## check-legacy-policy.mjs (Claude Code, optional)

Hard enforcement of the legacy edit policy (`.reversa/reversa-config.json`). Without it, the policy works as an instruction-level guardrail, which is the common denominator across the engines (Cursor, Codex, Gemini CLI, etc.). With it, Claude Code blocks `Write`/`Edit` outside the allowed paths BEFORE the tool runs, including in permissive execution modes.

What the hook blocks:

- Any change to a file that already exists outside the folders Reversa owns when `allowLegacyEdits` is `false`, or when the config is missing or invalid (fail safe). Creating a new file is always allowed; editing a newly created file again needs its path in `allowedPaths`, because the hook does not know who created it.
- A write to a path that matches no glob in `allowedPaths` when `allowLegacyEdits` is `true`.
- Any write by the agent to `.reversa/reversa-config.json`: only the user changes the config, by hand.
- Any write by the agent to `.reversa/repositories.json`: only the `repo` command, run by the user, changes the repository registry of a hub.

Reversa's own folders always stay writable, regardless of the policy.
In a satellite repository, `.reversa/` is the only folder Reversa owns.
The policy of the repository where the file lives applies: the hook uses the nearest installation above the file, also when the session runs in another folder, for example in a hub that writes to a satellite.

### Installation (manual step)

Add this to the project's `.claude/settings.json` (create the file if it does not exist, or merge it with the current content):

```json
{
  "hooks": {
    "PreToolUse": [
      {
        "matcher": "Write|Edit|MultiEdit|NotebookEdit",
        "hooks": [
          {
            "type": "command",
            "command": "node .reversa/hooks/check-legacy-policy.mjs"
          }
        ]
      }
    ]
  }
}
```

Requirement: Node.js 18+ available on the PATH (the same one the Reversa installer requires).

### Removal

Remove the block above from `.claude/settings.json`. The file `.reversa/hooks/check-legacy-policy.mjs` can stay; it only acts when the settings file references it.

## Recovery and verification (optional)

Installation offers recovery hooks by engine and leaves them off by default.
Update offers the same choice and keeps the current selection by default.
Clear an engine to remove only the recovery registrations that Reversa created.
If the menu shows an incomplete registration, keep the engine selected and also select its repair option.
To enable hooks later, run `npx wrxn-reversa hooks enable --engine=claude-code` from the project root.
Use `codex` or `omp` for the other supported engines.
Use `hooks status` to see the configuration and `hooks disable --engine=<id>` to remove only the entries that Reversa created.
Restart the engine after enabling or disabling hooks.

Generated registrations are local; do not add them to Git.
The installer uses `.claude/settings.local.json`, `.codex/hooks.json`, or `.omp/extensions/reversa-recovery.js`.
In Codex, review and trust the exact hooks in `/hooks` before use.
In OMP, open the project from its root to discover the local extension.
Do not use both the local extension and the manual `--extension` option for the same hook.
If a global runner already manages Reversa recovery, leave the project hooks off.

Recovery shows the owner session's position and warns if `actions.md` already marks its current action complete.
At the end of the turn, the hook warns without blocking or starting a new turn.
Hooks do not repair state, grant ownership, or replace human approval.
When hooks are off, follow manual recovery in `reversa/references/modo-de-execucao.md`.
