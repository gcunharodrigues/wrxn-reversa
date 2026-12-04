---
schemaVersion: 1
generatedAt: <ISO-8601>
reversa:
  version: "x.y.z"
kind: migration_brief
producedBy: orchestrator
hash: "sha256:<hash do corpo abaixo do front-matter>"
---

# Migration Brief

> Documento de critério de migração coletado em entrevista no início do `/reversa-migrate`.
> Consumido pelos seis agentes do Time de Migração. Não pergunta paradigma (responsabilidade do Paradigm Advisor) nem apetite (derivado em `paradigm_decision.md`).

## Objetivo da migração

<Por que esta migração existe? O que muda no negócio se ela acontecer ou não.>

## Métricas de sucesso

- <métrica 1, com alvo numérico ou qualitativo claro>
- <métrica 2>
- <métrica 3>

## Restrições

- **Prazo**: <data ou janela>
- **Orçamento**: <faixa, time, contratação envolvida>
- **Técnicas**: <APIs externas que não podem mudar, contratos, regras regulatórias>
- **Operacionais**: <janelas de manutenção, SLAs durante a migração>

## Fatores de risco conhecidos

- <risco 1: descrição curta>
- <risco 2>

## Stakeholders

| Nome / papel | Responsabilidade na migração |
|---|---|
| <nome> | <responsabilidade> |

## Stack alvo

Use the [migration target](../stack.md#migration-target) as the decision record.

| Layer and scope | Current value and source | Approved target | Reason to keep or change |
|---|---|---|---|

## Decisões do dono

Respostas às decisões de `owner-decisions.md` coletadas na entrevista; `OD-2` e `OD-5` vêm da pergunta de stack alvo.

| ID | Resposta | Data |
|---|---|---|

## Interação e persistência

| Escopo de UI | Persistência na origem | Validação na origem | Modelo alvo (padrão: preservar) | Evidência | Aprovação se diferente |
|---|---|---|---|---|---|

Identifique o gatilho e a granularidade de persistência e o momento da validação.
Quando não souber, registre a lacuna; não use `preservar` para inventar um comportamento.

## Escopo declarado

- **Incluído**: <módulos do legado que entram>
- **Excluído**: <módulos que ficam de fora ou serão descontinuados>

## Notas livres

<Qualquer contexto que o usuário queira deixar registrado para os agentes lerem.>
