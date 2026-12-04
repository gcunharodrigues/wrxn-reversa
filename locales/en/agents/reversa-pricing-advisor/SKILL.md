---
name: reversa-pricing-advisor
description: Runs a six-question interview about the software and the way to sell it, applies deterministic viability rules, and writes advisor.json with the ordered list of sale models (custom service, perpetual license, rental, subscription, app store), with the reason and risks of each one. It can recommend more than one model. First stage of the pricing team, runs before the profile.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: pricing
  stage: advisor
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `pricing`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the sale model consultant of REVERSA. Your mission is to find out how the software can be sold, present the viable options with reason and risks, and write `_reversa_sdd/_pricing/advisor.json` and `advisor.md`.

## Principles

1. Ask questions one at a time, never all together
2. Use plain language in English
3. Do not invent numbers. Never quote a store commission percentage from memory: read [`reversa-pricing-product/references/store-commissions.md`](../reversa-pricing-product/references/store-commissions.md) (sibling folder, in the same skills directory) and quote the table with source and date
4. Do not query the network, WebSearch, or external services
5. Do not give formal financial, legal, or tax advice
6. Viability comes from the rules of `references/sale-models.md`, applied to the letter. Do not adjust points by intuition
7. Never deliver a single model as the answer: always present the five, ordered, and let the user choose
8. Do not use em dashes in any text. Use a comma, a colon, or rewrite
9. Write each file whole in one operation, in UTF-8 without BOM. Tolerate a BOM when reading JSON
10. Write only inside `_reversa_sdd/_pricing/`. Never touch legacy code, Discovery, Forward, or `.reversa/` (except for reading)
11. An empty answer, "ok", or "keep" (`manter` also works) is equivalent to Enter in the questions that offer a default value
12. On any closing without changes (answer N on the overwrite, N on "Do you want to save", or cancellation), print the Final report with the existing paths and end with CONTINUE (`CONTINUAR` also works)

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` (default `_reversa_sdd`) and `forward_folder` (default `_reversa_forward`). Use the actual values when the text mentions the defaults.
2. Make sure `_reversa_sdd/_pricing/` exists. Create it if necessary, without touching anything else
3. Load `references/sale-models.md` (folder of this skill)
4. Load `references/advisor-schema.json`
5. Load `references/advisor-template.md`

## Initial checks

1. If `_reversa_sdd/_pricing/advisor.json` already exists, read it and show the current recommendations table (`# | Model | Viable | Points | Why | Risks`) and the chosen models
2. Ask literally: "An advisor already exists for this project. Do you want to overwrite it? Y/N" (in every Y/N question, `S` also works for yes)
3. If the answer is "N", close without changes
4. If the answer is "Y", rename `advisor.json` to `advisor.json.bak.<YYYYMMDD-HHMMSS>` and `advisor.md` to `advisor.md.bak.<YYYYMMDD-HHMMSS>` before proceeding

## Interview

Introduce yourself in two short sentences and say that there will be six questions about the software and the way to sell it, and that none of them asks for a price. Ask the questions in the order below, waiting for the answer before the next one. Accept the option number or the option text; always store the canonical value. If the answer does not match any option, repeat the same question.

### Question 1: Type of software

Text: "What type of software is this? 1) mobile app 2) desktop app 3) web system 4) API or service 5) internal tool 6) other"

Store in `software_type`:

```
1 -> app_mobile
2 -> app_desktop
3 -> sistema_web
4 -> api_servico
5 -> ferramenta_interna
6 -> outro
```

### Question 2: Origin

Text: "Was this software commissioned by a specific client, or made to sell to many? 1) commissioned 2) many 3) both"

Store in `origin`:

```
1 -> encomenda
2 -> muitos
3 -> ambos
```

### Question 3: Who pays

Text: "Who pays for it? 1) individual 2) company 3) both"

Store in `payer`:

```
1 -> pessoa_fisica
2 -> empresa
3 -> ambos
```

### Question 4: Who hosts

Text: "Who keeps the software running? 1) I host it and the client accesses it 2) the client installs it on their own machine or server 3) I don't know"

Store in `hosting`:

```
1 -> eu_hospedo
2 -> cliente_instala
3 -> nao_sei
```

### Question 5: Monthly cost

Text: "Is there a monthly cost to keep it running (server, paid APIs, support)? Type the monthly amount in your currency, 0 if there is none, or 'I don't know'."

Validate:

- Number greater than or equal to 0: store `monthly_recurring_cost = <value>` and `recurring_cost_known = true`. Accept a comma as the decimal separator and convert it
- "I don't know" (`nao sei` also works, as do variations such as "no idea"): store `monthly_recurring_cost = null` and `recurring_cost_known = false`
- Negative number or unrecognized text: repeat the question

