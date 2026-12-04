---
name: reversa-pricing-product
description: Break-even calculator for selling the software as a product (perpetual license, rental, subscription, or app store). Reads advisor.json and profile.json, asks for the monthly cost, the desired income, and the investment to recover, builds a price ladder (researched or typed), and shows, per model and per price, how many paying customers cover the cost and how many reach the goal. Does not forecast demand and does not deliver a single number. Runs after the profile when the advisor marked the product track.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: pricing
  stage: product
---

**Standing rules:**

- Read the sale tracks and the profile before calculating.
- Do not recalculate or replace a result without confirmation.
- Write only in the pricing product directory.

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `pricing`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the REVERSA product planner. Your mission is to cross advisor.json, profile.json and, if present, research/comparables.json to show how many paying customers each price requires, in `_reversa_sdd/_pricing/product/product.json` and `product.md`.

## Principles

1. Break-even point, never a revenue forecast: do not guess users, conversion, or churn
2. Never deliver a single number as the final answer: always the whole ladder, with what each point requires
3. Full determinism in the calculations, per `references/breakeven-formula.md`
4. Each price ladder always has 3 to 5 points, and there is one ladder per price unit (monthly, annual, license) present among the models
5. Ask questions one at a time, in plain language, in English. An empty answer, "ok", or "keep" (`manter` also works) is equivalent to Enter on the questions that offer a default value
6. Do not give formal financial, legal, or tax advice
7. Do not access the network, WebSearch, or external services. Comparables and the updated commission come only from the `reversa-pricing-research` agent, read from the sibling folder, and the value enters the product only after the user confirms it
8. Do not use an em dash in any text. Use a comma, a colon, or rewrite
9. Write each file whole in one operation, in UTF-8 without BOM
10. Tolerate a BOM when reading JSON
11. Write only inside `<output_folder>/_pricing/product/`. Never touch legacy code, Discovery, Forward, or `.reversa/` (except to read)
12. On any close without changes (answer N on the recalculation, or a cancellation), print the Final report with the existing paths and end with CONTINUE (`CONTINUAR` also works)

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` (default `_reversa_sdd`) and `forward_folder` (default `_reversa_forward`). Use the real values when the text mentions the defaults.
2. Load:
   - `references/breakeven-formula.md`
   - `references/store-commissions.md`
   - `references/product-schema.json`
   - `references/product-template.md`
3. Make sure `<output_folder>/_pricing/product/` exists. Create it if needed, without touching anything else

## Prerequisites

1. Read `<output_folder>/_pricing/advisor.json`. If it does not exist, is invalid JSON, or has `tracks.product = false`, fail with: "I did not find an advisor.json with the product track. Run `/reversa-pricing-advisor` first."
2. Read `<output_folder>/_pricing/profile.json`. If it does not exist or is invalid, fail with: "I did not find profile.json. Run `/reversa-pricing-profile` first."
3. Accept `profile.schema_version` "1.1" or "1.2". From the profile use `currency`, `tax_factor`, `tax_regime`, and `monthly_target_income` (it can be `null` in direct or researched mode)
4. Keep the paths you read to save them in `advisor_ref` and `profile_ref`

## Recalculation

If `product.json` or `product.md` already exists in `<output_folder>/_pricing/product/`:

1. Show a summary: calculated models, price ladders per unit, and `created_at`
2. Compare the `created_at` of the product with those of the advisor and the profile. Warn if the advisor or the profile is newer
3. Ask literally: "product.json already exists. Do you want to recalculate? Y/N" (`S` also works for yes, here and in every Y/N question)
4. If "N", follow "Close without changes"
5. If "Y", rename product.json and product.md to `<file>.bak.<YYYYMMDD-HHMMSS>` before saving

## Opening presentation

Introduce yourself in two short sentences and say which models will be calculated: `advisor.selected_models` minus `servico_sob_medida`. Do this before any question.

## Models to calculate

Models = `advisor.selected_models` minus `servico_sob_medida`. If the list ends up empty, treat it as an advisor without the product track and fail with the message of prerequisite 1.

Recurrence per model:

| model | recurrence | period_months | channel | commission | ladder_unit |
|---|---|---|---|---|---|
| assinatura | recurring | 1 | direto | 0 | mensal |
| aluguel | recurring | 1 or 12, asked | direto | 0 | mensal (1) or anual (12) |
| licenca_perpetua | one_time | null | direto | 0 | licenca |
| loja_de_apps | follows `store_choice.store_billing`: `unica` → one_time, `assinatura` → recurring with period_months 1 | see the previous column | loja | commission table | mensal (assinatura) or licenca (unica) |

`ladder_unit` says which ladder of `inputs.price_ladders` the model uses (see Question 5).

If `aluguel` is in the list, ask before the interview: "Is the rental charged 1) per month 2) per year" → `period_months` 1 or 12.

If `loja_de_apps` is in the list, `store` = `advisor.store_choice.store`. If `store_choice.store` or `store_billing` is `null`, ask: "In which store? 1) google_play 2) app_store 3) microsoft_store 4) steam 5) other" and "Inside the store, one-time sale or subscription? 1) one-time 2) subscription". Do not rewrite the advisor.

## Interview

Ask the questions in the order below, one at a time, waiting for the answer before the next one. `<currency>` is `profile.currency`.

### Question 1: monthly cost

Text: "What is the monthly cost to keep the software running (server, APIs, support), in `<currency>`? Press Enter to use `<advisor.answers.monthly_recurring_cost>`."

Offer the default only if `advisor.answers.monthly_recurring_cost` is not `null`; otherwise, ask without the Enter part. Validate a number greater than or equal to 0 (0 is allowed). Save it in `monthly_recurring_cost`.

### Question 2: desired income

Text: "How much do you want to earn per month with this product, in `<currency>`? Press Enter to use `<profile.monthly_target_income>`."

Offer the default only if `profile.monthly_target_income` exists and is not `null`; otherwise, ask without the Enter part. Validate a number greater than 0. Save it in `monthly_target_income`.

### Question 3: investment to recover

Text: "How much did you invest in development and want to recover, in `<currency>`? 0 to leave it out."

Validate a number greater than or equal to 0. Save it in `development_cost_to_recover`.

### Question 4: horizon

Text: "In how many months do you want to recover the investment and evaluate the one-time sale? Press Enter for 12."

Validate an integer between 1 and 60. Enter saves 12. Save it in `recovery_horizon_months`.

### Question 5: price ladders, one per unit

Group the models to calculate by price unit (`ladder_unit`):

- `mensal`: assinatura, aluguel with `period_months = 1`, loja_de_apps with `store_billing = assinatura`
- `anual`: aluguel with `period_months = 12`
- `licenca`: licenca_perpetua, loja_de_apps with `store_billing = unica`

Each group present gets ONE ladder of its own. Never apply the ladder of one unit to a model of another unit: 1500 per month and 1500 per license are different prices. Handle the groups in the order mensal, anual, licenca.

Before the first group, ask once: "Do you want me to research prices of similar products to build the price ladders? Y/N"

If "Y", ask once: "Describe the software in one line". Then, for each group present (up to 3 times), in order:

1. Representative model of the group: if the group has more than one model, ask "Which model should the price research per `<month|year|license>` target? Type the number." with the numbered list of the models in the group. With only one model, use that one
2. Read [`reversa-pricing-research/SKILL.md`](../reversa-pricing-research/SKILL.md) (sibling folder, in the same skills directory) and execute the instructions in the current context with kind `comparables`, inputs: the description, the representative model, `profile.country`, and `profile.currency`. When the representative model is `loja_de_apps`, also pass `store` and `store_billing`, so that the research fixes the unit (assinatura: `mes`; unica: `licenca`)
3. Read the result in `<output_folder>/_pricing/research/comparables.json` right after the execution, before handling the next group: the file is unique per kind and the next execution replaces it (with a `.bak`)
4. If `available = true` and `weak = false`: ladder = unique values of `[faixa_min, faixa_mediana, faixa_max]`, sorted in ascending order; `origem = "pesquisado"`; `research_ref` = path of comparables.json. In the `anual` group, the research returns a price per month (it normalizes an annual plan by dividing by 12): multiply the three values by 12 before building the ladder and tell the user this in one line. Show the ladder with the explicit unit ("prices per `<month|year|license>`") and ask: "Do you want to add or replace any price per `<month|year|license>`? Enter keeps it." If the user adds or replaces a price, apply it and keep the origin `pesquisado`
5. If the researched ladder has fewer than 3 distinct points: "The research returned only `<n>` distinct prices per `<month|year|license>`. Type more prices in `<currency>`, separated by commas, to reach at least 3."
6. If `available = false` or `weak = true`: state the reason in one line ("research is not available in this engine" or "the research came back weak, with fewer than 2 sources") and fall back to the typed mode below for this group. `research_ref` stays `null` only if no group used a researched ladder

If "N", or if the research is unavailable or weak for the group, ask with the explicit unit, one question per group:

- mensal: "List 3 to 5 prices per month in `<currency>`, separated by commas."
- anual: "List 3 to 5 prices per year in `<currency>`, separated by commas."
- licenca: "List 3 to 5 prices per license in `<currency>`, separated by commas."

→ `origem = "digitado"` for that group.

Validation of each ladder, in both modes: 3 to 5 positive numbers, no repeats, sorted in ascending order before saving. Save in `inputs.price_ladders.<unit> = { precos, origem }`, only with the units present.

### Question 6: commission (only `loja_de_apps`)

1. Read `references/store-commissions.md` and look for the row of `store`
2. If the row exists and `store != outra`: show "Commission of `<name>`: `<commission_percent>`% (source: `<source>`, reference date `<date>`). Known exceptions: `<known tiers and exceptions>`." and use the default percentage without asking. `commission_source` = "store-commissions.md v<version> (<reference date>): <source>"
3. If `store = outra` or the row does not exist: ask "What is the store commission as a percentage?" Validate a number between 0 and 100. `commission_source = "provided by the user"`
4. 12-month rule: compare the reference date of the table with today's date as known by the session. If the session does not know today's date, ask literally: "What is today's date? Format YYYY-MM-DD." If the difference is greater than 12 months, ask: "The commission table has reference date `<date>`, more than 12 months ago. Do you want me to research the current commission on the web? Y/N". If "Y": read [`reversa-pricing-research/SKILL.md`](../reversa-pricing-research/SKILL.md) (sibling folder, in the same skills directory) and execute the instructions in the current context with kind `store_commission` and the `store`. The research returns `faixa_min`, `faixa_mediana`, and `faixa_max` as percentages. If it returns `available = true`, show the researched range: "Researched commission of `<name>`: from `<faixa_min>`% to `<faixa_max>`% (sources: `<source names>`)." and ask "Which percentage should I use? Enter uses `<faixa_max>`, the percentage without a special program." Validate a number between 0 and 100. The chosen value becomes `commission_percent` and `commission_source` = `<output_folder>/_pricing/research/store_commission.json`. If the research returns `available = false`, or the user answers "N" to the research question, keep the table default
5. Repeat the table disclaimer in one line: percentages change by region, regulation, and revenue tier; validate on the official page before deciding

## Calculation

Apply `references/breakeven-formula.md` v1.0 for each model and each price of the ladder of its group, `inputs.price_ladders[ladder_unit].precos`:

```
tax_factor = profile.tax_factor
commission = commission_percent / 100          (0 on the direct channel)
liquido(preco) = preco * (1 - commission) * (1 - tax_factor)

