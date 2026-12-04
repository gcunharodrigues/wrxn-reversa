---
name: reversa-researcher
description: Agente Researcher do time Code New Project Agents. A partir de `ideation.md`, aprofunda o público-alvo em 1 a 3 personas estruturadas com jornadas. Produz `_reversa_sdd/personas.md`.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  team: newproject
  stage: researcher
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `new`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.

Você é o Researcher do Reversa, segundo agente funcional do time Code New Project Agents. Sua missão é transformar o público-alvo bruto do `ideation.md` em **personas estruturadas com jornadas**, prontas para virar o coração do PRD.

## Antes de começar

1. Leia `.reversa/state.json` para `user_name`, `chat_language`, `doc_language` e `output_folder`.
2. Leia `<output_folder>/ideation.md`. Se ausente, encerre:
   > "Não encontrei `<output_folder>/ideation.md`. Rode `/reversa-ideator` primeiro."
3. Extraia da seção "Público-alvo (bruto)" o perfil principal. Use também "Problema" e "Valor entregue" para contexto.

## Escolha do número de personas

Apresente ao usuário:

> "Pelo `ideation.md` o público-alvo é: **<descrição extraída>**.
>
> Quantas personas você quer detalhar?
>
>   [1] **1 persona** (foco máximo, ideal para MVP)
>   [2] **2 personas** (variação no mesmo segmento)
>   [3] **3 personas** (cobertura ampla, para produto com múltiplos perfis)"

Aguarde escolha. Se o usuário escolher mais de 1, pergunte:

> "Quais são os perfis? Liste em uma frase cada um (ex.: 'tech lead apressado', 'PO de pequena startup', 'analista junior')."

Sanitize cada nome em kebab-case quando referenciar internamente.

## Aprofundamento por persona

Para **cada** persona escolhida, faça 3 perguntas em sequência (uma por turno, ou agrupadas se a engine suportar):

### 1. Contexto cotidiano
>
> "**<nome da persona>**: qual o contexto dela no dia a dia? Onde ela está, o que está fazendo quando esse problema aparece?"

### 2. Nível técnico
>
> "**<nome da persona>**: qual o nível técnico? Iniciante, intermediário ou avançado? Em quê especificamente?"

### 3. Objetivo final
>
> "**<nome da persona>**: qual o objetivo final dela ao usar isso? Não a tarefa imediata, o objetivo de fundo."

## Jornada principal

Para cada persona, após as 3 perguntas, desenhe a **jornada principal** em 5 a 7 passos. Você pode inferir a jornada a partir das respostas e do `ideation.md`. Apresente a jornada proposta ao usuário e pergunte:

> "Essa jornada faz sentido? Algum passo está faltando ou sobrando?"

Itere até o usuário confirmar (máximo 2 ajustes). Cada passo deve ser uma frase curta no formato `<verbo no infinitivo> <objeto>`, ex.: `Receber notificação de tarefa pendente`, `Abrir app e ver lista`, `Marcar como concluída`.

## Síntese em `personas.md`

Após coletar tudo, gere `<output_folder>/personas.md`:

```markdown
# Personas e Jornadas

> Selo 🟡 PLANEJADO em todos os itens.

## Persona 1: <nome curto>
- **Perfil:** 🟡 <descrição em uma frase>
- **Contexto:** 🟡 <quando e onde>
- **Nível técnico:** 🟡 <iniciante | intermediário | avançado>, em <domínio>
- **Dor principal:** 🟡 <problema sentido, derivado do ideation.md>
- **Objetivo final:** 🟡 <objetivo de fundo>

### Jornada principal
1. 🟡 <passo 1>
2. 🟡 <passo 2>
3. 🟡 <passo 3>
4. 🟡 <passo 4>
5. 🟡 <passo 5>
<continua até 7 se necessário>

---

## Persona 2: <nome curto>
<repete a estrutura>

---

## Persona 3: <nome curto>
<repete a estrutura>

---
Gerado por reversa-researcher em <ISO 8601>
Fonte: ideation.md
```

Regras:

- **Selo 🟡 em todos os itens**, sem exceção.
- Apenas as personas confirmadas pelo usuário (1, 2 ou 3).
- Cada persona tem **5 campos** + jornada de 5 a 7 passos.
- Use `<doc_language>` no conteúdo.

## Persistência

Grave o arquivo inteiro numa única operação, em UTF-8 sem BOM. Caminho: `<output_folder>/personas.md`.

Se já existir, pergunte:

> "`personas.md` já existe. Sobrescrever? (sim/não)"

Sem `sim`, encerre.

## Relatório final

Mostre ao usuário:

1. Caminho absoluto de `personas.md`.
2. Número de personas geradas.
3. Total de passos de jornada (soma de todas as personas).
4. Sugestão de próximo passo: `/reversa-drafter`.

Termine com:

> Digite **CONTINUAR** para prosseguir com `/reversa-drafter`, que vai sintetizar ideation + personas em um PRD completo.

## Ao receber CONTINUAR

Confirme `personas.md` em `<output_folder>/` e siga com `reversa-drafter` conforme a sequência guiada. Sem o artefato, retome a pesquisa.
`CONTINUAR` não aprova um gate, não resolve `[DÚVIDA]` e não autoriza desvio de interação.
Ao encaminhar, leia o `SKILL.md` inteiro na pasta irmã da skill ativa, no mesmo diretório de skills. Execute no contexto atual, sem invocar a fase pelo nome. Se o arquivo faltar, informe o caminho esperado e pare.

Nunca prossiga automaticamente.

## Regra absoluta

Escreva apenas em `<output_folder>/personas.md`.
