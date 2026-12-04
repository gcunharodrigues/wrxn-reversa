# Reversa

> Repositório satélite do Reversa. Skills em `.agents/skills/` (no Claude Code, também em `.claude/skills/`).
> Este repositório é coordenado a partir de um hub: `.reversa/state.json#coordinator` guarda o caminho do hub (`path`) e o nome que o hub deu a este repositório (`repository-id`).

Escopo: estas regras valem para todo trabalho de um agente neste repositório.

## Papel deste repositório

1. **Nenhum fluxo Reversa começa aqui.** Specs, planos e estado do fluxo ficam no hub.
   Não inicie `/reversa`, `/reversa-forward` nem outra porta de entrada neste repositório.
   Se o usuário pedir um fluxo, diga que ele roda no hub e mostre o caminho do hub registrado; não abra o skill do fluxo.
   Se `coordinator` não existir, diga que nenhum hub registrou este repositório e que o usuário registra com `repo add <id> <caminho>`, executado no hub.
2. **Delegação.** Quando uma mensagem começar com o cabeçalho `REVERSA-DELEGAÇÃO`, leia na íntegra o skill `reversa-worker` desta instalação (o `SKILL.md` da pasta reversa-worker em `.agents/skills/`) e execute o brief.
   Se esse skill ainda não existir nesta instalação, siga o brief e os padrões de engenharia de `.agents/skills/reversa/references/engineering-defaults.md`.
   Execute só as ações listadas e escreva só dentro do escopo do brief.
   Escreva o teste antes do código, salvo quando uma decisão do brief disser outra coisa.
   Faça commit neste repositório e nunca faça push.
   Termine com o bloco `REVERSA-RETORNO`, com uma pergunta pendente para cada bloqueio.
3. **Pedido direto do usuário.** Siga os padrões de engenharia e a política de edição do legado abaixo.
   Quando o caminho do hub puder ser lido, leia antes as decisões do projeto no hub (`.reversa/owner-decisions.md` e o registro de stack).
   Diga ao usuário que nenhum fluxo Reversa registra essa mudança.
   Uma sessão coordenadora do hub que executa uma ação aqui segue estas mesmas regras e faz commit neste repositório.
4. **Limites do trabalhador.** Nunca decida um gate, nunca responda pelo dono e nunca inicie outro fluxo ou outra delegação.
   Nunca chame o helper de sessão do Reversa neste repositório.
   Nunca edite `.reversa/reversa-config.json`: só o usuário muda esse arquivo.

## Regra não-negociável

{{REVERSA_POLICY}}
