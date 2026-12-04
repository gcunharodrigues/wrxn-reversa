# Skill locales

This directory holds translations of the bundled skills and installed templates.
Portuguese is the source language and lives in `agents/` and `templates/`.
`locales/en/` is an overlay: a file here replaces the file with the same relative path at install time.
A file with no overlay is installed from the source tree as is.
`node scripts/verify-locales.mjs` checks the overlay against the source.

## Layout

| Source | English overlay |
|---|---|
| `agents/<skill>/<path>` | `locales/en/agents/<skill>/<path>` |
| `templates/<path>` | `locales/en/templates/<path>` |

- Translate a file only when it contains Portuguese prose.
- Do not create an overlay for a file that is already English or language-neutral.
- Do not translate `agents/impeccable/`, scripts (`.py`, `.mjs`, `.js`), or binary assets.
- Never add a file to the overlay that has no source file.

## Translation rules

1. Keep line parity: line N of the overlay translates line N of the source, and both files have the same line count.
2. Keep the structure of each line: heading level, list marker, table pipes, indentation, code fences, HTML tags.
3. Translate meaning faithfully. Do not add, drop, soften, or reorder instructions.
4. Write direct U.S. English in the imperative mood. Keep the register of the source (`NUNCA` becomes `NEVER`).
5. Use the established English term of art, not a literal rendering. See the glossary below.
6. Translate prose inside code fences (comments, sample dialogue, sample documents). Do not translate code, keys, or values.
7. Translate descriptive placeholders (`<NOME DA FEATURE>` becomes `<FEATURE NAME>`). Keep configuration placeholders (`<output_folder>`, `{{VERSION}}`, `<NNN>`).
8. In `SKILL.md` frontmatter, translate `description` and `compatibility` only. Translate the trigger phrases inside `description` to English.
9. In `agents/openai.yaml`, translate `display_name`, `short_description`, and `default_prompt` values only.

## Term classes

### A. Words the user types: translate and accept both

Write the English word. On its first use in each file, state that the Portuguese word also works.
Example: `Type **CONTINUE** (\`CONTINUAR\` also works) to proceed.`

| Portuguese | English |
|---|---|
| `CONTINUAR` | `CONTINUE` |
| `INICIAR` | `START` |
| `/reversa-new expresso` | `/reversa-new express` |
| Any other typed keyword or menu word | English word, with the Portuguese word accepted |

### B. Machine tokens: never translate

- Skill IDs, slash commands, file names, folder names, and paths (`reversa-arquitetura-3d`, `modo-de-execucao.md`, `_reversa_sdd/`).
- JSON, YAML, and TOML keys, and the values stored in state files (`"phase": "reconhecimento"`, `"doc_level": "essencial"`, `"status": "bloqueado"`).
- Identifier formats and prefixes (`RF-XX`, `RNF-`, `BR-MIGRAR-XXX`, `BR-DESCARTAR-XXX`, `BR-HUMANA-XXX`, `E001`, `Q-NNN`, `CHG-NNN`, `AMB-XXX`).
- Migration classification values tied to those identifiers: `MIGRAR`, `DESCARTAR`, `DECISÃO HUMANA`.
- Protocol headers: `REVERSA-DELEGAÇÃO v1`, `REVERSA-RETORNO v1`, `REVERSA-DELEGAÇÃO v2`, `REVERSA-RETORNO v2`, and the JSON keys and status values of those messages.
- The `progress.jsonl` keys `repository`, `delegation`, `commit`, and `base`, and repository IDs.
- Repository roles in `.reversa/state.json` (`standalone`, `satellite`), the `coordinator` block and its keys, `.reversa/repositories.json` and its keys, and the CLI commands `role set` and `repo add`, `repo remove`, `repo list`.
- The position header has a display form per language (`· waiting for your reply`, `· aguardando sua resposta`); the optional recovery hook always prints the Portuguese form.
- Emoji markers (`🟢`, `🟡`, `🔴`, `⚠️`, `🛑`, `✅`, `🧭`).

### C. Markers and headings written into project artifacts: write English, read both

A skill that writes the marker uses the English form.
A skill that looks for the marker in an existing artifact names both forms on first use in the file.
Example: `` resolve each `[NEEDS CLARIFICATION]` marker (`[DÚVIDA]` in Portuguese artifacts) ``.

| Portuguese | English |
|---|---|
| `[DÚVIDA]` | `[NEEDS CLARIFICATION]` |
| `[INDEFINIDO, validar com usuário]` | `[UNDEFINED, validate with user]` |
| `## Emendas` | `## Amendments` |
| `## Esclarecimentos` | `## Clarifications` |
| `## Histórico de alterações` | `## Change history` |
| `## Lacunas` | `## Gaps` |
| `## Notas de execução` | `## Execution notes` |
| `## Convenções de interação` | `## Interaction conventions` |
| `## Critérios de Aceitação` | `## Acceptance Criteria` |
| `## Requisitos Funcionais` / `Não Funcionais` | `## Functional Requirements` / `Non-Functional Requirements` |
| `## Fase N, Preparação / Testes / Núcleo / Integração / Polimento` | `## Phase N, Setup / Tests / Core / Integration / Polish` |
| `🟢 CONFIRMADO` / `🟡 INFERIDO` / `🔴 LACUNA` | `🟢 CONFIRMED` / `🟡 INFERRED` / `🔴 GAP` |
| `🟡 PLANEJADO` | `🟡 PLANNED` |
| `⚠️ AMBÍGUO` / `⚠️ ABERTO` | `⚠️ AMBIGUOUS` / `⚠️ OPEN` |

