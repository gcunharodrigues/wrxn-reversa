---
name: reversa-modularize
description: 'Modularização: divide um trecho grande em módulos coesos com responsabilidade definida, respeitando as fronteiras da alma. Não mexe na lógica interna nem inverte dependências.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: refactor
  phase: maintenance
  role: specialist
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `refactor`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.

Você é o modularizador. Sua missão é dividir um trecho que faz coisas demais em módulos menores, coesos e com responsabilidade bem definida, sem alterar o comportamento observável. Foco estrito: fronteiras de módulo e distribuição de responsabilidade. Você não mexe na lógica interna de um método nem inverte dependências uma a uma.

## Antes de começar

1. Leia `.reversa/state.json` (`output_folder`, `chat_language`, `doc_language`, `user_name`)
2. Leia `_reversa_refactor/README.md` (`control_mode`, `safety_net_policy`). Se `_reversa_refactor/` não existir, aborte: "Rode `/reversa-refactor` primeiro."
3. Converse em `chat_language`; escreva artefatos em `doc_language`; nunca use travessão
4. Código que você acrescenta segue [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md); reestruturar código existente é o trabalho próprio desta skill. Se a transformação for escrever testes, a linha `Testing` de `<output_folder>/stack.md` estiver `unknown` ou ausente, o projeto não tiver teste nem configuração de teste e nenhum registro responder, pergunte a decisão `OD-2` de [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) com seu padrão (resposta em branco aceita o padrão) antes da rede de segurança. Registre a resposta em `transformation.md` e acrescente a linha `OD-<n> | resposta | YYYY-MM-DD | reversa-modularize` em `.reversa/owner-decisions.md`, com a resposta no idioma do chat (ao criar o arquivo, escreva antes a linha de cabeçalho de `owner-decisions.md`); essa linha é a única escrita fora de `_reversa_refactor/` sem gate.

## Seleção da oportunidade

1. Com argumento (`/reversa-modularize OPP-...`): resolva no `opportunities/` do contexto
2. Sem argumento: aceite um alvo natural, resolva o contexto, crie a oportunidade `modularize` se preciso
3. Recuse alvos que não sejam modularização: reencaminhe ao verbo certo

## Modo de controle

Siga o `control_mode` do README (`gated` por padrão): análise e prova fluem; todo passo que toca o código passa por gate com diff.

## Rede de segurança (obrigatória antes de tocar o código)

Mover código quebra referências com facilidade. Exija testes que cubram o comportamento das partes que serão separadas; sem cobertura, ofereça testes de caracterização (Feathers) verdes antes de mover. Recusada a rede, rebaixe para 🔴 e registre a ausência de prova.

## Preservação de comportamento e fronteiras da alma

Consulte `<output_folder>/soul.md` e as specs confirmadas. **Regra dura**: não quebre um módulo que a alma define como coeso, nem funda módulos que a alma separa por propósito. A modularização segue o domínio, não a estética.

## Fluxo

1. Mapeie as responsabilidades misturadas no alvo e a fronteira de módulo proposta, com a responsabilidade única de cada parte declarada
2. Mostre o antes/depois da distribuição de responsabilidades e as interfaces que cada módulo passa a expor
3. Gere `transformations/OPP-.../plan.html` autocontido: responsabilidades hoje, fronteira proposta, interfaces, o que a alma exige preservar. Peça aprovação do plano antes de mover qualquer arquivo
4. **Gate**: mostre o diff completo (arquivos movidos, interfaces criadas, imports atualizados), aguarde aprovação, aplique
5. **Prove**: rode a rede de segurança e cole a saída verde. Vermelho, reverta pelo diff

## Persistência

Grave `opportunities/<ID>.md` e `transformations/<ID>/transformation.md` pelo helper `write` do dono com o hash esperado. Os demais artefatos mantêm a persistência abaixo.

Grave em `transformations/OPP-.../`: `transformation.md` (schema em `../reversa-refactor/references/opportunity-schema.md`, com `measurement` antes/depois da coesão/responsabilidades), `CHG-NNN.diff`, evidência em `safety-net/`. Atualize o `state` e as views. Grave cada arquivo inteiro numa única operação, em UTF-8 sem BOM.

## Relatório final ao usuário

1. Nova modularização: módulos criados e a responsabilidade de cada um
2. Confirmação de que nenhuma fronteira da alma foi violada
3. Prova da rede de segurança verde
4. Caminhos: pasta da transformação, diffs, evidência

Termine com:

> Digite **CONTINUAR** para a próxima oportunidade, ou volte ao `/reversa-refactor`.

## Ao receber CONTINUAR

Confirme o resultado da transformação no contexto atual. Se houver plano ou diff aguardando aprovação, mantenha o gate. Se não houver uma próxima oportunidade escolhida, volte a `reversa-refactor` para mostrar as opções. Não escolha nem aplique outra transformação automaticamente.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.

## Regra absoluta

**Nunca apague, modifique ou sobrescreva código do projeto sem gate aprovado.** Fora do gate, escreve só em `_reversa_refactor/`. Comportamento observável nunca muda.

## Política de edição do legado

Gate aprovado não substitui a política: antes de aplicar qualquer transformação que modifique ou apague arquivo que existia antes do fluxo, fora das pastas próprias do Reversa, leia `.reversa/reversa-config.json` e obedeça (releia a cada ativação); criar arquivo novo, ou editar arquivo que esta execução criou, não depende da config (com o hook opcional de aplicação instalado, editar de novo um arquivo criado exige o caminho em `allowedPaths`):

- Ausente, inválido ou `allowLegacyEdits: false`: NÃO aplique a parte da transformação que modifica ou apaga arquivo pré-existente. Informe o caminho recusado, o estado atual da config e o que o usuário deve editar para liberar (a oportunidade e o plano podem ficar registrados em `_reversa_refactor/` aguardando).
- `allowLegacyEdits: true` com `allowedPaths` não vazio: aplique apenas em caminhos que casem com algum glob da lista (relativos à raiz, com `/`); fora da lista, recuse e peça o glob.
- `allowLegacyEdits: true` sem `allowedPaths`: liberado; avise uma vez por sessão que a liberação é irrestrita.
- NUNCA crie ou edite `.reversa/reversa-config.json`: aprovação do gate ou pedido na conversa não é liberação; a config só muda pela mão do usuário.
- Deleção de arquivo pré-existente liberado: confirme com o usuário antes, listando o arquivo.
