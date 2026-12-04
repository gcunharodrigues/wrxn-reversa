# Research policy (research-policy.md)

**Policy version:** 1.0
**Reference date:** 2026-05

Documents the rules that the `reversa-pricing-research` agent follows to search for price references on the web. It is the only agent of the pricing team with internet access; all the others read the result written in `_pricing/research/<kind>.json`.

## Mandatory disclaimer

The research result is a market reference, not a price recommendation. Public sources frequently give a monthly or annual salary, not a direct freelance rate; when the row derives an hourly rate from a salary, the `derived` field must be `true` and the `note` must show the calculation. No markup, tax, or commission is added here. The value enters the profile or the product only after the user confirms it in the calling agent.

## 1. Search tool per engine

| Engine | Search tool | Page reading tool | How to detect |
|---|---|---|---|
| Claude Code | `WebSearch` | `WebFetch` | appears in the tool list of the session; it can be deferred and need to be loaded before use |
| Codex | native Codex web search | Codex URL reading | the session exposes a web search tool; if the environment has no network, it does not appear or it fails |
| Gemini CLI | `google_web_search` | `web_fetch` | appears in the tool list of the session |
| Cursor | `@web` | open the URL through `@web` itself | the context accepts the `@web` mention |
| Other engine | any tool whose function is to search the web | any tool that opens a URL | check the tool list; a different name does not matter, the function matters |

Rules:

1. Page reading without search does not count as search. It serves only to open the URL found and confirm the number
2. No search tool in the session: write `available = false`, `reason = "engine_sem_busca"`, warn "This engine has no web search. Provide the value manually in the calling agent." and close
3. Tool present but all searches with error: write `available = false`, `reason = "busca_falhou"`, keep `queries_run` with the attempted queries
4. Never invent a source, URL, number, or date. A number from memory does not replace a search

## 2. Search limit

| Rule | Value |
|---|---|
| Searches per run | up to 6 |
| Searches per geographic level (`hourly_rate`) | up to 2 |
| Record | every executed query goes in `queries_run`, with or without a useful result |

Page reading (opening a URL found) does not count toward the limit of 6, but open only pages that appeared in a recorded search.

## 3. Geographic chain (`hourly_rate` only)

| Order | Level | When to try | Accept when |
|---|---|---|---|
| 1 | `cidade` | `region.city` provided | at least 2 accepted sources with a number |
| 2 | `estado` | `region.state` provided | at least 2 accepted sources with a number |
| 3 | `pais` | always | at least 2 accepted sources with a number |

Rules:

1. At each level, up to 2 searches. On reaching 2 accepted sources, stop and store `level_used` with that level
2. A level that did not reach 2 sources goes in `levels_tried` and the accepted sources it produced are kept, with a `note` indicating the level ("city level")
3. If no level reached 2 sources, `level_used` is the most specific level that produced at least 1 accepted source, and `weak = true`
4. If no level produced an accepted source, `available = false`, `reason = "sem_fontes_aceitas"`
5. Warn the user before starting that data by city is scarce and that the country is usually the level that works
6. `comparables` and `store_commission` do not use the chain: `level_used = null`, `levels_tried = []`

## 4. Accepted and rejected sources

### Accepted

| Category | Examples | Used for | Typical unit |
|---|---|---|---|
| Salary portal | Glassdoor, salario.com.br, Indeed, Payscale | `hourly_rate` | `mes` or year, normalize to `hora` |
| Freelance platform | Upwork, Workana, 99freelas | `hourly_rate` | `hora` |
| Official statistics | CAGED (BR), BLS (US), INE (PT, ES), and the equivalents of the country | `hourly_rate` | `mes`, year, or `hora` |
| Official documentation of the store | Google Play Console Help, Apple Developer, Microsoft Learn, Steamworks Documentation | `store_commission` | `percentual` |
| Product pricing page | the "pricing" or "plans" page of the product itself, store of the product | `comparables` | `mes` or `licenca` |

Every accepted source needs a name, URL, number, unit, access date, and, when there is one, the publication or update date in `note`.

### Rejected

| Situation | `reason` in `skipped_sources` | Rule |
|---|---|---|
| Forum, comment, or question with no number | `sem_numero` | record and move on |
| AI-generated text with no identifiable source | `texto_gerado_sem_fonte` | record and move on |
| Page with no identifiable date (no publication date, no update date, and no year reference) | `sem_data` | record and move on |
| Source in a currency other than `currency` | `moeda_diferente` | record, never convert |
| Unit incompatible with the model requested in `comparables` | `unidade_diferente` | keep the unit of the majority of the sources |
| Out of scope (another seniority, another country, another product category, another store) | `fora_do_escopo` | record and move on |
| News, blog, or forum with a commission percentage | `fora_do_escopo` | in `store_commission` only an official page counts |

## 5. Normalization

| Source input | Calculation | `derived` | Where it applies |
|---|---|---|---|
| direct hourly rate | none | `false` | `hourly_rate` |
| monthly salary | divide by 160 (160 h/month) | `true` | `hourly_rate` |
| annual salary | divide by 1920 (1920 h/year) | `true` | `hourly_rate` |
| annual plan | divide by 12 | `true` | `comparables` |
| monthly price, per-license price, or percentage | none | `false` | `comparables`, `store_commission` |