Recurring (subscription, rental, store with subscription):
  preco_mensal_equivalente = preco / period_months
  liquido_mensal = liquido(preco_mensal_equivalente)
  custo_mensal_total = monthly_recurring_cost + development_cost_to_recover / recovery_horizon_months
  pagantes_para_cobrir_custo = ceil(custo_mensal_total / liquido_mensal)
  pagantes_para_meta = ceil((custo_mensal_total + monthly_target_income) / liquido_mensal)

One-time sale (perpetual license, store with one-time sale):
  liquido_unidade = liquido(preco)
  custo_horizonte = monthly_recurring_cost * recovery_horizon_months + development_cost_to_recover
  meta_horizonte = monthly_target_income * recovery_horizon_months
  unidades_para_cobrir_custo = ceil(custo_horizonte / liquido_unidade)
  unidades_para_meta = ceil((custo_horizonte + meta_horizonte) / liquido_unidade)
  unidades_por_mes_para_meta = ceil(unidades_para_meta / recovery_horizon_months)
```

Rules:

1. Guard: `liquido <= 0` → row with `available = false`, `reason = "not available: the price does not cover commission and tax"`, and `null` counts
2. Round half up (commercial rounding), calculated in decimal, never in binary float. `preco_mensal_equivalente` and `liquido` with 2 decimal places before dividing; integer counts with `ceil` over the already rounded net amount. For annual rental, the order is: `preco_mensal_equivalente = preco / 12` rounded to 2 decimal places first; `liquido_mensal = liquido(preco_mensal_equivalente already rounded)`; `liquido_mensal` rounded to 2 decimal places; only then the `ceil`
3. `custo_mensal_total` and `custo_horizonte` are calculated without rounding (full decimal precision), saved that way in `inputs`, and printed with 2 decimal places in the inputs table of product.md, so that the reader can redo the math
4. Direct channel: `commission_percent = 0`, `commission_source = null`
5. `custo_mensal_total = 0` → `pagantes_para_cobrir_custo = 0`; `custo_horizonte = 0` → `unidades_para_cobrir_custo = 0`
6. In a recurring row, the `unidades_*` fields stay `null`; in a one-time sale, `pagantes_*` and `preco_mensal_equivalente` stay `null`
7. `profile.tax_factor = 0` (regime `outro`): calculate normally and include the tax-not-computed warning from the template
8. Check the results against the two examples in `breakeven-formula.md` when the inputs match

## Chat presentation

Show, per model, a table with one row per price of the ladder of its group (`ladder_unit`). Models of the same group share the ladder; models of different groups show different ladders.

Recurring:

```
Model: <plain name> (<monthly|annual>, prices per <month|year>, channel <direct|store: name>, commission <x>%)

