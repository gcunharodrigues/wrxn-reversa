# Hooks do Reversa

## check-legacy-policy.mjs (Claude Code, opcional)

Enforcement duro da política de edição do legado (`.reversa/reversa-config.json`). Sem ele, a política vale como guardrail por instrução, que é o denominador comum entre as engines (Cursor, Codex, Gemini CLI etc.). Com ele, o Claude Code bloqueia `Write`/`Edit` fora dos caminhos permitidos ANTES de a ferramenta executar, inclusive em modos permissivos de execução.

O que o hook bloqueia:

- Qualquer alteração em arquivo que já existe fora das pastas próprias do Reversa quando `allowLegacyEdits` é `false`, ou quando a config está ausente ou inválida (falha segura). Criar arquivo novo é sempre permitido; editar de novo um arquivo recém-criado exige o caminho em `allowedPaths`, porque o hook não sabe quem o criou.
- Escrita em caminho que não casa com nenhum glob de `allowedPaths` quando `allowLegacyEdits` é `true`.
- Qualquer escrita do agente em `.reversa/reversa-config.json`: a config só muda pela mão do usuário.
- Qualquer escrita do agente em `.reversa/repositories.json`: o registro de repositórios do hub só muda pelo comando `repo`, rodado pelo usuário.

As pastas próprias do Reversa continuam sempre graváveis, independentemente da política.
Num repositório satélite, a única pasta própria do Reversa é `.reversa/`.
Vale a política do repositório onde o arquivo está: o hook usa a instalação mais próxima acima do arquivo, também quando a sessão roda em outra pasta, por exemplo num hub que escreve num satélite.

### Instalação (passo manual)

Adicione ao `.claude/settings.json` do projeto (crie o arquivo se não existir, ou mescle com o conteúdo atual):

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

Requisito: Node.js 18+ disponível no PATH (o mesmo exigido pelo instalador do Reversa).

### Remoção

Remova o bloco acima do `.claude/settings.json`. O arquivo `.reversa/hooks/check-legacy-policy.mjs` pode ficar, ele só age quando referenciado pelo settings.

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