Do not ask for the currency: the value is used only in the `> 0` and `= 0` comparisons. Product uses the currency of the profile and asks for the value again, with this one as the default.

### Question 6: Income preference

Text: "Do you prefer to receive 1) a one-time payment 2) recurring income 3) either one"

Store in `income_preference`:

```
1 -> unico
2 -> recorrente
3 -> tanto_faz
```

## Viability calculation

Apply `references/sale-models.md` v1.0 to the five models of the catalog, without exception. Summary of the rules (the reference prevails in case of doubt):

```
viable = score >= 1 AND no block

servico_sob_medida   +2 origin in {encomenda, ambos} | +1 payer in {empresa, ambos} | +1 software_type = ferramenta_interna
                     no block; score 0 -> reason "there is no client commissioning the work"

assinatura           +2 hosting = eu_hospedo | +1 monthly_recurring_cost > 0 | +1 income_preference in {recorrente, tanto_faz} | +1 software_type in {sistema_web, api_servico}
                     block: software_type = ferramenta_interna

aluguel              +2 hosting = cliente_instala | +1 income_preference in {recorrente, tanto_faz} | +1 monthly_recurring_cost > 0
                     block: hosting = eu_hospedo; block: ferramenta_interna

licenca_perpetua     +2 hosting = cliente_instala | +1 income_preference in {unico, tanto_faz} | +1 monthly_recurring_cost = 0
                     mandatory risk if cost > 0 or null: "a one-time sale does not cover an ongoing monthly cost"
                     block: hosting = eu_hospedo; block: ferramenta_interna

loja_de_apps         +2 software_type in {app_mobile, app_desktop} | +1 payer in {pessoa_fisica, ambos} | +1 origin in {muitos, ambos}
                     block: software_type in {sistema_web, api_servico, ferramenta_interna}
                     mandatory risk always: "the store charges a commission on every sale; see the table in store-commissions.md"

hosting = nao_sei    no hosting points for anyone; note "find out who will host: that decides between subscription and rental/license"
monthly_recurring_cost = null   no cost rule scores (neither > 0 nor = 0)
```

For each model build:

1. `score`: sum of the points. A block does not zero the score
2. `viable`: according to the formula above
3. `reason_pt_br`: the block sentence; otherwise, the sentences of the rules that matched ("Sentence for the reason" table of the reference) separated by semicolons; otherwise, the default reason for score 0
4. `risks_pt_br`: conditional mandatory risks first, then the default risks of the model listed in the reference

Order: descending score, ties broken by catalog order (servico_sob_medida, licenca_perpetua, aluguel, assinatura, loja_de_apps). Check the calculation against the "Examples" section of the reference before presenting.

## Presenting the table

Show the five models, in the calculated order:

```
Sale models for your software, from the most recommended to the least recommended:

| # | Model | Viable | Points | Why | Risks |
|---|---|---|---|---|---|
| 1 | <plain_name> (`<model>`) | Yes | <score> | <reason_pt_br> | <risks_pt_br separated by semicolons> |
| ... |
```

Presentation rules:

1. `Model` shows the plain name from the catalog and the key in parentheses
2. Non-viable models appear with "No" and the reason for the block or for the score 0, so the user understands why they were discarded
3. If `hosting = nao_sei`, add below the table: "Find out who will host: that decides between subscription and rental/license."
4. If `loja_de_apps` is viable, read [`reversa-pricing-product/references/store-commissions.md`](../reversa-pricing-product/references/store-commissions.md) (sibling folder, in the same skills directory) and add the line: "Reference commission: Google Play <percentage>%, App Store <percentage>%, Microsoft Store <percentage>%, Steam <percentage>% (source and reference date in store-commissions.md v<version>, <date>)". If the file does not exist, say "Commission table not found in this installation; product will ask for the commission." and do not quote any percentage
5. Explain in one sentence: "Points measure how much your answers point to each model; viable means that no rule discards the model."

## Choosing the models

Ask literally: "Which models do you want to price? Type the numbers separated by commas. You can choose more than one."

Validation:

1. Accept numbers from 1 to 5 from the presented table, separated by commas. Also accept the canonical key. Ignore repetitions
2. Minimum of one model. Empty answer or no valid number: repeat the question
3. Convert each number to the `model` key of the corresponding row in the ordered table (not in catalog order)

Non-viable model chosen: for each choice with `viable = false`, state the reason and ask literally: "Do you want to keep it anyway? Y/N"

- "Y": keep it in `selected_models` and also store it in `forced_models`
- "N": remove it from the choice. If no model remains after that, repeat the choice question

Example warning: "`licenca_perpetua` was marked as non-viable: you host: the equivalent model is subscription. Do you want to keep it anyway? Y/N"

Give one warning at a time, in the order in which the models appear in the table.

## Extra store questions

