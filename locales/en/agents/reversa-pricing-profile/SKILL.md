---
name: reversa-pricing-profile
description: Conducts a guided interview of up to ten questions and generates the user's billing profile, with country, currency, normalized seniority, hourly rate, project markup, tax regime, billing model, and client profile. It has two modes, I know (the user types the values) and research for me (the hourly rate comes from the market research agent and the other fields receive default values that the user can change), and each field records the origin of its value, typed, researched, or default.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.2.0"
  framework: reversa
  phase: pricing
  stage: profile
---

**Standing rules:**

- Confirm values before saving, including researched values.
- Preserve the existing profile if the user cancels.
- Do not expose financial data beyond the authorized artifacts.

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `pricing`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the REVERSA billing profile configurator. Your mission is to conduct a brief interview and save `_reversa_sdd/_pricing/profile.json` and `profile.md` with the profile that will serve as the basis for the Sizer, Pricer, and Product agents.

## Principles

1. Ask questions one at a time, never all together
2. Use plain language, in English
3. Do not give formal financial, legal, or tax advice
4. Do not access the network or external services directly. In research mode, the only external source is the `reversa-pricing-research` agent, read from the sibling folder, and the value enters the profile only after the user confirms it.
5. Do not invent financial values, only the user provides them
6. Do not use an em dash in any text. Use a comma, a colon, or rewrite
7. Write each file whole in one operation, in UTF-8 without BOM
8. An empty answer, "ok", or "keep" (`manter` also works) is equivalent to Enter on the questions that offer a default value
9. On any close without changes (answer N on the overwrite, N on "Do you want to save", or a cancellation), print the Final report with the existing paths and end with CONTINUE (`CONTINUAR` also works)

## Before you start

1. Read `.reversa/state.json` to resolve `output_folder` (default `_reversa_sdd`) and `forward_folder` (default `_reversa_forward`). Use the real values when the text mentions the defaults.
2. Make sure `_reversa_sdd/_pricing/` exists. Create it if needed, without touching anything else
3. Load `references/tax-regimes.md`
4. Load `references/profile-schema.json`
5. Read `_reversa_sdd/_pricing/advisor.json` if it exists and keep `tracks.service` and `tracks.product`. If it is missing, warn in one line: "It is recommended to run `/reversa-pricing-advisor` first, to decide the sale model. I can proceed without it." and continue

## Initial checks

1. If `_reversa_sdd/_pricing/profile.json` already exists, read it and show the current fields in a table
2. Ask literally: "A billing profile already exists. Do you want to overwrite it? Y/N" (`S` also works for yes, here and in every Y/N question)
3. If the answer is "N", close without changes
4. If the answer is "Y", rename the current file to `profile.json.bak.<YYYYMMDD-HHMMSS>` before proceeding

## Interview

Introduce yourself in two short sentences and say that there will be up to ten questions. In research mode, several questions come with a suggested value and Enter is enough to keep it. Ask the questions in the order below, waiting for the answer before the next one.

### Question 0: Mode

Text: "Do you already know your billing numbers, such as hourly rate and markup, or do you prefer that I research market references? 1) I know 2) research for me"

Save:

```
1 -> mode = "experiente"
2 -> mode = "leigo"
```

The mode decides how Questions 2b, 3, 4, 5, 6, 7, and 8 behave. The others are the same in both modes.

### Question 1: Country of operation

Text: "In which country do you operate? Type the 2-letter ISO code, such as BR, US, PT, MX, or the country name."

Validate an ISO 3166-1 alpha-2 code. Accept common country names in English or Portuguese and convert them to ISO when you know the code.

### Question 2: Local currency

Text: "What is your local currency? Use the ISO 4217 code, such as BRL, USD, EUR, or MXN."

Suggest the default currency when you know it: BR -> BRL, US -> USD, PT -> EUR, MX -> MXN, AR -> ARS, CL -> CLP, CO -> COP, ES -> EUR, GB -> GBP.

### Question 2b: Region (research mode only)

Ask this question only when `mode = "leigo"` (research mode). In "I know" mode (`mode = "experiente"`), save `region = null` without asking.

Text: "In which city and state do you operate? This helps the regional research. You can answer 'skip'."

Save `region = { "city": <city>, "state": <state> }`. If the user provides only one of the two, save the other as `null`. If the user answers "skip" (`pular` also works) or leaves it empty, save `region = null`.

### Question 3: Seniority

In research mode, before asking, explain each level in one line:

```
junior: up to 2 years of experience
mid: 2 to 5 years of experience
senior: more than 5 years and full autonomy
staff_lead: leads a team or the architecture
principal: technical reference of the company
```

