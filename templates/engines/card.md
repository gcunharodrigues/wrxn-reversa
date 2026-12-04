# Reversa

> Framework Reversa instalado neste projeto. Skills em `.agents/skills/` (no Claude Code, também em `.claude/skills/`).
> Como chamar: pela forma como o seu harness ativa skills ou comandos, por exemplo `/nome`. `reversa` sozinho é `/reversa`.

Escopo: estas regras valem dentro de um fluxo Reversa ou quando o usuário pede um skill Reversa; fora disso, siga as demais instruções do projeto.

## Roteamento

Antes de agir, case o pedido do usuário com uma linha da tabela e entre pela porta indicada. A cadeia completa de cada fluxo está no `/reversa-router`: use-o quando não tiver certeza do fluxo ou quando o usuário perguntar "onde eu parei" ou "o que faço agora".

| Pedido do usuário | Porta de entrada | Exige antes |
|---|---|---|
| Entender ou documentar o legado, gerar specs | `/reversa` (sem paradas: `/reversa-autonomous`) | código no projeto |
| Ideia ainda bruta, pensar antes de construir | `/reversa-brainstorm` | nada |
| Projeto novo a partir de uma ideia | `/reversa-new` (até o código: `/reversa-new expresso`) | nada |
| Nova feature, evoluir o sistema | `/reversa-forward` | specs em `_reversa_sdd/` (sem elas, modo greenfield) |
| Várias features sem parar (execução sem supervisão, por exemplo modo autônomo ou um loop no estilo goal) | `/reversa-forward-autonomous` | specs; `.reversa/reversa-config.json` liberado só para mudar arquivos existentes |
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
4. **Reancoragem.** Depois de resumo, compactação ou retomada, releia `.reversa/state.json#active`, os arquivos de decisão do fluxo e o `SKILL.md` instalado da etapa. Use o contrato `reversa/references/modo-de-execucao.md` na mesma instalação.
5. **Posse e delegação.** Mostre a posição ao iniciar uma fase, num gate do usuário e na retomada. Só a sessão dona grava estado pelo helper. Delegação exige autorização explícita e um brief `REVERSA-DELEGAÇÃO`; o delegado retorna `REVERSA-RETORNO` e não decide gates.

Em trabalho de interface, inclusive com `/impeccable`, preserve quando e como os dados são salvos e validados.
Peça aprovação antes de mudar.

## Regra não-negociável

{{REVERSA_POLICY}}