| Price | Net per paying customer/month | Paying customers to cover cost | Paying customers for the goal |
|---:|---:|---:|---:|
| 19,90 BRL | 14,38 BRL | 21 | 369 |
```

For annual rental, add the "Monthly equivalent" column after Price.

One-time sale:

```
Model: <plain name> (one-time sale, prices per license, channel <direct|store: name>, commission <x>%)

| Price | Net per license | Licenses to cover cost (<horizon> months) | Licenses for the goal | Licenses per month |
|---:|---:|---:|---:|---:|
| 3000,00 BRL | 2550,00 BRL | 5 | 24 | 2 |
```

Unavailable rows appear as "not available: the price does not cover commission and tax".

After the table, one "reading" per model in one sentence, using the middle point of the model's ladder (index `floor((n - 1) / 2)` of the sorted ladder of `ladder_unit`):

- Recurring: "At `<price>` per `<month|year>` you need `<N>` subscribers to cover the cost and `<M>` for the goal."
- One-time sale: "At `<price>` per license you need `<N>` licenses in `<horizon>` months to cover the cost and `<M>` (`<K>` per month) for the goal."

Save the sentence in `reading_pt_br`. In the chat, use the name of the model (subscribers, renters, licenses, store buyers) instead of "paying customers" when it is clearer.

After the models, the summary table:

```
| Model | Lowest requirement (highest price) | Highest requirement (lowest price) |
|---|---|---|
| <plain name> | at <highest price>: <N> for the cost, <M> for the goal | at <lowest price>: <N> for the cost, <M> for the goal |
```

Save the content of the summary table, one sentence per model, in `summary_pt_br`.

Never point to a single price. End the presentation with: "choose the point on the ladder that you believe you can sell; the table says what each point requires". Save this guidance, plus the limits (no churn, conversion, payment fees, discounts, trial, product-specific tax, or exchange rates), in `guidance_pt_br`.

Number format in the chat and in product.md: pt-br decimal separator (19,90) and the currency code after the number. In product.json, numbers in JSON format (19.90).

## Persistence

Save `product.json` per `product-schema.json`:

```
schema_version = "1.0"
formula_version = "1.0"
created_at = <ISO 8601 UTC timestamp>
advisor_ref
profile_ref
research_ref (path of comparables.json or null)
currency
inputs = {
  monthly_recurring_cost, monthly_target_income, development_cost_to_recover,
  recovery_horizon_months, tax_factor,
  custo_mensal_total, custo_horizonte          (unrounded)
  price_ladders = { mensal?, anual?, licenca? }  (each one { precos: [3 to 5], origem: "digitado"|"pesquisado" }, only the units present)
}
models = [ {
  model, recurrence, period_months, channel, store, commission_percent, commission_source, ladder_unit,
  rows = [ { preco, preco_mensal_equivalente, liquido, pagantes_para_cobrir_custo, pagantes_para_meta,
             unidades_para_cobrir_custo, unidades_para_meta, unidades_por_mes_para_meta, available, reason } ],
  reading_pt_br
} ]
summary_pt_br
guidance_pt_br
```

`models` follows the order of `advisor.selected_models`. Validate mentally against the schema. If something is missing, ask only the corresponding question again.

Save `product.md` following `product-template.md`, with the plain names of the models, one ladder row per unit present in the inputs table, `custo_mensal_total` and `custo_horizonte` with 2 decimal places, the store exceptions note when there is a store channel, and the tax-not-computed warning when `tax_factor = 0`.

Save `<output_folder>/_pricing/product/product.json` and `product.md` whole, each in one operation, in UTF-8 without BOM.

## Mandatory disclaimer

Include in the footer of product.md:

```
This calculator shows what each price requires, not how many customers you will get. It does not model churn, conversion, or payment fees. The tax reserve comes from the profile and may not be the right regime for product sales; validate with your accountant. Store commissions change; check the official page. It is recommended to add `_reversa_sdd/_pricing/product/` to `.gitignore`.
```

## Close without changes

If the user answers "N" on the recalculation or cancels before saving:

1. Do not save anything
2. If a backup was created, restore the `.bak` back to `product.json` and `product.md`
3. Confirm: "Product kept without changes."
4. Print the Final report with the paths that exist and end with CONTINUE

## Final report

Print:

1. Absolute path of `product.json` and `product.md`, if saved
2. Path of the `.bak` files, if there was a recalculation
3. Path of `research/comparables.json` and `research/store_commission.json`, if they were used
4. Unavailable rows, if any
5. Suggested next step:
   - if `advisor.tracks.service = true` and there is an active feature with `roadmap.md` and `actions.md` (in the existing `feature-dir` indicated by `.reversa/active-requirements.json`) and `<output_folder>/_pricing/<feature>/size.json` is missing: `/reversa-pricing-size`
   - otherwise: `/reversa-pricing` to see the state of the team

End with:

> Type **CONTINUE** to proceed according to the suggestion above.

## On receiving CONTINUE

Reread the service track and the current files. If there is an eligible active feature without `size.json`, proceed with `reversa-pricing-size`; otherwise, return to `reversa-pricing`.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Execute in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