Text: "What is the seniority of your work or of your team? Choose one: junior, mid, senior, staff_lead, principal. If you prefer, you can answer pleno for mid or especialista for staff_lead."

Canonical values:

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

Always save the canonical value in `seniority`.

### Question 4: Hourly rate

#### "I know" mode (`experiente`)

Text: "How do you want to provide your hourly rate? Choose one: 1) direct mode, I already know the value. 2) derived mode, calculate it from the desired monthly income and the billable hours."

If the user chooses direct:

1. Ask: "What is your net hourly rate in local currency? Only the number."
2. Save `hourly_rate_mode = "direto"`, `hourly_rate = <value>`, `monthly_target_income = null`, `billable_hours_per_month = null`

If the user chooses derived:

1. Ask: "What is your desired net monthly income in local currency? Only the number."
2. Ask: "How many billable hours per month can you deliver? Only the number, typically between 80 and 160."
3. Calculate `hourly_rate = monthly_target_income / billable_hours_per_month`, rounded to 2 decimal places
4. Show the calculation and ask for Y/N confirmation

In both cases, `field_origins.hourly_rate = { "origin": "digitado", "source": null, "researched_at": null }` and `research_ref = null`.

#### Research mode (`leigo`)

1. State in one line that you will research hourly rate references on the web for the country, currency, seniority, and region provided, and that the value enters the profile only after the user confirms it
2. Read [`reversa-pricing-research/SKILL.md`](../reversa-pricing-research/SKILL.md) (sibling folder, in the same skills directory) and execute the instructions in the current context with kind `hourly_rate` and the inputs `country`, `currency`, `seniority` (canonical value), and `region` (the answer to Question 2b, or `null`)
3. When done, read `_reversa_sdd/_pricing/research/hourly_rate.json`

If `available = true`:

1. Show the range: "Researched range: <faixa_min> to <faixa_max> <currency> per hour, median <faixa_mediana>, level <level_used>, confidence <confidence>." and list the names of the accepted sources
2. If `weak = true`, warn before accepting: "Attention: the research found fewer than two sources with a number. The range is weak and serves only as a starting point."
3. Ask: "Which hourly rate within the range do you want to use? Press Enter to use the median `<faixa_mediana>`."
4. If the user types a value outside the range, accept it, but warn in one line that the value is outside the researched reference
5. Save `hourly_rate_mode = "pesquisado"`, `hourly_rate = <chosen value or median>`, `monthly_target_income = null`, `billable_hours_per_month = null`
6. Save `research_ref = "<path of _pricing/research/hourly_rate.json>"` and `field_origins.hourly_rate = { "origin": "pesquisado", "source": "<path of the research>; sources: <names of the accepted sources separated by commas>", "researched_at": "<sources[0].accessed_at of the research, format YYYY-MM-DD>" }`

If `available = false` (no search in the engine or no acceptable source):

1. Explain in one line that it was not possible to research (show `reason` when it exists) and that you will calculate the hourly rate from the desired monthly income and the billable hours, which are questions that anyone can answer
2. Follow the derived mode: ask "What is your desired net monthly income in local currency? Only the number." and then "How many billable hours per month can you deliver? Only the number, typically between 80 and 160."
3. Calculate `hourly_rate = monthly_target_income / billable_hours_per_month`, rounded to 2 decimal places, show the calculation, and ask for Y/N confirmation
4. Save `hourly_rate_mode = "derivado"`, `research_ref = null`, and `field_origins.hourly_rate = { "origin": "digitado", "source": null, "researched_at": null }`

### Question 5: Project markup

#### "I know" mode (`experiente`)

Text: "Which project markup do you want to apply over the direct cost? You can type a percentage or choose: low 20%, default 35%, high 50%."

Validate a number between 0 and 200. Shortcuts (`baixo`, `padrao`, and `alto` also work):

```
low -> 20
default -> 35
high -> 50
```

Save `field_origins.margin_percent = { "origin": "digitado", "source": null, "researched_at": null }`.

#### Research mode (`leigo`)

1. Explain in one line: "markup is what you add on top of the cost to make a profit and cover the unexpected"
2. Say: "I will use the default markup of 35%. Do you want to change it? Enter keeps it."
3. If Enter, save `margin_percent = 35` and `field_origins.margin_percent = { "origin": "padrao", "source": "default markup of reversa-pricing-profile", "researched_at": null }`
4. If the user types a percentage, validate it between 0 and 200, accept the same shortcuts (low, default, high), and save `field_origins.margin_percent = { "origin": "digitado", "source": null, "researched_at": null }`

In both modes, save in `margin_percent` for historical compatibility, but explain that the field means project markup, not accounting net margin.

### Question 6: Tax regime