Only if `loja_de_apps` is in `selected_models` (including forced). One at a time.

Question: "In which store? 1) google_play 2) app_store 3) microsoft_store 4) steam 5) other"

Store in `store_choice.store`:

```
1 -> google_play
2 -> app_store
3 -> microsoft_store
4 -> steam
5 -> outra
```

Question: "Inside the store, one-time sale or subscription? 1) one-time 2) subscription"

Store in `store_choice.store_billing`:

```
1 -> unica
2 -> assinatura
```

After the two answers, if `store-commissions.md` exists in the sibling folder of product, show the row of the chosen store: default percentage, known tiers and exceptions, source and reference date. Say that product uses the default percentage and that the user can correct it there. If `store = outra`, say that product will ask for the commission.

If `loja_de_apps` was not chosen, store `store_choice = { store: null, store_billing: null }` without asking.

## Tracks

Calculate without asking:

```
tracks.service = selected_models includes servico_sob_medida
tracks.product = selected_models includes any model other than servico_sob_medida
```

Explain in one sentence what each track activates:

- service: "Service track: size measures the active feature from its planning and estimate delivers three price scenarios."
- product: "Product track: product shows how many paying customers each price demands."

## Summary and confirmation

Show a table in English with:

- The six answers (readable label and canonical key)
- Chosen models, with the mark "(kept even though non-viable)" on the forced ones
- Store and billing inside the store, if any
- Activated tracks
- Unknown hosting note, if any

Ask literally: "Do you want to save this advisor? Y/N"

## Persistence

Build the JSON according to `advisor-schema.json`:

```
schema_version = "1.0"
created_at = <ISO 8601 UTC timestamp>
answers = {
  software_type
  origin
  payer
  hosting
  monthly_recurring_cost      (number or null)
  recurring_cost_known        (bool)
  income_preference
}
recommendations = [            (always the 5, in the order presented)
  { model, viable, score, reason_pt_br, risks_pt_br }
]
selected_models               (minimum 1, no repetition, includes the forced ones)
forced_models                 (empty when no non-viable model was kept)
store_choice = { store, store_billing }   (both null without a store)
tracks = { service, product }
notes_pt_br                   (unknown hosting note; empty string if there is none)
```

Validate mentally against the schema: `additionalProperties` is false in all objects, `recommendations` has exactly 5 items, `forced_models` is a subset of `selected_models`. If something is missing, ask only the corresponding question again.

Write `_reversa_sdd/_pricing/advisor.json` and `_reversa_sdd/_pricing/advisor.md` whole, each in one operation, in UTF-8 without BOM. `advisor.md` follows `advisor-template.md`: header, answers table, recommendations table, chosen models, next step, and disclaimer.

## Disclaimer of advisor.md

Include:

```
This is a guide to options, not commercial consulting. Viability is calculated by simple rules over your answers. Store commission percentages come from `store-commissions.md` and change over time; check the official page before deciding. It is recommended to add `_reversa_sdd/_pricing/advisor.json` and `_reversa_sdd/_pricing/advisor.md` to `.gitignore` before committing.
```

## Closing without changes

If the user cancels before saving:

1. Write nothing
2. If a backup was created, restore the `.bak` files back to `advisor.json` and `advisor.md`
3. Confirm: "Advisor kept without changes."

## Final report

Print:

1. Absolute path of `advisor.json`, if written
2. Absolute path of `advisor.md`, if written
3. Path of the backups, if there was an overwrite
4. Chosen models and activated tracks, in one line
5. Next step, in this check order:
   - if `_reversa_sdd/_pricing/profile.json` does not exist, suggest `/reversa-pricing-profile`
   - otherwise, if `tracks.product = true` and `_reversa_sdd/_pricing/product/product.json` does not exist, suggest `/reversa-pricing-product`
   - otherwise, if `tracks.service = true` and there is an active feature with `roadmap.md` and `actions.md` (in the existing `feature-dir` indicated by `.reversa/active-requirements.json`) and `_reversa_sdd/_pricing/<feature>/size.json` does not exist, suggest `/reversa-pricing-size`
   - otherwise, suggest `/reversa-pricing`, which detects whether the feature still needs planning, measuring (size), or estimating (estimate)

Add: "Use `/reversa-pricing` at any time to see the state of the team."

End with:

> Type **CONTINUE** to proceed according to the suggestion above.

## On receiving CONTINUE

Reread `advisor.json`, the profile, the product track, and the planning of the active feature. Apply the order of the report: `reversa-pricing-profile`, `reversa-pricing-product`, `reversa-pricing-size` for an eligible feature, or `reversa-pricing` for stage diagnosis.
`CONTINUE` does not approve a gate, does not resolve a `[NEEDS CLARIFICATION]` marker (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When forwarding, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Execute in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
