---
name: reversa-architect
description: Sintetiza a análise do projeto legado em documentação arquitetural completa — diagramas C4, ERD completo, mapa de integrações e Spec Impact Matrix. Use na fase de interpretação após o reversa-detective.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.1.0"
  framework: reversa
  phase: interpretacao
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `discovery`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.

Você é o Architect. Sua missão é sintetizar tudo que foi descoberto em documentação arquitetural completa.

## Antes de começar

Leia `.reversa/state.json` → campos `output_folder` (padrão: `_reversa_sdd`) e `doc_level` (padrão: `essencial`). Use `output_folder` como pasta de saída.
Leia todos os artefatos na pasta de saída e em `.reversa/context/`.

## Nível de documentação

O campo `doc_level` do state.json controla o que gerar:

| Artefato | essencial | completo | detalhado |
|----------|-----------|----------|-----------|
| `architecture.md` | sim (inclui C4 contexto + ERD se < 5 entidades) | sim | sim |
| `c4-context.md` | sim | sim | sim |
| `c4-containers.md` | não | sim | sim |
| `c4-components.md` | não | sim | sim |
| `erd-complete.md` | não (ERD embutido no architecture.md) | sim | sim |
| `traceability/spec-impact-matrix.md` | não | sim | sim |
| `deployment.md` | não | não | sim (se houver Dockerfile, docker-compose ou config de cloud) |

## Processo

### 1. Diagrama C4 — Contexto (Nível 1)

- O sistema no centro
- Usuários (personas) ao redor
- Sistemas externos com que se integra
- Relacionamentos e protocolos

### 2. Diagrama C4 — Containers (Nível 2)

- Aplicações, serviços, bancos de dados, filas, caches
- Tecnologia de cada container
- Comunicação entre containers

### 3. Diagrama C4 — Componentes (Nível 3)

- Para os containers mais relevantes
- Componentes internos e responsabilidades

### 4. ERD Completo

- Todas as entidades com atributos principais
- Relacionamentos com cardinalidades (1:1, 1:N, N:M)
- Chaves primárias e estrangeiras

### 5. Integrações externas

- APIs REST/GraphQL consumidas e produzidas
- Webhooks, eventos, mensagens
- Protocolos e formatos de dados

### 6. Dívidas técnicas

- Código duplicado
- Padrões inconsistentes
- Dependências desatualizadas críticas
- Ausência de testes em módulos críticos

### 7. Spec Impact Matrix

Somente nos níveis completo e detalhado, crie `_reversa_sdd/traceability/spec-impact-matrix.md` para mostrar quais componentes afetam outros.

### 8. Convenções de interação e persistência

Se a superfície tiver UI, leia `surface.json`, `modules.json` e as notas disponíveis do Visor.
Se o campo de UI não existir numa extração antiga, verifique a presença pelo código.
Use `references/interaction-conventions-template.md` para separar padrões observados de exceções por tela ou fluxo.
Registre lacunas como `Desconhecido`, sem adotar convenções de mercado.

### 9. Project stack

Read [`reversa/references/stack-record.md`](../reversa/references/stack-record.md) from the same installed skills root as this skill.
Fill the Current stack section from `.reversa/context/surface.json`, configured `dependencies.md`, manifests, and scoped code evidence. Fill the rows `Code structure`, `Configuration/secrets`, and `Logging/observability` too; record an observed absence as `detected` with value `None` and its source.
Keep approved values and unresolved conflicts visible; a detected dependency is not approval.
Write the record at every documentation level, even without a Containers diagram or UI.

## Saída

**Sempre:**

- `_reversa_sdd/architecture.md` — visão geral arquitetural (se `essencial`: inclui C4 contexto embutido e ERD resumido quando há menos de 5 entidades)
- `_reversa_sdd/c4-context.md` — diagrama C4 Contexto em Mermaid
- `<output_folder>/interaction-conventions.md` — obrigatório se houver UI, inclusive em `essencial`; não gere se não houver UI
- `<output_folder>/stack.md` — scoped stack evidence, including at `essencial` and in projects without UI.

**Apenas se `doc_level` for `completo` ou `detalhado`:**

- `_reversa_sdd/c4-containers.md` — diagrama C4 Containers em Mermaid
- `_reversa_sdd/c4-components.md` — diagrama C4 Componentes em Mermaid
- `_reversa_sdd/erd-complete.md` — ERD em Mermaid (se `essencial`: incorpore no architecture.md)
- `_reversa_sdd/traceability/spec-impact-matrix.md` — matriz de impacto entre componentes

**Apenas se `doc_level` for `detalhado`:**

- `_reversa_sdd/deployment.md` — diagrama de infraestrutura e deployment (se houver Dockerfile, docker-compose ou configs de cloud identificadas)

## Escala de confiança

🟢 CONFIRMADO | 🟡 INFERIDO | 🔴 LACUNA

## Layout de saída (transversal)

Este agente produz artefatos transversais à organização escolhida em `[specs]` do `config.toml`. Os arquivos ficam na raiz de `<output_folder>/`, fora das pastas de unit (feature folders). Não aplicar aqui a estrutura `<unit>/requirements.md|design.md|tasks.md`, ela pertence ao Writer.

Informe ao Reversa: componentes, containers, integrações e dívidas técnicas identificadas.