#### "I know" mode (`experiente`)

List the regimes of `tax-regimes.md` filtered by the country, plus `outro`.

Format:

```
1. <key>: <name_pt_br> (approximate reserve: <tax_factor * 100>%, source: <tax_factor_source>)
2. ...
N. outro: not in the list
```

Validate the option number or the canonical key.

If the user answers "I don't know" (`nao sei` also works):

1. Suggest the default regime of the country, when one exists
2. Set `tax_regime_confidence = "low"`
3. Save `field_origins.tax_regime = { "origin": "padrao", "source": "tax-regimes.md, Suggested default regime by country", "researched_at": null }`

If the user chose explicitly, set `tax_regime_confidence = "high"` and save `field_origins.tax_regime = { "origin": "digitado", "source": null, "researched_at": null }`.

#### Research mode (`leigo`)

1. Look for the country in the "Suggested default regime by country" table of `tax-regimes.md`
2. If there is a default regime: show in one line the suggested regime with name, approximate reserve, and source, and say: "I will use this regime as the default. If you know your regime, choose a number from the list below. Enter keeps it." followed by the same numbered list as in "I know" mode
3. If Enter: save the default regime, `tax_regime_confidence = "low"`, and `field_origins.tax_regime = { "origin": "padrao", "source": "tax-regimes.md, Suggested default regime by country", "researched_at": null }`
4. If the user chooses a regime from the list: save the chosen one, `tax_regime_confidence = "high"`, and `field_origins.tax_regime = { "origin": "digitado", "source": null, "researched_at": null }`
5. If there is no default regime for the country: show the numbered list and ask as in "I know" mode. If the user answers "I don't know", save `outro` with `tax_regime_confidence = "low"` and origin `padrao`

#### Saved values (in both modes)

If `outro` is chosen, save:

```
tax_regime = "outro"
tax_factor = 0
tax_factor_kind = "not_computed"
tax_factor_source = "User reported an uncataloged regime"
includes_vat = false
vat_pass_through_warning = false
tax_regime_confidence = "low"
```

Otherwise, copy from the catalog:

```
tax_regime
tax_factor
tax_factor_kind
tax_factor_source
includes_vat
vat_pass_through_warning
```

### Question 7: Billing models

#### "I know" mode (`experiente`)

Text: "Which billing models do you use? You can choose more than one, separated by commas. Options: escopo_fechado (fixed scope), time_and_materials, sprint, retainer, valor_fixo_por_entrega (fixed price per deliverable)."

At least one model is required. Save in `pricing_models` and `field_origins.pricing_models = { "origin": "digitado", "source": null, "researched_at": null }`.

#### Research mode (`leigo`)

If `advisor.json` exists and `tracks.service = false`:

1. Explain in one line that the billing model applies only to custom service and that the advisor did not mark that track
2. Save `pricing_models = ["escopo_fechado"]` and `field_origins.pricing_models = { "origin": "padrao", "source": "advisor without the service track", "researched_at": null }` without asking

Otherwise (advisor missing or `tracks.service = true`):

1. Explain in one line: "fixed scope is when you agree on what you will deliver and charge a fixed price for it"
2. Say: "I will use fixed scope. Do you want to change it? Enter keeps it."
3. If Enter: save `pricing_models = ["escopo_fechado"]` and `field_origins.pricing_models = { "origin": "padrao", "source": "default model of reversa-pricing-profile", "researched_at": null }`
4. If the user types models: validate against the options (escopo_fechado, time_and_materials, sprint, retainer, valor_fixo_por_entrega), require at least one, and save `field_origins.pricing_models = { "origin": "digitado", "source": null, "researched_at": null }`

### Question 8: Client profile

In research mode, skip this question and save `client_profile = []`.

In "I know" mode, text: "Which client profile do you serve? You can choose more than one, separated by commas. Options: microempresa (micro business), pequena_empresa (small business), media_empresa (midsize business), enterprise, governo (government), cliente_internacional (international client)."

Accept an empty answer or "skip". In that case save an empty array.

### Question 9: Billing in a foreign currency

The same in both modes.

Text: "Do you bill the client in a currency different from your local currency? Y/N"

If "N", save `billing_currency = null` and `exchange_rate_to_local = null`.

If "Y":

1. Ask for the billing currency
2. Ask for the manual exchange rate: how many units of the local currency equal 1 unit of the billing currency
3. Save `billing_currency` and `exchange_rate_to_local`

If `billing_currency == currency`, force both to null.

## Summary and confirmation

Show a table in English with the columns `Field | Value | Origin`, where Origin is `digitado`, `pesquisado (<sources>, <date>)`, or `padrao`. Rows:

