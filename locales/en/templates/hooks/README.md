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

## Session recovery (optional)

The installer ships these handlers without enabling them.
They read the checkout's active Reversa position for the matching native session.
They do not acquire ownership, write project files, or start a model turn.
Use manual recovery from the installed `reversa/references/modo-de-execucao.md` when the handler is disabled, or when no native identity is available.
If you supply `REVERSA_SESSION_ID` at launch, set it to the verified native ID of that session, not to another session's owner in `state.json`.

### Claude Code

Append these handlers to the project's `.claude/settings.json` or `.claude/settings.local.json`.
Replace the example absolute path with the installed path.
Keep any existing handler entries.

```json
{
  "hooks": {
    "SessionStart": [{
      "matcher": "compact|resume",
      "hooks": [{"type": "command", "command": "node \"/absolute/project/.reversa/hooks/reanchor.mjs\" claude-code", "timeout": 1}]
    }],
    "UserPromptSubmit": [{
      "hooks": [{"type": "command", "command": "node \"/absolute/project/.reversa/hooks/reanchor.mjs\" claude-code", "timeout": 1}]
    }]
  }
}
```

### Codex

Add the same `hooks` entries to the trusted project's `.codex/hooks.json`.
Replace `claude-code` at the end of each command with `codex`.
Review the exact entries in Codex `/hooks` before granting trust.
Do not bypass the trust check.

### OMP

Opt in at launch:

```sh
omp --extension "/absolute/project/.reversa/hooks/reanchor-omp.mjs"
```

The extension supplies the native main-session identity and adds a position hint on the next applicable model request.
After compaction it queues context without requesting another turn.

### Disable recovery hooks

Remove only the added Claude Code or Codex hook entries and restart the session.
In OMP, omit the extension flag on the next launch.
Leave the saved checkpoints and installed handler files intact.
