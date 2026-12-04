# Schema — .reversa/state.json

This file persists the complete state of the analysis between sessions. Reversa reads and writes this file.

## Full structure

```json
{
  "version": "1.0.0",
  "package_name": "wrxn-reversa",
  "project": "project-name",
  "user_name": "User Name",
  "chat_language": "pt-br",
  "doc_language": "Português",
  "answer_mode": "chat",
  "doc_level": "essencial",
  "doc_level_confirmed": false,
  "active": null,
  "output_folder": "_reversa_sdd",
  "phase": "reconhecimento",
  "completed": ["reconhecimento"],
  "pending": ["escavacao", "interpretacao", "geracao", "revisao"],
  "engines": ["claude-code"],
  "agents": ["reversa", "reversa-scout", "reversa-archaeologist"],
  "checkpoints": {
    "scout": {
      "completed_at": "2026-04-26T10:00:00Z",
      "files": [
        "_reversa_sdd/inventory.md",
        "_reversa_sdd/dependencies.md",
        ".reversa/context/surface.json"
      ]
    },
    "archaeologist": {
      "completed_at": "2026-04-26T11:00:00Z",
      "modules_analyzed": ["auth", "orders", "payments"],
      "files": [
        "_reversa_sdd/code-analysis.md",
        "_reversa_sdd/data-dictionary.md",
        ".reversa/context/modules.json"
      ]
    }
  },
  "created_files": [
    "CLAUDE.md",
    ".agents/skills/reversa/SKILL.md",
    ".reversa/state.json",
    ".reversa/plan.md"
  ]
}
```

## Fields

| Field | Type | Description |
|-------|------|-----------|
| `version` | string | Installed Reversa version |
| `package_name` | string | Distribution on npm; absent in old installations of the `reversa` package |
| `project` | string | Name of the legacy project |
| `user_name` | string | User's name (for interactions) |
| `chat_language` | string | Language of the interactions (e.g., pt-br, en-us) |
| `doc_language` | string | Language of the generated specs (e.g., Português, English) |
| `answer_mode` | string | How the user answers the gaps: `chat` or `file` |
| `doc_level` | string \| null | Volume of generated documentation: `essencial`, `completo`, or `detalhado`. Initial value: `essencial`. The initial value does not confirm the choice. |
| `output_folder` | string | Output folder of the specs (default: `_reversa_sdd`) |
| `doc_level_confirmed` | boolean | `false` in a new installation. Set `true` only after the answer to the menu. Old states with a valid level without this field preserve the level. |
| `active` | object \| null | Position and ownership of the session. Absent in old installations. See the contract in `modo-de-execucao.md`. |
| `redator_progress` | optional object | File plan and last verified progress of the Writer, kept by the orchestrator. |
| `phase` | string \| null | Current phase. `null` = not started |
| `completed` | string[] | Completed phases |
| `pending` | string[] | Pending phases |
| `checkpoints` | object | Completion record of each agent |
| `engines` | string[] | Configured engines (e.g., `["claude-code", "codex"]`) |
| `agents` | string[] | Installed agents |
| `created_files` | string[] | All files created by Reversa (for safe uninstall) |
| `entry_blocks` | object | File → `{ mode: created \| merged \| skipped, sha256 }`: Reversa blocks in shared files (`AGENTS.md`, `GEMINI.md`…) |

## Delegations in `active.delegations`

The session helper writes this list; agents never edit it.
A file-list delegation keeps the 1.11 shape: `target`, `step`, `inputs`, and `outputs`.
A scoped delegation has `form: "scope"` and these fields:

| Field | Type | Description |
|-------|------|-----------|
| `id` | string | `D-<uuid>`; also the name of the dispatch record |
| `form` | string | `scope` |
| `generation` | string | Owner generation; a confirmed `transfer` moves it to the new owner |
| `agent` | string | Phase agent that started it; a `checkpoint` to another agent is refused while it is in flight |
| `repository` | string | Registered repository ID, or `hub` for a parallel checkout of the hub |
| `checkout` | string | Physical absolute root of the checkout |
| `scope` | string[] | One to twenty globs relative to the checkout root |
| `actions` | string[] | Action IDs that the delegation covers |
| `deletions` | string[] | Pre-existing files that the owner approved for deletion |
| `base` | string | Commit of the checkout at dispatch |
| `started_at`, `returned_at` | string, string \| null | Dispatch and finish times |
| `status` | string | `dispatched`, `completed`, `partial`, `blocked`, `violation`, or `cancelled` |

At most one file-list delegation is in flight.
Up to eight scoped delegations can be in flight at once, one per checkout.
A file-list delegation and a scoped delegation are never in flight together.
While a scoped delegation is in flight, the state has `"delegation-format": 2` at the top level.
The helper removes that key when none is in flight, and refuses it in a `write` of `state.json`.
The 1.11 helper refuses a state that lists a scoped delegation, so use an older package only after `release`.
The stored position status never becomes `waiting_delegate` for a scoped delegation.
`inspect` shows `waiting_delegate` when the stored status is `ready` and a scoped delegation is in flight.

Each scoped delegation has a dispatch record in `.reversa/context/delegations/<id>.json`.
The helper writes it before `state.json` changes.
It holds the base commit, the scope files and the inputs with their SHA-256, and the paths outside the scope that already differed from the base at dispatch.
`delegate-finish` adds the verified `result` to the same record.

## Valid phases

`reconhecimento` → `escavacao` → `interpretacao` → `geracao` → `revisao`

## Rule when writing

Never remove existing fields. Only add or update.

## Where NOT to write

The specs organization decision (granularity, custom folders, original Scout suggestion, timestamp of the choice) does **not** go in `state.json`. It is persisted in `.reversa/config.toml`, section `[specs]`, according to `references/step-03-specs-organization.md`. `state.json` is runtime state; `config.toml` is a long-term decision.
