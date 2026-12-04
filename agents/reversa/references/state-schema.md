# Schema — .reversa/state.json

Este arquivo persiste o estado completo da análise entre sessões. O Reversa lê e escreve neste arquivo.

## Estrutura completa

```json
{
  "version": "1.0.0",
  "package_name": "wrxn-reversa",
  "project": "nome-do-projeto",
  "user_name": "Nome do Usuário",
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

## Campos

| Campo | Tipo | Descrição |
|-------|------|-----------|
| `version` | string | Versão do Reversa instalada |
| `package_name` | string | Distribuição no npm; ausente em instalações antigas do pacote `reversa` |
| `project` | string | Nome do projeto legado |
| `user_name` | string | Nome do usuário (para interações) |
| `chat_language` | string | Idioma das interações (ex: pt-br, en-us) |
| `doc_language` | string | Idioma das specs geradas (ex: Português, English) |
| `answer_mode` | string | Como o usuário responde às lacunas: `chat` ou `file` |
| `doc_level` | string \| null | Volume de documentação gerada: `essencial`, `completo` ou `detalhado`. Valor inicial: `essencial`. O valor inicial não confirma a escolha. |
| `output_folder` | string | Pasta de saída das specs (padrão: `_reversa_sdd`) |
| `doc_level_confirmed` | booleano | `false` na instalação nova. Marque `true` só após a resposta ao menu. Estados antigos com nível válido sem este campo preservam o nível. |
| `active` | objeto \| null | Posição e posse da sessão. Ausente em instalações antigas. Veja o contrato em `modo-de-execucao.md`. |
| `resume_position` | objeto opcional | Posição salva por `release` com `preservePosition: true`, sem dados de posse ou delegações. `inspect` retorna `resumePosition`; um novo `claim` remove o campo. |
| `redator_progress` | objeto opcional | Plano de arquivos e último progresso verificado do Writer, mantidos pelo orquestrador. |
| `phase` | string \| null | Fase atual. `null` = não iniciado |
| `completed` | string[] | Fases concluídas |
| `pending` | string[] | Fases pendentes |
| `checkpoints` | object | Registro de conclusão de cada agente |
| `engines` | string[] | Engines configuradas (ex: `["claude-code", "codex"]`) |
| `agents` | string[] | Agentes instalados |
| `created_files` | string[] | Todos os arquivos criados pelo Reversa (para uninstall seguro) |
| `entry_blocks` | object | Arquivo → `{ mode: created \| merged \| skipped, sha256 }`: blocos do Reversa em arquivos compartilhados (`AGENTS.md`, `GEMINI.md`…) |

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
| `record_sha256` | string | SHA-256 of the dispatch record without its `result`; a finish refuses `missing_record` when the record differs |
| `started_at`, `returned_at` | string, string \| null | Dispatch and finish times |
| `status` | string | `dispatched`, `completed`, `partial`, `blocked`, `violation`, or `cancelled` |

At most one file-list delegation is in flight.
Up to eight scoped delegations can be in flight at once, one per checkout.
A scoped delegation in `violation` still holds its checkout and counts toward that limit until the owner resolves it.
A file-list delegation and a scoped delegation are never in flight together.
While a scoped delegation is in flight or in `violation`, the state has `"delegation-format": 2` at the top level.
The helper removes that key when none is left, and refuses it in a `write` of `state.json`.
`release` is refused while one is left, and a confirmed `transfer` moves each one to the new generation.
The 1.11 helper refuses a state that lists a scoped delegation, so use an older package only after `release`.
The stored position status never becomes `waiting_delegate` for a scoped delegation.
`inspect` shows `waiting_delegate` when the stored status is `ready` and a scoped delegation is in flight.

Each scoped delegation has a dispatch record in `.reversa/context/delegations/<id>.json`.
The helper writes it before `state.json` changes.
It holds the base commit, the scope files and the inputs with their SHA-256, and the paths outside the scope that already differed from the base at dispatch.
It also holds `installer_files`, the keys of the checkout's installer manifest read at dispatch.
`delegate-finish` writes the verified `result` to the same record, and each later finish replaces it.

### Finish and violations

`delegate-finish` compares the checkout with the base commit: the final tree, every commit of `base..head`, and the index entries hidden by skip-worktree or assume-unchanged.
A path that some commit changed counts, even when a later commit restored it.
The result has `status`, `head`, `changed`, `deleted`, `violations`, `accepted`, `installer`, `warnings`, `actions`, and `questions`.
Each violation is `{ path, reason }`, and `path` is `.` for a reason about the whole checkout.

| Reason | Meaning |
|-------|-----------|
| `outside_scope` | A change outside the scope, including Git control files and a change that a later commit restored |
| `unapproved_deletion` | A deletion inside the scope that `deletions` does not list |
| `not_a_file` | A path inside the scope that is a link, a folder, or a submodule |
| `installer_changed` | A path that an installer run writes: `.reversa/`, a top-level `.<name>/skills/reversa*/` folder, or a manifest key; it is also listed in `installer` |
| `policy_file` | A change to `.reversa/reversa-config.json` |
| `reverted_outside_scope` | A path that differed from the base at dispatch and now equals it again |
| `hidden_from_git` | An index entry flagged skip-worktree or assume-unchanged |
| `history_rewritten` | Path `.`: the head does not descend from the base |
| `too_many_changes` | Path `.`: the change set is over 5,000 files or 200 MB, so the helper hashed nothing |

The warning codes are `file_list_mismatch`, `input_changed`, and `unmatched_acceptance`.
A delegation in `violation` stays open: `delegate-finish` with the same `id` verifies it again from the base commit.
On that later finish the return's `commit` may be an ancestor of the head, because the coordinator may have added restore commits.
Its optional `accepted` lists up to 200 paths that the owner accepted; each matching violation moves to `accepted` as `{ path, sha256, reason }`.
`sha256` is null for a deletion, and an `accepted` field on a delegation that is not in `violation` is refused.
A path `.` cannot be accepted, so the coordinator fixes the checkout or cancels.
`"result": null` cancels a delegation in `violation`.

## Fases válidas

`reconhecimento` → `escavacao` → `interpretacao` → `geracao` → `revisao`

## Regra ao escrever

Nunca remova campos existentes. Apenas adicione ou atualize.

## Onde NÃO escrever

A decisão de organização das specs (granularidade, pastas customizadas, sugestão original do Scout, timestamp da escolha) **não** vai no `state.json`. Ela é persistida em `.reversa/config.toml`, seção `[specs]`, conforme `references/step-03-specs-organization.md`. O `state.json` é estado runtime, o `config.toml` é decisão de longo prazo.
