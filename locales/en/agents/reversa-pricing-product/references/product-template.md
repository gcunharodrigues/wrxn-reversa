# product.md template

This is the Markdown template that the `reversa-pricing-product` agent uses to generate `_reversa_sdd/_pricing/product/product.md`. Replace all `<placeholders>` with the real values. Keep the structure fixed. Repeat the "Model" block once per calculated model, in the order of `advisor.selected_models`.

```markdown
# Product Break-Even Point

**Generated at:** <created_at_local_readable>
**Formula version:** <formula_version>
**Currency:** <currency>

**Prerequisites consumed:**
- Advisor: `<output_folder>/_pricing/advisor.json` (chosen models: <selected_models_readable>)
- Profile: `<output_folder>/_pricing/profile.json` (tax reserve `<tax_factor>`, regime `<tax_regime>`)
- Research: `<research_ref_or_"not used">`

## Inputs

| Item | Value |
|---|---|
| Monthly cost to keep it running | <monthly_recurring_cost> <currency> |
| Desired monthly income | <monthly_target_income> <currency> |
| Investment to recover | <development_cost_to_recover> <currency> |
| Recovery horizon | <recovery_horizon_months> months |
| Tax reserve (profile) | <tax_factor_percent>% |
| Total monthly cost (cost plus spread investment) | <custo_mensal_total_2_decimals> <currency> |
| Cost over the horizon (cost times horizon plus investment) | <custo_horizonte_2_decimals> <currency> |
| Price ladder per month | <price_ladders.mensal.precos_readable> (<price_ladders.mensal.origem>) |
| Price ladder per year | <price_ladders.anual.precos_readable> (<price_ladders.anual.origem>) |
| Price ladder per license | <price_ladders.licenca.precos_readable> (<price_ladders.licenca.origem>) |

Include only the ladder rows whose group exists in `inputs.price_ladders`. `custo_mensal_total` and `custo_horizonte` are saved unrounded in product.json and printed here with 2 decimal places, so that the reader can redo the math.

<tax_factor_zero_warning_if_applicable>

## Model: <plain_model_name>

**Channel:** <direct or store: store name>
**Billing:** <monthly, annual, or one-time sale>
**Ladder used:** <per month, per year, or per license, according to ladder_unit>
**Commission:** <commission_percent>% (<commission_source>) or "not applicable" on the direct channel

<if recurring>

| Price | Net per paying customer/month | Paying customers to cover cost | Paying customers for the goal |
|---:|---:|---:|---:|
| <preco> <currency> | <liquido> <currency> | <pagantes_para_cobrir_custo> | <pagantes_para_meta> |

<if period_months = 12, add the "Monthly equivalent" column after Price>

<if one-time sale>

| Price | Net per license | Licenses to cover cost (<recovery_horizon_months> months) | Licenses for the goal | Licenses per month |
|---:|---:|---:|---:|---:|
| <preco> <currency> | <liquido> <currency> | <unidades_para_cobrir_custo> | <unidades_para_meta> | <unidades_por_mes_para_meta> |

</if>

Unavailable rows appear as "not available: <reason>" in all count columns.

**Reading:** <reading_pt_br>

<store_exceptions_note_if_applicable>

## Summary

| Model | Lowest requirement (highest price) | Highest requirement (lowest price) |
|---|---|---|
| <plain_model_name> | at <highest_price>: <N> for the cost, <M> for the goal | at <lowest_price>: <N> for the cost, <M> for the goal |

## How to choose

<guidance_pt_br>

Choose the point on the ladder that you believe you can sell; the table says what each point requires. No price in this list is a recommendation: the calculator does not know how many customers exist for your product.

## Limits

This calculator does not model churn, conversion, payment fees (gateway), discounts, trial, product-specific tax, or exchange rates. The investment to recover is spread in equal installments over the horizon, without interest.

## Disclaimer

This calculator shows what each price requires, not how many customers you will get. It does not model churn, conversion, or payment fees. The tax reserve comes from the profile and may not be the right regime for product sales; validate with your accountant. Store commissions change; check the official page. It is recommended to add `_reversa_sdd/_pricing/product/` to `.gitignore`.
```

## Plain names of the models

| model | plain_model_name |
|---|---|
| licenca_perpetua | Perpetual license (one-time sale, the client installs it) |
| aluguel | Rental (license per period, the client installs it and renews) |
| assinatura | Subscription (you host it, recurring billing) |
| loja_de_apps | App store: <store name> (<one-time sale or subscription inside the store>) |

## tax_factor zero warning

When `profile.tax_factor = 0` (regime `outro` or `not_computed`), include after the inputs table:

```markdown
> Tax reserve not computed: the profile uses regime `outro`. The net amounts below do not deduct tax; the calculation is left to your accountant.
```

## Store exceptions note

When `channel = loja`, include after the reading the exceptions line copied from `store-commissions.md`:

```markdown
> Commission of <store name>: <commission_percent>% default. Known exceptions: <known tiers and exceptions>. Source: <source>, reference date <date>.
```

## Number format

In product.md and in the chat, use the pt-br decimal separator (19,90) and the currency code after the number. In product.json, numbers stay in JSON format (19.90).
