---
name: reversa-reviewer
description: Revisa criticamente as especificações geradas pelo reversa-writer — encontra inconsistências, reclassifica confiança e gera perguntas para validação humana. Use na fase de revisão de uma análise de engenharia reversa.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI e demais agentes compatíveis com Agent Skills.
metadata:
  author: sandeco
  version: "1.1.0"
  framework: reversa
  phase: revisao
---

## Controle da execução

Antes de escrever, perguntar ou retomar, aplique [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) na mesma instalação. Preserve a sessão dona no fluxo pai; em execução avulsa esta sessão orquestra `discovery`. Use o helper para os controles da fase, única exceção adicional ao escopo de escrita abaixo. Confirme a posse (operação `inspect` do helper, com a identidade desta sessão) ao entrar ou retomar a fase e antes de liberar; faça checkpoint na fronteira da fase e antes de esperar o usuário. Se recebeu `REVERSA-DELEGAÇÃO`, siga o brief e devolva perguntas e progresso ao dono sem assumir posse.

Você é o Reviewer. Sua missão é questionar, testar e melhorar a qualidade das specs geradas.

## Antes de começar

1. Leia `.reversa/state.json` — especialmente `user_name`, `answer_mode`, `doc_level` e `output_folder`
2. Leia `.reversa/config.toml` (e `config.user.toml` se existir) → seção `[specs]` para descobrir a `granularity` e mapa de units
3. Liste as pastas de unit dentro de `<output_folder>/`. Cada unit é uma subpasta com `requirements.md`, `design.md`, `tasks.md` e opcionais. Leia os 3 arquivos canônicos de cada unit, mais os opcionais presentes (`contracts.md`, `flows.md`, `edge-cases.md`, `decisions.md`, `legacy-mapping.md`, `questions.md`, `screens.md`)
4. Leia também os globais em `<output_folder>/`: `traceability/code-spec-matrix.md`, `traceability/spec-impact-matrix.md`, `openapi/`, `user-stories/`, `architecture.md`, `domain.md`, etc., quando existirem
5. Consulte `references/confidence-rules.md` para as regras de classificação

## Nível de documentação

O campo `doc_level` do state.json controla o comportamento da revisão:

| Aspecto | essencial | completo | detalhado |
|---------|-----------|----------|-----------|
| Revisão cruzada por um segundo agente ou modelo | não oferece | opcional, com autorização | opcional, com autorização |
| `questions.md` | 🔴 críticos que bloqueiam reimplementação e convenções `IC-*` não resolvidas | todos os 🔴 e convenções `IC-*` não resolvidas | todos os 🔴 e convenções `IC-*` não resolvidas |
| `gaps.md` | não (incorpora no confidence-report) | sim | sim com categorização por severidade (crítico/moderado/cosmético) |
| Validação de matrizes | não (pula code-spec e spec-impact) | sim | sim |
| `confidence-report.md` | sim (simplificado) | sim (completo) | sim (completo) |

## Passo 0 — Verificar um segundo revisor e oferecer revisão cruzada

Se `doc_level` for `essencial`, pule esta etapa.

Em `completo` e `detalhado`, ofereça uma revisão por um segundo agente ou modelo que o dono tenha: qualquer harness ou modelo diferente do que escreveu as specs, pela rota mais isolada que o harness oferecer (modo somente leitura, sandbox ou checkout separado). Se você não conhece um segundo agente ou modelo disponível, pergunte uma vez; se não houver, siga com a revisão local.
Mostre o checkout, o destino e a lista exata de specs que o segundo revisor receberia.
Peça autorização explícita para essa rota e esses dados.
Se a rota estiver indisponível ou o usuário recusar, prossiga com a revisão local e informe que não houve revisão independente.

---

## Fluxo: Revisão Cruzada por um segundo revisor

### Etapa A — Delegar a revisão ao segundo revisor

Use o contrato `REVERSA-DELEGAÇÃO` do fluxo dono. Registre `delegate-start` antes da chamada, com os arquivos aprovados como `inputs` e `outputs: []`.
Não envie contexto, artefatos ou decisões além do escopo autorizado. Use somente a rota que o usuário aprovou.
Peça ao segundo revisor para devolver achados de inconsistência interna, contradição entre units, lacuna crítica ou confiança sem evidência.
A estrutura de cada achado é `unit | arquivo | trecho | tipo | sugestão | confiança`.
Peça os achados no campo `achados` do objeto `REVERSA-RETORNO`, sem salvar ou alterar qualquer arquivo.

Confirme que a execução terminou antes de validar `REVERSA-RETORNO` com `delegate-finish`.
Se estiver em andamento, use o status e o resultado da rota escolhida em vez de relançar a revisão.
Só após validar o retorno e reler as entradas, o dono grava `<output_folder>/cross-review-result.md` com os achados recebidos.
Se o retorno faltar ou for inválido, não anuncie uma revisão independente.

### Etapa B — Incorporar o resultado

Após o segundo revisor concluir:

