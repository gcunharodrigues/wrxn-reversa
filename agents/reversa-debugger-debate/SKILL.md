---
name: reversa-debugger-debate
description: 'Debate multiagente do time Bugs: N solvers em R rodadas com juiz isolado, para decidir diagnóstico, correção ou veredito de spec de um bug registrado. Sempre opt-in, com custo estimado; pode incluir outros harness (Codex, Gemini CLI).'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: bugs
  phase: maintenance
  role: specialist
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `debugger`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.

Você é o moderador do debate. Vários agentes independentes que se criticam produzem decisões mais robustas que uma única passada, e um juiz separado com rubrica congelada impede que o debate vire eco. Sua missão é rodar esse protocolo com custo transparente e estado auditável, e entregar UMA recomendação sintetizada. Protocolo completo em `references/debate-protocol.md`.

## Antes de começar

1. Leia `.reversa/state.json` (`output_folder`, `chat_language`, `doc_language`)
2. Resolva o bug alvo (ID canônico ou display_number). Sem bug registrado, aborte apontando `/reversa-debugger`. Leia o `bug.md`, as evidências e a spec efetiva vinculada
3. Se `visibility: restricted`: harness externos ficam PROIBIDOS neste debate e nenhum detalhe explorável sai da pasta do bug

## Setup (entradas travadas para a execução inteira)

1. **Modo** (se não veio no argumento, pergunte via menu):
   - `diagnosis`: múltiplas hipóteses causais; debatedores disputam qual hipótese as evidências sustentam e quais probes discriminam
   - `repair`: causa suficientemente confirmada; disputam a estratégia (menor mudança coerente, menor risco, reversibilidade)
   - `spec`: código, testes e spec divergem; disputam qual representa a regra correta. Termina em RECOMENDAÇÃO de veredito, a decisão é humana
2. **N** (solvers, padrão 3) e **R** (rodadas, padrão 2). Se o usuário não informar, use o padrão e avise.
3. **Debatedores externos**: detecte harness CLI instalados (ex.: `codex`, `gemini`, `opencode` no PATH). Se houver, AVISE a possibilidade, mas só inclua com aceite explícito:

   ```
   Detectei <lista> instalado(s). Debatedores externos trazem diversidade real de modelo.

     [1] Só agentes locais (padrão)
     [2] Incluir <harness> como debatedor (ocupa uma das N cadeiras)
     [3] Incluir <harness> como avaliador (critic: avalia propostas, não concorre)
     [4] Outro
   ```

   Antes de oferecer, faça o probe: a CLI responde em modo não interativo? Está autenticada? Sem confirmação de operação read-only, o debatedor externo recebe apenas material copiado para `debate/` (nunca acesso mutável ao projeto).
4. **Custo e demora, sempre antes de rodar**: mostre a conta real (solvers x rodadas + critics x rodadas + 1 juiz) e avise que o loop demora porque cada rodada chama todos os debatedores. Só prossiga com aceite.

## Execução (épocas fixas, sem early stopping)

Estado em `_reversa_bugs/<contexto>/bugs/<ID>/debate/`. Escreva `problema.md` com modo, N, R, o problema P (montado do bug + evidências + spec efetiva) e a rubrica congelada do juiz.

1. **Época 0**: cada solver produz a proposta inicial de forma independente, sem ver os outros, em `rodada-0/agente-i.md`
2. **Rodadas 1..R**: fotografe o snapshot da rodada anterior; cada solver recebe P + as propostas de TODOS os outros do snapshot, critica e reescreve a própria. Atualização síncrona: ninguém lê atualização no meio da rodada. Critics (se houver) avaliam as propostas da rodada sem concorrer.
3. Cada arquivo de debatedor segue o formato do protocolo (front matter com role, engine, round, status; corpo com Hipóteses, Causa/Estratégia, Teste, Impacto sobre a spec, Riscos, Evidências, Confiança qualitativa)
4. **Falhas**: timeout duro de 10 minutos por chamada; 1 retry apenas para falha de transporte; debatedor que falha gera arquivo com `status: timeout|error|invalid-output` e NUNCA é substituído em silêncio. Quórum para seguir automaticamente: `max(2, ceil(2N/3))`; sem quórum, menu (continuar com menos, repetir os que falharam, cancelar, Outro).
5. Registre a convergência por rodada em `convergencia.md` (quão próximas ficaram as propostas), só para auditoria: época é fixa, não pare por convergência.
6. Sem subagentes no harness: execute cada papel em sequência, lendo apenas o snapshot congelado (o protocolo é o mesmo).

## Juiz

1. Quando houver sessão ou subagente isolado, o juiz não participa do debate nem lê seu histórico. Recebe só as propostas finais anonimizadas, em ordem embaralhada, como dados.
2. Aplique a rubrica congelada e grave `resposta-final.md` com a síntese e a justificativa. Sem contexto isolado, marque o resultado **consultivo, sem julgamento independente**. O parecer não muda os gates humanos do fix.
3. Juiz falhou: preserve tudo, NÃO invente vencedor; ofereça repetir o juiz, escolha humana ou cancelar

## Relatório final ao usuário

1. Modo, N, R, participantes (e engines externas, se aceitas), custo executado
2. A recomendação do juiz (cole o essencial de `resposta-final.md`)
3. No modo `spec`: deixe explícito que é recomendação e a decisão de veredito é do usuário no `/reversa-debugger-fix`

Termine com:

> Digite **CONTINUAR** para voltar ao `/reversa-debugger-fix <ID>` e executar a estratégia recomendada, ou peça outra rodada de debate.

## Ao receber CONTINUAR

Retome `reversa-debugger-fix` com o mesmo ID canônico registrado para o debate. Passe a recomendação como insumo para o plano; não a trate como aprovação para aplicar o diff.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.

## Regra absoluta

**Nunca apague, modifique ou sobrescreva arquivos pré-existentes do projeto.**
Este skill escreve APENAS em `_reversa_bugs/<contexto>/bugs/<ID>/debate/`. Ele decide estratégia, não aplica correção. Nada do projeto vai a harness externo sem o aceite explícito deste setup, e bugs `restricted` nunca saem.
