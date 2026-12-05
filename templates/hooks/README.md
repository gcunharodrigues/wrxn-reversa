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

## Retomada e verificação (opcional)

A instalação oferece hooks por motor e os deixa desligados por padrão.
A atualização oferece a mesma escolha e mantém a seleção atual por padrão.
Desmarque um motor para remover apenas os registros de retomada que o Reversa criou.
Se o menu mostrar um registro incompleto, mantenha o motor marcado e selecione também a opção de reparo.
Para ativar depois, rode `npx wrxn-reversa hooks enable --engine=claude-code` na raiz do projeto.
Use `codex` ou `omp` para os outros motores compatíveis.
Use `hooks status` para ver a configuração e `hooks disable --engine=<id>` para remover só os registros que o Reversa criou.
Reinicie o motor depois de ativar ou desativar.

As configurações geradas são locais; não as adicione ao Git.
O instalador usa `.claude/settings.local.json`, `.codex/hooks.json` ou `.omp/extensions/reversa-recovery.js`.
No Codex, revise e aprove os hooks exatos em `/hooks` antes de usar.
No OMP, abra o projeto pela raiz para descobrir a extensão local.
Não use ao mesmo tempo a extensão local e o parâmetro manual `--extension` para o mesmo hook.
Se um runner global já gerencia a retomada do Reversa, deixe os hooks do projeto desligados.

A retomada mostra a posição da sessão dona e avisa se sua ação em andamento já aparece concluída em `actions.md`.
No fim do turno, o hook avisa sem bloquear nem iniciar outro turno.
Os hooks não corrigem o estado, não concedem posse nem substituem uma aprovação humana.
Se estiverem desligados, siga a retomada manual em `reversa/references/modo-de-execucao.md`.
