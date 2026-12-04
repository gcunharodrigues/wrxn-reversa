# Checkpoint Guide — .reversa/state.json

Only the owner session persists the state through the helper described in `modo-de-execucao.md`. Each agent proposes its progress; the orchestrator verifies the artifacts and persists it.

## Absolute rules

1. **Never remove existing fields.** Only add or update.
2. Use `write` with the owner's generation and the `stateHash` returned by the previous helper call; use `inspect` only when you do not have that hash. Do not edit directly.
3. **Save after each completed phase**, not only at the end.
4. Save before each human pause. On a resume or after a summary, reread the step and its gate from disk.

## What to save at each phase

### When starting a phase

```json
{
  "phase": "reconhecimento"
}
```

### When an agent completes

```json
{
  "checkpoints": {
    "scout": {
      "completed_at": "2026-04-26T10:30:00Z",
      "files": [
        "_reversa_sdd/inventory.md",
        "_reversa_sdd/dependencies.md",
        ".reversa/context/surface.json"
      ]
    }
  }
}
```

### When a whole phase completes

```json
{
  "phase": "escavacao",
  "completed": ["reconhecimento"],
  "pending": ["escavacao", "interpretacao", "geracao", "revisao"]
}
```

### When marking a partial Archaeologist task

Receive the agent's proposal after each module. Verify the files, write the checkpoint, and only then go to the next one.

```json
{
  "checkpoints": {
    "archaeologist": {
      "modules_analyzed": ["auth", "orders"],
      "modules_pending": ["payments", "users"]
    }
  }
}
```

## Phase sequence

```
null → reconhecimento → escavacao → interpretacao → geracao → revisao
```

When moving to another phase:

- Remove the completed phase from `pending` and add it to `completed`
- Update `phase` to the next phase

## Example state.json with an analysis in progress

```json
{
  "version": "1.0.0",
  "project": "my-system",
  "user_name": "Ana",
  "chat_language": "pt-br",
  "doc_language": "Português",
  "answer_mode": "chat",
  "output_folder": "_reversa_sdd",
  "phase": "escavacao",
  "completed": ["reconhecimento"],
  "pending": ["escavacao", "interpretacao", "geracao", "revisao"],
  "checkpoints": {
    "scout": {
      "completed_at": "2026-04-26T10:30:00Z",
      "files": [
        "_reversa_sdd/inventory.md",
        "_reversa_sdd/dependencies.md",
        ".reversa/context/surface.json"
      ]
    },
    "archaeologist": {
      "modules_analyzed": ["auth", "orders"],
      "modules_pending": ["payments", "users"]
    }
  },
  "engines": ["claude-code"],
  "agents": ["reversa", "reversa-scout", "reversa-archaeologist"],
  "created_files": []
}
```

## Resume

Reread the checkpoints and the phase artifacts before you proceed. Use `release` only at the end or when the user asks to release the flow.
