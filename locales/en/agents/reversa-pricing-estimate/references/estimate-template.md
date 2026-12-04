# estimate.md template

This is the Markdown template that the `reversa-pricing-estimate` agent uses to generate `_reversa_sdd/_pricing/<feature>/estimate.md`. Replace all `<placeholders>` with the real values. Keep the structure fixed.

```markdown
# Price Estimate

**Feature:** `<feature_dir_relative>`
**Generated at:** <created_at_local_readable>
**Calculation versions:** Effort v<effort_formula_version>, Value v<value_formula_version>, Market v<market_table_version>

**Prerequisites consumed:**
- Profile: `<output_folder>/_pricing/profile.json`
- Size: `<output_folder>/_pricing/<feature>/size.json` (class `<complexity_class>`, auxiliary score `<size_score>`)

## Overview

| Scenario | Range | Comment |
|---|---|---|
| **Effort** | <effort_str> | <horas_min> to <horas_max>h, cost + tax + markup |
| **Value** | <value_str> | 10% to 30% of the declared annual value |
| **Market Range** | <market_str> | hourly rate sourced by country and seniority |

## Effort scenario

**What it is:** price calculated from likely hours, hourly rate, approximate tax reserve, and project markup. It is the defensible floor so that you do not subsidize the client.

**When to use:** always as a sanity check. Charging below Effort means taking a loss or cutting the project profit too much.

| Item | Value |
|---|---|
| Complexity class | <complexity_class> |
| Seniority | <seniority> |
| Seniority factor | <seniority_factor> |
| Estimated hours | <horas_min> to <horas_max> h |
| Midpoint | <horas_estimadas> h |
| Hourly rate | <hourly_rate> <currency>/h |
| Direct cost | <custo_direto_min> to <custo_direto_max> <currency> |
| Approximate tax reserve | <imposto_aproximado_min> to <imposto_aproximado_max> <currency> |
| Project markup (<margin_percent>%) | <markup_aplicado_min> to <markup_aplicado_max> <currency> |
| **Effort Range** | **<preco_minimo> to <preco_maximo> <currency>** |
| Midpoint | <preco_total> <currency> |

<vat_warning_if_applicable>
<billing_currency_block_if_applicable>

## Value scenario

**What it is:** price based on a share of the annual economic value that the feature generates or protects for the client. Reversa uses a capture of 10% to 30% of the declared annual value.

**When to use:** when the client can declare a return, savings, or a cost of not doing it.

<if value.available>

| Item | Value |
|---|---|
| Declared monthly return | <monthly_return_declared> <currency> |
| Users impacted | <users_impacted> |
| Cost of not doing it | <cost_of_not_doing> <currency> |
| Annual value used | <annual_value> <currency> |
| Capture applied | 10% to 30% |
| Recommended price | <preco_recomendado> <currency> |
| **Value Range** | **<preco_minimo> to <preco_maximo> <currency>** |
| Approximate payback | <payback_str> |

<billing_currency_block_if_applicable>

<if NOT value.available>

> **Value scenario not available:** <unavailable_reason>

</if>

## Market Range scenario

**What it is:** range derived from an hourly benchmark by country and seniority, multiplied by the same hour range as the Effort scenario.

**When to use:** as an external reference. v2 does not multiply by client profile because there is no reliable public dataset for that.

<if market.available>

| Item | Value |
|---|---|
| Country / Seniority | <country_name> / <seniority> |
| Model / Client profile | <pricing_model> / <client_profile> |
| Complexity | <complexity_class> |
| Market hourly rate | <market_hourly_min> to <market_hourly_max> <currency>/h |
| Source type | <source_kind> |
| Reference year | <source_year> |
| Sources | <sources> |
| **Market Range** | **<preco_minimo_mercado> to <preco_maximo_mercado> <currency>** |

<if fallback applied>

> Fallback applied: <reason>

</if>

<billing_currency_block_if_applicable>

<if NOT market.available>

> **Market scenario not available:** <unavailable_reason>

</if>

## Input confidence

<section generated only with profile.schema_version == "1.2"; with profile 1.1, omit the whole section>

<if there is an origin other than digitado, one line per field, in this literal format>

- `<field>`: `<origin>` (`<source or "not provided">`, `<researched_at or "not provided">`)

Researched or default values reduce the confidence of this estimate. Review the hourly rate, markup, and tax regime before sending a proposal.

<if all the fields are digitado>

All profile inputs were provided by you.

</if>

## How to choose among the three

<guidance_based_on_the_scenarios>

General heuristic:

1. Client without a clear return: use Effort as the floor and Market as the external reference
2. Client with a high and clear return: prefer Value, with Effort only as the minimum floor
3. Effort above Market: review the profile, the size, or the client fit
4. Market above Effort: there is room to raise the markup or improve the proposal

## Disclaimer

The numbers in this estimate are approximations for budget guidance, not a guarantee of closing the sale. The tax factor is an approximate reserve, not an exact statutory tax rate. Real tax validation is the responsibility of the user's accountant. The market range is static and based on the sources documented in `market-benchmarks.md`. The return declared by the client in the Value scenario is raw input, not validated. It is recommended to add `_reversa_sdd/_pricing/<feature>/estimate.{md,json}` to `.gitignore` before committing.
```

## Billing currency

When `profile.billing_currency` is filled in, each scenario gets an extra row:

```markdown
| In <billing_currency> | <valor_billing> <billing_currency> (exchange rate: 1 <billing_currency> = <exchange_rate_to_local> <currency>) |
```

## Short comments

| Scenario | Short comment |
|---|---|
| Effort | `<horas_min> to <horas_max>h, cost + tax + markup` |
| Value | `10% to 30% of the declared annual value` or `Not available` |
| Market | `hourly rate sourced by country and seniority` or `Not available` |