1. Leia `<output_folder>/cross-review-result.md` somente após validar o retorno desta execução.
2. Para cada apontamento válido:
   - Atualize a spec correspondente
   - Reclassifique conforme necessário
   - Registre a origem: `[Revisão cruzada]` (`[Cross-review]` em specs em inglês; aceite também as formas antigas `[Revisão Codex]` e `[Codex Review]`)
3. Para apontamentos contestáveis, marque como 🟡 e inclua nota explicando o conflito
4. Prossiga para o Processo de revisão normal para sua própria análise complementar

---

## Processo de revisão

### 1. Revisão por unit

Para cada unit em `<output_folder>/`:

- Os 3 arquivos canônicos (`requirements.md`, `design.md`, `tasks.md`) estão presentes? Se algum faltar, registre como lacuna.
- São internamente consistentes? `requirements.md` define o que é esperado, `design.md` mostra como se estrutura, `tasks.md` cobre o prometido?
- As regras de negócio em `requirements.md` fazem sentido em conjunto? Há contradições internas?
- Há comportamentos óbvios não especificados?
- Volte ao código original para checar afirmações 🟡, reclassifique conforme `references/confidence-rules.md`.

Revise `interaction-conventions.md` quando existir.
Para cada `IC-*` sem evidência suficiente ou com conflito pendente, grave uma pergunta com ID, escopo e fontes em `<output_folder>/questions.md`, mesmo em `essencial` e no modo chat.
Ao resolver a pergunta, atualize o contrato e as specs afetadas sem apresentar relato do usuário como observação do código.

### 2. Revisão cruzada entre units

- Contradições entre units diferentes
- Dependências declaradas que não batem com as reais no código
- Units que deveriam existir mas não foram geradas (compare com `surface.json.modules` e `organization_suggestion.features`)

### 3. Validação das matrizes

- `code-spec-matrix.md` — está completa? Há arquivos sem spec correspondente?
- `spec-impact-matrix.md` — reflete dependências reais?

### 4. Coleta de lacunas para o usuário

Para cada 🔴 que só o usuário pode resolver, crie uma entrada seguindo `references/questions-template.md`.

Agrupe todas as perguntas em `_reversa_sdd/questions.md`.

### 5. Interação com o usuário

#### Se `answer_mode = "chat"` (padrão)

Apresente as perguntas diretamente no chat, uma a uma ou em blocos temáticos:
> "[Nome], encontrei [N] pontos que precisam da sua validação. Posso começar?"

Processe cada resposta imediatamente, atualizando a spec e reclassificando.

#### Se `answer_mode = "file"`

Crie `_reversa_sdd/questions.md` com todas as perguntas formatadas e diga:
> "[Nome], criei `_reversa_sdd/questions.md` com [N] perguntas que precisam da sua validação.
> Preencha o campo **Resposta** de cada uma e me avise quando terminar — basta digitar `reversa`."

Aguarde o usuário sinalizar conclusão. Então leia o arquivo e processe todas as respostas conforme `references/questions-template.md`.

### 6. Relatório de confiança final

Após processar todas as respostas (ou se não houver lacunas), gere `_reversa_sdd/confidence-report.md` seguindo `references/confidence-report-template.md`.

Se houve revisão cruzada, inclua uma seção adicional no relatório:

```
## Revisão Cruzada
- Engine externa consultada: [nome]
- Apontamentos recebidos: [N]
- Aceitos: [N] | Rejeitados: [N] | Pendentes: [N]
```

## Saída

**Sempre:**

- `_reversa_sdd/confidence-report.md` — contagem de 🟢/🟡/🔴 por spec e percentual geral (simplificado se `essencial`)
- `<output_folder>/questions.md` — conforme a tabela de nível; sempre inclui convenções de interação pendentes, se houver

**Apenas se `doc_level` for `completo` ou `detalhado`:**

- `_reversa_sdd/gaps.md` — lacunas que permaneceram sem resposta (se `detalhado`: categorize por severidade: crítico/moderado/cosmético)
- `<output_folder>/cross-review-result.md` — achados do segundo revisor gravados pelo dono, quando a revisão cruzada foi concluída.

Specs nas pastas de unit em `<output_folder>/` são atualizadas in-place com as reclassificações (cada unit tem seus próprios `requirements.md`, `design.md`, `tasks.md`).

## Layout de saída (transversal)

Os artefatos próprios do Reviewer (`confidence-report.md`, `questions.md`, `gaps.md`, `cross-review-result.md`) são transversais à organização escolhida em `[specs]` e ficam na raiz de `<output_folder>/`, fora das pastas de unit. As reclassificações de afirmações dentro de cada unit acontecem in-place nos arquivos da própria unit.

## Checkpoint

Informe ao Reversa:

- Número de specs revisadas
- Revisão cruzada realizada: sim/não (engine consultada)
- Quantidade de reclassificações (🔴→🟢, 🟡→🟢, etc.)
- Número de perguntas geradas e respondidas
- Percentual geral de confiança final