Rules:

1. Round to 2 decimal places
2. Write the calculation in `note` ("monthly salary 8000 / 160")
3. Never add markup, tax, payroll charges, or commission. That is the role of the profile, of estimate, and of product
4. Never convert currency. A source in another currency is rejected
5. A source with a single number stores `value_min = value_max`
6. A source whose value is 0 (free plan, "to be agreed") is not accepted: it goes to `skipped_sources` with `reason = "sem_numero"`. That way the confidence ratio never divides by zero

## 6. Confidence

```
midpoint(source)   = (value_min + value_max) / 2
ratio              = highest midpoint / lowest midpoint      (among the accepted sources)
```

| Condition | `confidence` | `weak` |
|---|---|---|
| 2 or more sources and ratio lower than 2 | `high` | `false` |
| 2 or more sources and ratio from 2 to 3 | `medium` | `false` |
| 2 or more sources and ratio greater than 3 | `low` | `false` |
| 1 accepted source | `low` | `true` |
| 0 accepted sources | `null` (with `available = false`) | `true` |

Range:

```
faixa_min     = lowest value_min among the accepted sources
faixa_max     = highest value_max among the accepted sources
faixa_mediana = median of the midpoints
```

## 7. Access date

`accessed_at` is today's date as known by the session, in the format `YYYY-MM-DD`, the same in all sources of the run. If the session does not know the date, ask the user: "What is today's date? Format YYYY-MM-DD." The publication date of the source, when there is one, goes in `note`, never in `accessed_at`.

## 8. Presentation

Table of the accepted sources:

```
| Source | Value | Unit | Derived | URL |
```

Then the line:

```
Range: <faixa_min> to <faixa_max> <currency>, median <faixa_mediana>, level <level_used>, confidence <confidence>
```

In `store_commission`, `<currency>` becomes `%`. A null `level_used` becomes `not applicable`. With `weak = true`, add `(weak: fewer than 2 sources)`. Close by reminding that it is a reference, not a recommendation.

## 9. Writing

| Rule | Value |
|---|---|
| Single write folder | `<output_folder>/_pricing/research/` |
| Files | `<kind>.json` and `<kind>.md` |
| Recalculation | ask "research/<kind>.json already exists. Do you want to recalculate? Y/N" (`S` also works for yes); "N" closes without changes; "Y" renames to `<file>.bak.<YYYYMMDD-HHMMSS>` before writing |
| Write | atomic (tempfile plus rename), UTF-8 without BOM |
| Forbidden | writing in `profile.json`, `product.json`, `advisor.json`, legacy code, Discovery, Forward, or `.reversa/` |

## 10. Query examples per kind

Replace the fields between `<>` with the inputs. Use pt-br for Portuguese-speaking countries and English for the others or when the source is international (Upwork, Payscale, BLS, store documentation). Plain seniority label in pt-br: junior -> "junior", mid -> "pleno", senior -> "senior", staff_lead -> "lider tecnico", principal -> "principal". In English: junior -> "junior", mid -> "mid-level", senior -> "senior", staff_lead -> "staff" or "lead", principal -> "principal".

### `hourly_rate`

pt-br:

1. `valor hora desenvolvedor <senioridade leiga> <cidade> <estado> <ano>`
2. `salario desenvolvedor <senioridade leiga> <estado> glassdoor OR salario.com.br`
3. `freelancer desenvolvedor <senioridade leiga> valor hora <pais> workana OR 99freelas`

English:

1. `software developer hourly rate <city> <country> <seniority> <year>`
2. `<seniority> software developer salary <state> glassdoor OR payscale OR indeed`
3. `upwork software developer hourly rate <country> <seniority>`

Suggested order in the chain: query 1 at the city level, query 2 at the state level, query 3 at the country level, completing each level with the second search when the first one brings fewer than 2 sources.

### `comparables`

pt-br:

1. `<descricao> precos planos assinatura mensal`
2. `software <descricao> quanto custa licenca`
3. `alternativas a <descricao> preco <pais>`

English:

1. `<description> pricing plans per month`
2. `<description> software one-time license price`
3. `<description> alternatives pricing <country>`

For `loja_de_apps`, add the store name to the query (`google play`, `app store`, `microsoft store`, `steam`) and prefer the product page inside the store.

### `store_commission`

pt-br:

1. `comissao google play desenvolvedor percentual taxa de servico`
2. `taxa app store small business program percentual`
3. `comissao microsoft store apps percentual`

English:

1. `google play service fee percentage developer`
2. `app store commission small business program`
3. `steam revenue share distribution agreement`

For `outra`, use `<store name> developer commission percentage` and `<nome da loja> comissao desenvolvedor`. Only the official page of the store counts.

## 11. How to extend

To add an engine, source, or kind:

1. New engine: add a row to the table of section 1 with the search tool, the reading tool, and how to detect it
2. New source: add it to the accepted table with category, the kind it serves, and the typical unit; a source with no number or no date remains rejected
3. New kind: define inputs, output unit, whether it uses the geographic chain, query examples (3 in pt-br and 3 in English), and add the value to the `kind` enum in `research-schema.json`
4. Change of a confidence, normalization, or search limit rule: bump the policy version and the `schema_version` when the JSON changes
