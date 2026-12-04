# Guia de Checkpoints — .reversa/state.json

Somente a sessão dona persiste o estado pelo helper descrito em `modo-de-execucao.md`. Cada agente propõe seu progresso; o orquestrador verifica os artefatos e o persiste.

## Regras absolutas

1. **Nunca remova campos existentes.** Apenas adicione ou atualize.
2. Use `write` com a geração do dono e o `stateHash` devolvido pela chamada anterior do helper; só use `inspect` quando não tiver esse hash. Não edite diretamente.
3. **Salve após cada fase concluída**, não apenas no final.
4. Salve antes de cada pausa humana. Em retomada ou após resumo, releia do disco a etapa e seu gate.

## O que salvar a cada fase

### Ao iniciar uma fase

```json
{
  "phase": "reconhecimento"
}
```

### Ao concluir um agente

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

### Ao concluir uma fase inteira

```json
{
  "phase": "escavacao",
  "completed": ["reconhecimento"],
  "pending": ["escavacao", "interpretacao", "geracao", "revisao"]
}
```

### Ao marcar uma tarefa parcial do Archaeologist

Receba a proposta do agente após cada módulo. Verifique os arquivos, grave o checkpoint e só então passe ao próximo.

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

## Sequência de fases

```
null → reconhecimento → escavacao → interpretacao → geracao → revisao
```

Ao mover de fase:

- Retire a fase concluída de `pending` e adicione a `completed`
- Atualize `phase` para a próxima fase

## Exemplo de state.json com análise em andamento

```json
{
  "version": "1.0.0",
  "project": "meu-sistema",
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

## Retomada

Releia os checkpoints e os artefatos da fase antes de prosseguir. Use `release` apenas no término ou quando o usuário pedir para liberar o fluxo.