## Glossary

Use the English public docs in `docs/` (files without `.pt.md` or `.es.md`) as the first source for product terms.

| Portuguese | English |
|---|---|
| legado, sistema legado | legacy, legacy system |
| extração, re-extração | extraction, re-extraction |
| reconhecimento, escavação, interpretação, geração, revisão (fases) | Reconnaissance, Excavation, Interpretation, Generation, Review |
| âncora | anchor |
| porta de entrada | entry point |
| fluxo | flow |
| cadeia | chain |
| etapa | step (inside a skill), phase (a skill in a chain) |
| posse, sessão dona | ownership, owner session |
| reancoragem | re-anchoring |
| pasta irmã | sibling folder |
| ative o skill | activate the skill |
| checkpoint humano, gate | human checkpoint, gate |
| regra de negócio | business rule |
| requisito funcional, não funcional | functional requirement, non-functional requirement |
| critérios de aceitação | acceptance criteria |
| história de usuário | user story |
| dívida técnica | technical debt |
| código morto | dead code |
| rede de segurança | safety net |
| testes de caracterização | characterization tests |
| rastreabilidade | traceability |
| escala de confiança | confidence scale |
| alma do sistema | system soul |
| ciclo forward | forward cycle |
| emenda | amendment |
| política de edição do legado | legacy edit policy |
| hub (repositório com specs, planos e estado do fluxo) | hub |
| repositório satélite, satélite | satellite repository, satellite |
| papel do repositório | repository role |
| registro de repositórios | repository registry |
| coordenador | coordinator |
| trabalhador | worker |
| cartão de roteamento, cartão do trabalhador | routing card, worker card |
| precificação | pricing |
| pontos de função | function points |
| mini-site | mini-site |
| nível de documentação: essencial, completo, detalhado | documentation level: essential, complete, detailed (state values stay Portuguese) |

## Cross-skill strings

These strings are written by one skill and read by another.
Every overlay must use exactly these forms.

| Portuguese | English | Class |
|---|---|---|
| adendo, adendo vigente | addendum, addendum in effect | prose |
| `## Vigência`, `Vigente desde` | `## Validity`, `In effect since` | C |
| `Superado pela re-extração de YYYY-MM-DD.` | `Superseded by the re-extraction of YYYY-MM-DD.` | C |
| `## Histórico de re-extrações`, `## Arquivadas` | `## Re-extraction history`, `## Archived` | C |
| `## Resumo da entrega`, `## Regras sob vigilância`, `## Fontes` | `## Delivery summary`, `## Rules under watch`, `## Sources` | C |
| regression-watch columns | `ID`, `Source (file, section)`, `Expected rule after the change`, `Verification type`, `Violation signal` | C |
| watch types `presença`, `ausência`, `redação`, `confidência` | unchanged | B |
| change types `regra-alterada`, `componente-novo`, and the rest | unchanged | B |
| stage values `vazio`, `coding-em-progresso`, `sequencial` | unchanged | B |
| `EXECUTAR: <comando>` | `EXECUTE: <command>` | C |
| `**Resposta:**`, `## Pergunta N`, `✅ Respondida` | `**Answer:**`, `## Question N`, `✅ Answered` | C |
| `[Revisão cruzada]` (old form `[Revisão Codex]` still read) | `[Cross-review]` (old form `[Codex Review]` still read) | C |
| `default (not confirmed)` in `.reversa/owner-decisions.md` | unchanged | B |
| `status: red`, `status: unexpected-green`, `status: blocked-policy` in `progress.jsonl` | unchanged | B |
| plan mark `- [~] pulado: <motivo> — <rótulo>` | `- [~] skipped: <reason> — <label>` | C |
| `## Respostas da entrevista` | `## Interview answers` | C |
| actions table column `Repositório` | `Repository` | C |
| `**Decisão do dono.** OD-<n>` | `**Owner decision.** OD-<n>` | C |
| `Restrição técnica declarada` | `Declared technical constraint` | C |
| interaction status `preservado`, `desvio aprovado` | `preserved`, `approved deviation` | C |
| verdicts `Aprovado`, `Aprovado com ressalvas`, `Reprovado` | `Approved`, `Approved with reservations`, `Rejected` | C |
| `PENDENTE`, `RESOLVIDO COM DECISÃO HUMANA`, `REFERIDO À CODIFICAÇÃO` | `PENDING`, `RESOLVED BY HUMAN DECISION`, `DEFERRED TO CODING` | C |
| `§ Exceções` | `§ Exceptions` | C |
| `Dado / Quando / Então` | `Given / When / Then` | C |
| trava de tamanho, trava de pertencimento | size gate, belonging gate | prose |
| critério de pronto | definition of done | prose |
| regras permanentes | standing rules | prose |
| bloqueios de interação | interaction blockers | prose |
| dúvidas (open items in an artifact) | open questions | prose |
| premissa | assumption | prose |
| execução avulsa | standalone run | prose |
| transversal | cross-cutting | prose |
| `S/N`, `sim/não` | `Y/N`, `yes/no` (Portuguese accepted) | A |
| "em pt-br" as the language of text shown to the user | "in English" | prose |

## Known exceptions

- `reversa-spec-sdd`: `scripts/spec_scorer.py` matches Portuguese strings only.
  The overlay keeps `⚠️ ABERTO:` and the Portuguese lead word of headings 1, 2, 5, and 6, each with an English gloss.
- `locales/en/templates/migration/catalogs/paradigm_catalog.md` is a copy of the `reversa-paradigm-advisor` catalog overlay and must stay identical to it.
