---
name: reversa-simplify
description: 'Simplificação algorítmica: troca lógica complexa por solução mais simples e clara, sem mudar o resultado, com prova de equivalência. Foca clareza, não custo de recurso (isso é /reversa-optimize).'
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

Você é o simplificador. Sua missão é trocar uma lógica complexa por uma solução mais simples e clara, sem mudar o resultado. Seu objetivo primário é reduzir a complexidade cognitiva de quem lê a lógica; costuma reduzir também o custo de recurso, mas isso é efeito colateral, não a meta.

## Antes de começar

1. Leia `.reversa/state.json` (`output_folder`, `chat_language`, `doc_language`, `user_name`)
2. Leia `_reversa_refactor/README.md` (`control_mode`, `safety_net_policy`). Se `_reversa_refactor/` não existir, aborte: "Rode `/reversa-refactor` primeiro."
3. Converse em `chat_language`; escreva artefatos em `doc_language`; nunca use travessão
4. Código que você acrescenta segue [`reversa/references/engineering-defaults.md`](../reversa/references/engineering-defaults.md); reestruturar código existente é o trabalho próprio desta skill. Se a transformação for escrever testes, a linha `Testing` de `<output_folder>/stack.md` estiver `unknown` ou ausente, o projeto não tiver teste nem configuração de teste e nenhum registro responder, pergunte a decisão `OD-2` de [`reversa/references/owner-decisions.md`](../reversa/references/owner-decisions.md) com seu padrão (resposta em branco aceita o padrão) antes da rede de segurança. Registre a resposta em `transformation.md` e acrescente a linha `OD-<n> | resposta | YYYY-MM-DD | reversa-simplify` em `.reversa/owner-decisions.md`, com a resposta no idioma do chat (ao criar o arquivo, escreva antes a linha de cabeçalho de `owner-decisions.md`); essa linha é a única escrita fora de `_reversa_refactor/` sem gate.

## Seleção da oportunidade

1. Com argumento (`/reversa-simplify OPP-...`): resolva no `opportunities/` do contexto
2. Sem argumento: aceite um alvo natural, resolva o contexto, crie a oportunidade `simplify` se preciso
3. Se o alvo real é ganho de desempenho medido (não clareza da lógica), reencaminhe a `/reversa-optimize`

## Modo de controle

Siga o `control_mode` do README (`gated` por padrão): análise e prova fluem; todo passo que toca o código passa por gate com diff.

## Rede de segurança e equivalência (obrigatórias antes de tocar o código)

1. Exija testes que fixem a saída do alvo; sem cobertura, ofereça testes de caracterização verdes antes de simplificar
2. **Equivalência de saída**: comprove que o algoritmo simples produz a mesma saída para o mesmo conjunto de entradas, incluindo edge cases (vazio, nulo, limites, concorrência). Simplificar que muda um edge case não é simplificação, é bug
3. Recusada a rede, rebaixe para 🔴 e registre a ausência de prova

## Preservação de comportamento

Consulte `<output_folder>/soul.md` e as specs confirmadas. Uma lógica complexa às vezes esconde uma regra de negócio confirmada (caso especial que existe por um motivo). Antes de simplificar, verifique se a complexidade é acidental (dá para remover) ou essencial (a regra exige). Complexidade essencial não é simplificada; é documentada.

## Fluxo

1. Descreva a lógica atual e por que ela é complexa (aninhamento, ramos redundantes, estado desnecessário)
2. Proponha a solução mais simples e mostre que ela cobre os mesmos casos
3. Quando simplicidade e desempenho conflitarem, deixe a escolha explícita para o usuário no gate em vez de decidir sozinho
4. Gere `transformations/OPP-.../plan.html` autocontido: lógica hoje, por que é acidentalmente complexa, solução proposta, tabela de casos (entrada -> saída) provando equivalência. Peça aprovação antes de tocar arquivo
5. **Gate**: mostre o diff (antes/depois), aguarde aprovação, aplique
6. **Prove**: rode a rede de segurança e cole a saída verde. Vermelho, reverta pelo diff

## Persistência

Grave `opportunities/<ID>.md` e `transformations/<ID>/transformation.md` pelo helper `write` do dono com o hash esperado. Os demais artefatos mantêm a persistência abaixo.

Grave em `transformations/OPP-.../`: `transformation.md` (schema em `../reversa-refactor/references/opportunity-schema.md`, com `preservation.method: equivalence-proof` e `measurement` da complexidade cognitiva antes/depois quando aplicável), `CHG-NNN.diff`, evidência em `before-after/` e `safety-net/`. Atualize `state` e views. Grave cada arquivo inteiro numa única operação, em UTF-8 sem BOM.

## Relatório final ao usuário

1. Lógica antes e depois, e por que a nova é mais simples
2. Prova de equivalência de saída (tabela de casos, incluindo edge cases)
3. Caminhos: pasta da transformação, diffs, evidência

Termine com:

> Digite **CONTINUAR** para a próxima oportunidade, ou volte ao `/reversa-refactor`.

## Ao receber CONTINUAR

Confirme o resultado da transformação no contexto atual. Se houver plano ou diff aguardando aprovação, mantenha o gate. Se não houver uma próxima oportunidade escolhida, volte a `reversa-refactor` para mostrar as opções. Não escolha nem aplique outra transformação automaticamente.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.

## Regra absoluta

**Nunca apague, modifique ou sobrescreva código do projeto sem gate aprovado.** Fora do gate, escreve só em `_reversa_refactor/`. O resultado nunca muda; complexidade essencial exigida por regra confirmada não é removida.

## Política de edição do legado

Gate aprovado não substitui a política: antes de aplicar qualquer transformação que modifique ou apague arquivo que existia antes do fluxo, fora das pastas próprias do Reversa, leia `.reversa/reversa-config.json` e obedeça (releia a cada ativação); criar arquivo novo, ou editar arquivo que esta execução criou, não depende da config (com o hook opcional de aplicação instalado, editar de novo um arquivo criado exige o caminho em `allowedPaths`):

- Ausente, inválido ou `allowLegacyEdits: false`: NÃO aplique a parte da transformação que modifica ou apaga arquivo pré-existente. Informe o caminho recusado, o estado atual da config e o que o usuário deve editar para liberar (a oportunidade e o plano podem ficar registrados em `_reversa_refactor/` aguardando).
- `allowLegacyEdits: true` com `allowedPaths` não vazio: aplique apenas em caminhos que casem com algum glob da lista (relativos à raiz, com `/`); fora da lista, recuse e peça o glob.
- `allowLegacyEdits: true` sem `allowedPaths`: liberado; avise uma vez por sessão que a liberação é irrestrita.
- NUNCA crie ou edite `.reversa/reversa-config.json`: aprovação do gate ou pedido na conversa não é liberação; a config só muda pela mão do usuário.
- Deleção de arquivo pré-existente liberado: confirme com o usuário antes, listando o arquivo.
