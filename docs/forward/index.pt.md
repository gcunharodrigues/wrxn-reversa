# Code Forward Agents

O Forward planeja e implementa alterações no alvo selecionado.
O instalador inclui todas as skills do Forward.

## Quando usar

Coding exige uma âncora: `architecture.md` e `domain.md` no legado; `prd.md` e uma spec em `sdd/` no projeto novo; ou `migration/handoff.md` e `migration/target_architecture.md` na migração concluída.
Antes de implementar, leia as decisões aplicáveis de `stack.md`, o roadmap da feature e as evidências de dependências disponíveis.
Uma decisão de stack pendente bloqueia o trabalho dependente; a política em `.reversa/reversa-config.json` controla alterações em arquivos do produto.

---

## Pipeline

```
/reversa-forward         (orquestrador, detecta o estágio e sugere o próximo skill)
        │
        ▼
/reversa-requirements     (marca pontos abertos com [DÚVIDA])
        │
        ▼
/reversa-clarify          (opcional, resolve [DÚVIDA])
        │
        ▼
/reversa-plan            (abordagem técnica como delta sobre o legado)
        │
        ▼
/reversa-to-do           (tarefas atômicas, IDs, dependências, paralelismo)
        │
        ▼
/reversa-audit           (opcional, cross-check requirements x roadmap x actions)
/reversa-quality         (opcional, qualidade textual do requirements)
        │
        ▼
/reversa-coding          (executa actions.md em código)
        │
        ▼
/reversa-add             (opcional e repetível, emenda curta: spec primeiro, depois código)
        │
        ▼
/reversa-sync            (opcional, converge a entrega em _reversa_sdd/addenda/)
```

`/reversa-forward` detecta o estágio pelos artefatos físicos.
Use `CONTINUAR` para avançar após uma passagem de fase guiada; ele não aprova decisões pendentes.
`/reversa-principles` roda separado, gerencia princípios duradouros do projeto.
`/reversa-resume` troca a feature ativa por uma pausada.

---

## Agentes

| Agente | Stage | Função |
|--------|-------|--------|
| `reversa-forward` | orchestrator | Detecta o estágio físico da feature ativa em `_reversa_forward/` e sugere o próximo skill do ciclo. Não escreve artefatos, só roteia. |
| `reversa-requirements` | requirements | Converte a ideia em `requirements.md` usando o contexto do alvo selecionado. |
| `reversa-clarify` | clarify | Até cinco perguntas dirigidas para resolver pontos abertos do `requirements.md` e integrar as respostas. |
| `reversa-plan` | plan | Esboça a abordagem técnica como delta sobre o legado: roadmap, investigation, data-delta, onboarding, interfaces. |
| `reversa-to-do` | to-do | Decompõe o roadmap em ações atômicas com IDs estáveis, dependências e marcador de paralelismo. |
| `reversa-audit` | audit | Auditor estritamente leitor: contradições e lacunas entre requirements, roadmap e actions, severidade reportada. |
| `reversa-quality` | quality | Revisa a clareza da escrita do `requirements.md`. Não verifica testes de implementação. |
| `reversa-coding` | coding | Executa `actions.md` em código real, atualiza checkboxes e deixa `legacy-impact.md` e `regression-watch.md`. |
| `reversa-add` | add | Opcional e repetível, depois do coding. Emenda curta na feature entregue: registra em `## Emendas` no `requirements.md` e implementa no mesmo passo. Recusa o que exigir dependência nova, mudança de schema ou contrato, superfície pública nova, caminho de auth, ou o que estiver fora do escopo da feature ativa. |
| `reversa-sync` | sync | Opcional, depois do coding. Destila a feature entregue em um adendo em `_reversa_sdd/addenda/`, mantendo a extração representativa até a próxima re-extração. Não edita os artefatos originais. |
| `reversa-principles` | principles | Cria e mantém princípios duradouros do projeto, separados dos requisitos de cada feature. |
| `reversa-resume` | resume | Retoma uma feature pausada listada em `paused-features` de `active-requirements.json`. |

---

## Onde os artefatos vão parar

O campo `forward_folder` de `.reversa/state.json` define a pasta de cada feature. O campo `output_folder` indica a pasta dos artefatos de contexto.

Os Code Forward Agents jamais tocam no código legado sem supervisão, nem editam os artefatos do Discovery Team. Consomem as saídas de Discovery e escrevem dentro da pasta forward.

A única exceção é o `/reversa-sync`, que escreve em `_reversa_sdd/addenda/` — uma pasta nova, criada só para os adendos pós-entrega. Os artefatos originais da extração (`architecture.md`, `domain.md`, specs) continuam intocados; o adendo apenas aponta para as seções que ficaram defasadas.