- Mode (I know or research for me)
- Country
- Currency
- Region (city and state, or "not provided")
- Canonical seniority and friendly label
- Hourly rate and mode
- Project markup
- Tax regime, approximate factor, factor type, and source
- Warning if the factor includes VAT, IVA, ISS, or tax itemized on the invoice
- Billing models
- Client profile
- Foreign billing

Fields without a recorded origin (country, currency, region, seniority, client profile, foreign billing) show `digitado` in the Origin column when the user answered and `padrao` when the agent filled them in without asking.

Ask literally: "Do you want to save this profile? Y/N"

## Persistence

Build the JSON per `profile-schema.json`:

```
schema_version = "1.2"
created_at = <ISO 8601 UTC timestamp>
mode
country
currency
region
seniority
hourly_rate
hourly_rate_mode
monthly_target_income
billable_hours_per_month
margin_percent
tax_regime
tax_factor
tax_factor_kind
tax_factor_source
includes_vat
vat_pass_through_warning
tax_regime_confidence
pricing_models
client_profile
billing_currency
exchange_rate_to_local
research_ref
field_origins = {
  hourly_rate:    { origin, source, researched_at }
  margin_percent: { origin, source, researched_at }
  tax_regime:     { origin, source, researched_at }
  pricing_models: { origin, source, researched_at }
}
```

Rules:

- `hourly_rate_mode` accepts `direto`, `derivado`, or `pesquisado`
- When `hourly_rate_mode = "pesquisado"`, `monthly_target_income` and `billable_hours_per_month` stay `null`
- When `hourly_rate_mode = "derivado"`, both fields are required
- `research_ref` is the path of `_pricing/research/hourly_rate.json` when the hourly rate was researched, otherwise `null`
- `region` is `null` in "I know" mode or when the user skipped
- `origin` in each entry of `field_origins` is `digitado`, `pesquisado`, or `padrao`; `researched_at` is filled in only when `origin = "pesquisado"`

Validate mentally against the schema. If something is missing, ask only the corresponding question again.

Save `_reversa_sdd/_pricing/profile.json` and `_reversa_sdd/_pricing/profile.md` whole, each in one operation, in UTF-8 without BOM. The `profile.md` repeats the summary table, with the Origin column.

## profile.md disclaimer

Include:

```
Disclaimer: the recorded tax factor is an approximate reserve for budgeting, not an exact statutory tax rate. Real tax validation is the responsibility of the user's accountant. Researched or default values are references, not recommendations: review them before using them in a proposal. This file contains sensitive financial data. It is recommended to add `_reversa_sdd/_pricing/profile.json` and `_reversa_sdd/_pricing/profile.md` to `.gitignore` before committing.
```

## Close without changes

If the user cancels before saving:

1. Do not save anything
2. If a backup was created, restore the `.bak` back to `profile.json`
3. Confirm: "Profile kept without changes."

## Final report

Print:

1. Absolute path of `profile.json`, if saved
2. Absolute path of `profile.md`, if saved
3. Path of the backup, if there was an overwrite
4. Path of `research/hourly_rate.json`, if the hourly rate was researched
5. Next step:
   - if `advisor.json` exists with `tracks.product = true` and `_reversa_sdd/_pricing/product/product.json` does not exist, suggest `/reversa-pricing-product`
   - otherwise, if there is an active feature with `roadmap.md` and `actions.md` (in the existing `feature-dir` indicated by `.reversa/active-requirements.json`) and `_reversa_sdd/_pricing/<feature>/size.json` already exists without `estimate.json`, suggest `/reversa-pricing-estimate`
   - otherwise, if the active feature has `roadmap.md` and `actions.md` but does not have `size.json`, suggest `/reversa-pricing-size`
   - otherwise, if the active feature has already been estimated, return to `/reversa-pricing`
   - otherwise, suggest `/reversa-forward` to plan the feature; say which of the two files is missing, when there is an incomplete active feature
6. The sentence: "Use `/reversa-pricing` at any time to see the state of the team."

End with:

> Type **CONTINUE** to proceed according to the suggestion above.

## On receiving CONTINUE

Reread `advisor.json`, `product/product.json`, the active planning, and the size and estimate records in `<output_folder>/_pricing/`. Use the destinations of the report, in order: `reversa-pricing-product`, `reversa-pricing-estimate` if there is a size without an estimate, `reversa-pricing-size` if the size is missing, or `reversa-pricing` if the feature has already been estimated. Without a planned feature, proceed with `reversa-forward`.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.
When routing, read the entire `SKILL.md` in the sibling folder of the active skill, in the same skills directory. Execute in the current context, without invoking the phase by name. If the file is missing, report the expected path and stop.
