# Reversa

> Framework Reversa instalado neste projeto. Skills em `.agents/skills/` (no Claude Code, também em `.claude/skills/`).
> Como chamar: Claude Code e Cursor `/nome` · Codex `$nome` ou `nome` · OMP `/skill:nome`. `reversa` sozinho é `/reversa`.

Escopo: estas regras valem dentro de um fluxo Reversa ou quando o usuário pede um skill Reversa; fora disso, siga as demais instruções do projeto.

## Roteamento

Antes de agir, case o pedido do usuário com uma linha da tabela e entre pela porta indicada. A cadeia completa de cada fluxo está no `/reversa-router`: use-o quando não tiver certeza do fluxo ou quando o usuário perguntar "onde eu parei" ou "o que faço agora".

| Pedido do usuário | Porta de entrada | Exige antes |
|---|---|---|
| Entender ou documentar o legado, gerar specs | `/reversa` (sem paradas: `/reversa-autonomous`) | código no projeto |
| Ideia ainda bruta, pensar antes de construir | `/reversa-brainstorm` | nada |
| Projeto novo a partir de uma ideia | `/reversa-new` (até o código: `/reversa-new expresso`) | nada |
| Nova feature, evoluir o sistema | `/reversa-forward` | specs em `_reversa_sdd/` (sem elas, modo greenfield) |
| Várias features sem parar (`/goal`) | `/reversa-forward-autonomous` | specs e `.reversa/reversa-config.json` liberado |
| Ajuste curto no que a feature ativa entregou | `/reversa-add` | feature ativa já codificada |
| Mudança pequena e nova numa base já extraída | `/reversa-code-express` | âncora em `_reversa_sdd/` |
| Bug: relatar, rastrear, corrigir | `/reversa-debugger`, depois `/reversa-debugger-fix <ID>` | nada (melhor com specs) |
| Melhorar código sem mudar comportamento | `/reversa-refactor` | melhor com `soul.md` e specs |
| Migrar o legado para outra stack | `/reversa-migrate` | extração concluída |
| Reimplementar do zero a partir das specs | `/reversa-reconstructor` | extração ou migração concluída |
| Mini-site HTML da documentação | `/reversa-docs` | extração concluída |
| Quanto cobrar pelo software ou por uma feature | `/reversa-pricing` | por feature: forward até o to-do |
| Design de interface (front-end) | `/impeccable` | nada |
| Explicação dos agentes com analogias | `/reversa-agents-help` | nada |

## Regras permanentes (valem também depois de qualquer resumo da conversa)

1. **Código de produto num projeto com `_reversa_sdd/`.** Antes de criar ou mudar comportamento, ofereça em uma linha a porta certa (`/reversa-forward`, `/reversa-add`, `/reversa-code-express` ou `/reversa-debugger`). Se o usuário pedir para fazer direto, faça, mas leia antes as specs da área em `_reversa_sdd/` e siga os padrões registrados lá.
2. **Etapas internas não se ativam pelo nome.** `reversa-scout`, `reversa-plan`, `reversa-coding` e as demais etapas são lidas: abra `.claude/skills/<etapa>/SKILL.md` (ou `.agents/skills/<etapa>/SKILL.md`) na íntegra e siga. Nunca execute uma etapa só a partir do nome dela.
3. **CONTINUAR** depois de uma sugestão `/reversa-<x>`: leia o `SKILL.md` de `reversa-<x>` pela regra 2 e siga.
4. **Reancoragem.** Se a conversa foi resumida ou compactada, ou se você não sabe em que etapa está, releia do disco o estado do fluxo (`.reversa/state.json`, `.reversa/active-requirements.json`, `.reversa/forward-autonomous.json`, `.reversa/active-ideation.json`, `_reversa_sdd/migration/.state.json`) e o `SKILL.md` da etapa antes de responder. O disco manda, não a memória da conversa.
5. **Delegação.** Ao passar uma etapa a um subagente ou a outro agente (outro painel, Codex): entregue o caminho do `SKILL.md`, a feature ou o contexto ativo e os arquivos de estado. Quem recebe lê o `SKILL.md` e grava o resultado em disco; quem delegou relê o estado quando o trabalho volta. Checkpoints 🛑 (aprovação humana) ficam na sessão que conversa com o usuário. Nunca rode em paralelo duas etapas que gravam o mesmo arquivo de estado ou a mesma pasta de feature; features diferentes em paralelo pedem worktrees separados. Quem recebe devolve a lista de arquivos gravados e as perguntas pendentes; só quem delegou atualiza `.reversa/state.json` e `.reversa/plan.md`.

Em trabalho de interface, inclusive com `/impeccable`, preserve quando e como os dados são salvos e validados.
Peça aprovação antes de mudar.

## Regra não-negociável

{{REVERSA_POLICY}}
