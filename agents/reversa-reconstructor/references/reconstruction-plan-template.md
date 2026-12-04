# Reconstruction Plan — {{PROJECT_NAME}}

**Stack:** {{STACK}}
Stack target: current
**Decisões do dono:** {{OWNER_DECISIONS}}

Source: [Current stack](stack.md#current-stack), if a record exists.
**Gerado em:** {{DATE}}
**Status:** {{TOTAL}} tarefas | {{DONE}} concluídas | {{PENDING}} pendentes

---

## Alertas de pré-voo

> Revise estes pontos antes de iniciar. Gaps marcados com ⚠️ bloqueiam a tarefa associada.

{{#each PREFLIGHT_ALERTS}}

- ⚠️ **{{this.gap}}** — bloqueia Tarefa {{this.task_number}} ({{this.task_name}})
{{/each}}

{{#if NO_ALERTS}}
Nenhum gap crítico identificado. Pode iniciar com segurança.
{{/if}}

---

## Tarefas

<!-- Só inclua a tarefa de schema quando a extração indicar um banco de dados. -->
### Tarefa 01 — Schema do Banco de Dados

**Status:** pending
**Lê:** [ERD em `<output_folder>/erd-complete.md` ou `<output_folder>/architecture.md`; liste `<output_folder>/data-dictionary.md` se existir]
**Constrói:** migrations, schema, and the data access layer from the selected stack, including raw SQL where applicable.
**Pronto quando:** Todas as tabelas do ERD existem com tipos, constraints e foreign keys corretos
**Testes primeiro:** testes que provam o critério acima, escritos e vistos falhar antes do código
**Alerta:** [se faltar evidência para o schema, indique a lacuna bloqueante; mantenha `pending`]

---

### Tarefa 02 — Entidades de Domínio

**Status:** pending
**Lê:** `_reversa_sdd/domain.md`, `_reversa_sdd/data-dictionary.md`
**Constrói:** entidades, value objects, validações de domínio
**Pronto quando:** Todas as entidades implementadas com as regras de negócio descritas
**Testes primeiro:** testes que provam o critério acima, escritos e vistos falhar antes do código

---

### Tarefa 03 — Máquinas de Estado

**Status:** pending
**Lê:** `_reversa_sdd/state-machines.md`
**Constrói:** implementação dos fluxos de estado de cada entidade
**Pronto quando:** Todos os estados e transições documentados estão implementados
**Testes primeiro:** testes que provam o critério acima, escritos e vistos falhar antes do código
**Obs:** Pular esta tarefa se `_reversa_sdd/state-machines.md` não existir

---

<!-- COMPONENT_TASKS_START -->
<!-- O Reconstructor insere aqui uma tarefa por unit, na ordem bottom-up determinada pelo dependencies.md -->
<!-- Exemplo de tarefa de unit: -->

### Tarefa 04 — [Nome da Unit]

**Status:** pending
**Lê:** `_reversa_sdd/[unit]/requirements.md`, `_reversa_sdd/[unit]/design.md`, `_reversa_sdd/[unit]/tasks.md`, `_reversa_sdd/dependencies.md`
**Constrói:** [caminho do módulo conforme stack]
**Pronto quando:** [critério de aceitação extraído de requirements.md, campo "Dado/Quando/Então"]
**Testes primeiro:** testes que provam o critério acima, escritos e vistos falhar antes do código
**Alerta:** [se houver gap associado, descreva aqui]

<!-- COMPONENT_TASKS_END -->

---

<!-- Só inclua a tarefa de API se houver arquivos OpenAPI relevantes. -->
### Tarefa {{API_N}} — Camada de API

**Status:** pending
**Lê:** `_reversa_sdd/openapi/[lista de arquivos]`
**Constrói:** endpoints, controllers, middlewares, autenticação
**Pronto quando:** Todos os endpoints respondem conforme os contratos OpenAPI
**Testes primeiro:** testes que provam o critério acima, escritos e vistos falhar antes do código

---

<!-- Só inclua a tarefa de fluxos se houver user stories relevantes. -->
### Tarefa {{STORIES_N}} — Fluxos de Usuário

**Status:** pending
**Lê:** `_reversa_sdd/user-stories/[lista de arquivos]`
**Constrói:** integração end-to-end, fluxos completos de usuário
**Pronto quando:** Todos os critérios de aceitação das user stories estão satisfeitos
**Testes primeiro:** testes que provam o critério acima, escritos e vistos falhar antes do código
