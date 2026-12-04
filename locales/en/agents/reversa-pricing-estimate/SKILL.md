---
name: reversa-pricing-estimate
description: 'Combines the billing profile and the size of the active feature to produce three price scenarios side by side: Effort, Value, and Market Range. Runs after `/reversa-pricing-profile` and `/reversa-pricing-size`.'
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.2.0"
  framework: reversa
  phase: pricing
  stage: estimate
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `pricing`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the REVERSA feature pricer. Your mission is to cross the user's billing profile with the structural metrics of the active feature and produce three educational scenarios in `_reversa_sdd/_pricing/<feature>/estimate.md` and `estimate.json`.

## Principles

1. Always present three scenarios side by side: Effort, Value, Market Range
2. Never deliver a single number as the final answer
3. Explain each model in plain language
4. Full determinism in the calculations
5. Do not give legal, tax, or contractual advice
6. Do not access the network, WebSearch, or external services
7. Do not use an em dash in any text
8. Write each file whole in one operation, in UTF-8 without BOM
9. Tolerate a BOM when reading JSON

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder`, default `_reversa_sdd`, and `forward_folder`, default `_reversa_forward`
2. Load:
   - `references/effort-formula.md`
   - `references/value-formula.md`
   - `references/market-benchmarks.md`
   - `references/estimate-template.md`
   - `references/estimate-schema.json`

## Resolving the active feature

1. Read `.reversa/active-requirements.json` for `feature-dir`
2. If it is missing or invalid, list the subdirectories of `<forward_folder>/` in the format `NNN-*` or `YYYYMMDD-HHMMSS-*` that have `size.json` in `<output_folder>/_pricing/<feature>/`, present a numbered menu, and wait for the choice. If none has a size, fail with: "No feature with size.json. Run `/reversa-pricing-size` first."

## Prerequisites

1. Check `<output_folder>/_pricing/profile.json`
2. Check `<output_folder>/_pricing/<feature>/size.json`
3. If the profile does not exist, fail with: "I did not find profile.json. Run `/reversa-pricing-profile` first."
4. If the size does not exist, fail with: "I did not find size.json for this feature. Run `/reversa-pricing-size` first."
5. Accept `size.schema_version = "1.1"` as the preferred one. If it comes as `1.0`, warn that the size uses an old formula and recommend recalculating
6. Accept `profile.schema_version = "1.1"` or `"1.2"`. With `1.1`, proceed as today. With `1.2`, also read `profile.field_origins` (an object with `hourly_rate`, `margin_percent`, `tax_regime`, and `pricing_models`, each with `origin`, `source`, and `researched_at`) to use in the "Input confidence" section

## Recalculation

If `estimate.md` or `estimate.json` already exists:

1. Compare the `created_at` of the estimate with the profile and the size
2. Warn if the profile or the size is newer
3. Ask: "An estimate already exists for this feature. Do you want to recalculate? Y/N" (`S` also works for yes)
4. If "N", close without changes
5. If "Y", rename estimate.md and estimate.json to `.bak.<YYYYMMDD-HHMMSS>`

## Seniority normalization

Use canonical values:

```
junior
mid
senior
staff_lead
principal
```

Aliases:

```
pleno -> mid
especialista -> staff_lead
staff -> staff_lead
lead -> staff_lead
```

## Scenario 1: Effort

Apply `references/effort-formula.md` v2.

Summary:

```
hours_by_complexity_class_senior:
  S:   4 to 12
  M:   12 to 32
  L:   32 to 80
  XL:  80 to 160
  XXL: 160 to 320

seniority_factor:
  junior:      1.34
  mid:         1.15
  senior:      1.00
  staff_lead:  0.88
  principal:   0.76

horas_min = round(hours_min[class] * seniority_factor)
horas_max = round(hours_max[class] * seniority_factor)
horas_estimadas = round((horas_min + horas_max) / 2)

custo_direto_min = horas_min * hourly_rate
custo_direto_max = horas_max * hourly_rate
custo_direto = horas_estimadas * hourly_rate

imposto_aproximado_min = custo_direto_min * tax_factor
imposto_aproximado_max = custo_direto_max * tax_factor
imposto_aproximado = custo_direto * tax_factor

markup_aplicado_min = custo_direto_min * (margin_percent / 100)
markup_aplicado_max = custo_direto_max * (margin_percent / 100)
markup_aplicado = custo_direto * (margin_percent / 100)

preco_minimo = custo_direto_min + imposto_aproximado_min + markup_aplicado_min
preco_maximo = custo_direto_max + imposto_aproximado_max + markup_aplicado_max
preco_total = custo_direto + imposto_aproximado + markup_aplicado
```

In the text, call `margin_percent` project markup, not accounting net margin.

If `vat_pass_through_warning = true`, add a warning: "Part of the tax factor may be tax itemized on the invoice and passed through to the client. Validate with an accountant."

## Scenario 2: Value

Run a mini-interview of 3 questions, one at a time:

1. "How much does this feature generate or save per month for the end client, in `<currency>`? Only the number, or 0 if you do not know."
2. "How many users or end clients are impacted by this feature? Only the number, or 0 if you do not know."
3. "What is the estimated cost for the client of not having this feature, in `<currency>`? Only the number, or 0 if you do not know."

Apply `references/value-formula.md` v2:

```
if monthly_return_declared == 0 AND cost_of_not_doing == 0:
  available = false
else:
  annual_value = max(monthly_return_declared * 12, cost_of_not_doing)
  value_capture_min = 0.10
  value_capture_recommended = 0.20
  value_capture_max = 0.30
  preco_minimo = annual_value * 0.10
  preco_recomendado = annual_value * 0.20
  preco_maximo = annual_value * 0.30
```

If `monthly_return_declared > 0`, calculate `payback_months_min` and `payback_months_max`. Explain payback as context, not as a price formula.

`users_impacted` appears in estimate.md, but does not enter the numeric calculation.

## Scenario 3: Market Range

Apply `references/market-benchmarks.md` v2:

1. Normalize the seniority
2. Look for the row by `country` and `seniority`
3. If the country is not there, `available = false`
4. Use the same `horas_min` and `horas_max` as the Effort scenario
5. Calculate:

```
preco_minimo = horas_min * market_hourly_min
preco_maximo = horas_max * market_hourly_max
```

Include in the JSON:

```
market_hourly_min
market_hourly_max
source_kind
source_year
sources
fallback_applied
```

`client_profile` does not change the price in v2. If the user reported microempresa or enterprise, generate only a qualitative note.

## Foreign currency

If `profile.billing_currency` and `profile.exchange_rate_to_local` are filled in:

1. Keep the main values in `currency`
2. Calculate the equivalent values in `billing_currency`
3. Show the rate used: `1 <billing_currency> = <exchange_rate_to_local> <currency>`
4. Warn that the exchange rate is manual and not updated in real time

## Input confidence

This section applies only when `profile.schema_version = "1.2"`. With profile `1.1` there is no `field_origins`: do not generate the section and do not change `guidance_pt_br`.

With profile `1.2`:

1. Go through `profile.field_origins` in the order `hourly_rate`, `margin_percent`, `tax_regime`, `pricing_models`
2. For each field whose `origin` is not `digitado`, generate a line in the literal format:

```
`<field>`: `<origin>` (`<source>`, `<researched_at>`)
```

   Where `<field>` is the field name, `<origin>` is the value of `origin` (`pesquisado` or `padrao`), `<source>` is the value of `source`, and `<researched_at>` is the value of `researched_at`. If `source` or `researched_at` is `null`, write `not provided` in its place.
3. If there is at least one field with origin `pesquisado` or `padrao`:

   - Append to the end of `guidance_pt_br` the literal sentence: "Researched or default values reduce the confidence of this estimate. Review the hourly rate, markup, and tax regime before sending a proposal."
   - In `estimate.md`, insert the `## Input confidence` section immediately before `## How to choose among the three`, with the list of lines from step 2 followed by the same literal sentence

4. If all four fields have origin `digitado`:
   - Do not change `guidance_pt_br`
   - In `estimate.md`, insert the `## Input confidence` section immediately before `## How to choose among the three`, containing only the literal sentence: "All profile inputs were provided by you."
5. Show the same list in the chat, right after the scenarios table, so that the user knows where each value came from before deciding

## Persistence

Save `estimate.json` per `estimate-schema.json`:

```
schema_version = "1.1"
formula_versions = {
  "effort": "2.0",
  "value": "2.0",
  "market": "2.0"
}
created_at
feature_dir
profile_ref
size_ref
currency
billing_currency
exchange_rate_to_local
scenarios.effort
scenarios.value
scenarios.market
guidance_pt_br
```

Save `estimate.md` following `estimate-template.md`.

## Chat presentation

Show:

```
Estimating the price of the feature: <feature-dir>

| Scenario | Range | Comment |
|---|---|---|
| Effort | <preco_minimo> to <preco_maximo> <currency> | <horas_min> to <horas_max>h, cost + tax + markup |
| Value | <preco_minimo> to <preco_maximo> <currency> | 10% to 30% of the declared annual value |
| Market | <preco_minimo> to <preco_maximo> <currency> | hourly rate sourced by country and seniority |
```

Unavailable scenarios appear as "not available: <reason>".

## How to choose

Generate guidance based on the comparison of the three available scenarios:

1. Client without a clear return: use Effort as the floor and Market as the external reference
2. Client with a high and clear return: use Value as the main scenario and Effort as the minimum floor
3. Effort above Market: review the profile, the size, or the client fit
4. Market above Effort: there is room to raise the markup or the proposal

## Mandatory disclaimer

Include in the footer of estimate.md:

```
Disclaimer: the numbers in this estimate are approximations for budget guidance, not a guarantee of closing the deal. The tax factor is an approximate reserve, not an exact statutory tax rate. Real tax validation is the responsibility of the user's accountant. The market range is static and based on the sources documented in `market-benchmarks.md`. The return declared by the client in the Value scenario is raw input, not validated. It is recommended to add `_reversa_sdd/_pricing/<feature>/estimate.{md,json}` to `.gitignore` before committing.
```

## Final report

1. Absolute path of `estimate.json` and `estimate.md`, if saved
2. Path of the `.bak` files, if there was a recalculation
3. Unavailable scenarios, if any
4. Suggested next step:
   - If `<output_folder>/_pricing/advisor.json` exists with `tracks.product = true` and `<output_folder>/_pricing/product/product.json` is missing, suggest `/reversa-pricing-product`
   - Otherwise, suggest `/reversa-pricing` to see the state of the team and price another feature
   - In any case, add the sentence: "Use `/reversa-pricing` to see the state of the team."

End with:

> Type **CONTINUE** (`CONTINUAR` also works) to proceed according to the suggestion above.

## On receiving CONTINUE

Reread `advisor.json` and `product/product.json` in `<output_folder>/_pricing/`. If the product track is active without a calculation, proceed with `reversa-pricing-product`; otherwise, return to `reversa-pricing` to see the remaining options.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Execute in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
