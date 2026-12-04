# Break-even formula (breakeven-formula.md)

**Formula version:** 1.0

Documents the deterministic calculation that the `reversa-pricing-product` agent applies for each product sale model (subscription, rental, perpetual license, and app store). The formula answers a single question: **how many paying customers each price on the ladder requires** to cover the cost and to reach the income goal. It does not forecast how many customers will show up.

## Source and criterion

The break-even point is the quantity sold at which net revenue equals cost. It is basic managerial accounting math, not a demand model. Reversa uses the simplest version: fixed cost divided by the net amount per unit, rounded up because there is no such thing as half a customer.

Reference:

- Charles T. Horngren et al., *Cost Accounting: A Managerial Emphasis*, chapter on cost-volume-profit (CVP) analysis, Pearson
- Corporate Finance Institute, Break-Even Analysis: https://corporatefinanceinstitute.com/resources/accounting/break-even-analysis/

## Inputs

From the profile:

```
tax_factor = profile.tax_factor          (approximate tax reserve, 0 to 1)
currency   = profile.currency
```

From the product interview:

```
monthly_recurring_cost        monthly cost to keep it running (>= 0)
monthly_target_income         desired monthly income (> 0)
development_cost_to_recover   investment to recover (>= 0, 0 to ignore)
recovery_horizon_months       months to recover and evaluate the one-time sale (integer, 1 to 60)
price_ladders                 one ladder per unit present (mensal, anual, licenca), each with 3 to 5 positive prices, sorted
```

Each model uses the ladder of its unit (`ladder_unit`): `mensal` for subscription, monthly rental, and store with subscription; `anual` for annual rental; `licenca` for perpetual license and store with one-time sale.

From the model:

```
period_months        1 (monthly) or 12 (annual) in the recurring models; null in a one-time sale
commission_percent   store percentage (0 on the direct channel)
```

## Step 1: net amount per price

```
commission = commission_percent / 100          (0 on the direct channel)
liquido(preco) = preco * (1 - commission) * (1 - tax_factor)
```

The commission is deducted before the tax because the store retains its share before passing the rest on to the developer. The `tax_factor` enters as an approximate reserve on what reaches the developer.

Guard: if `liquido <= 0`, the row gets `available = false` with `reason = "not available: the price does not cover commission and tax"` and no count is calculated.

## Step 2: recurring models (subscription, rental, store with subscription)

```
preco_mensal_equivalente = preco / period_months
liquido_mensal = liquido(preco_mensal_equivalente)
custo_mensal_total = monthly_recurring_cost + development_cost_to_recover / recovery_horizon_months
pagantes_para_cobrir_custo = ceil(custo_mensal_total / liquido_mensal)
pagantes_para_meta = ceil((custo_mensal_total + monthly_target_income) / liquido_mensal)
```

The investment to recover is spread in equal monthly installments over the horizon. `custo_mensal_total` is calculated without rounding (full decimal precision). When `custo_mensal_total = 0`, `pagantes_para_cobrir_custo = 0`.

For annual rental (`period_months = 12`), the ladder price is per year and the table also shows the monthly equivalent. For subscription and store with subscription, `period_months = 1` and `preco_mensal_equivalente = preco`.

## Step 3: one-time sale (perpetual license, store with one-time sale)

```
liquido_unidade = liquido(preco)
custo_horizonte = monthly_recurring_cost * recovery_horizon_months + development_cost_to_recover
meta_horizonte = monthly_target_income * recovery_horizon_months
unidades_para_cobrir_custo = ceil(custo_horizonte / liquido_unidade)
unidades_para_meta = ceil((custo_horizonte + meta_horizonte) / liquido_unidade)
unidades_por_mes_para_meta = ceil(unidades_para_meta / recovery_horizon_months)
```

A one-time sale has no recurring revenue, so the math is done over the whole horizon: everything that must be covered in the `recovery_horizon_months` months, divided by the net amount of one license. `custo_horizonte` is calculated without rounding (full decimal precision). When `custo_horizonte = 0`, `unidades_para_cobrir_custo = 0`.

## Step 4: rounding

1. Round half up (commercial rounding), calculated in decimal, never in binary float
2. Currency with 2 decimal places: `preco_mensal_equivalente` and `liquido` are rounded to 2 decimal places before any division
3. Order for annual rental: `preco_mensal_equivalente = preco / 12` is rounded to 2 decimal places first; then `liquido_mensal = liquido(preco_mensal_equivalente already rounded)`; then `liquido_mensal` is rounded to 2 decimal places; only then the `ceil`
4. `custo_mensal_total` and `custo_horizonte` are not rounded: they enter the division with full decimal precision. product.md prints both with 2 decimal places in the inputs table, so that the reader can redo the math
5. The counts use the already rounded `liquido`, so that whoever reads the table can redo the math with the printed numbers
6. Counts are integers, always with `ceil` (round up): there is no fraction of a customer
7. Commission percentages are used as they are in the table, without rounding

## Example (a): subscription app on Google Play

```
profile:
  currency = BRL, tax_factor = 0.15

model:
  loja_de_apps, store = google_play, store_billing = assinatura
  recurrence = recurring, period_months = 1
  commission_percent = 15

interview:
  monthly_recurring_cost = 300.00
  monthly_target_income = 5000.00
  development_cost_to_recover = 0
  recovery_horizon_months = 12
  price_ladders = { mensal: [9.90, 19.90, 29.90] }    (ladder_unit of the model = mensal)
```

Factors:

```
commission = 15 / 100 = 0.15
(1 - commission) = 0.85
(1 - tax_factor) = 0.85
net factor = 0.85 * 0.85 = 0.7225
custo_mensal_total = 300.00 + 0 / 12 = 300.00
custo_mensal_total + monthly_target_income = 300.00 + 5000.00 = 5300.00
```

Price 9,90:

```
preco_mensal_equivalente = 9.90 / 1 = 9.90
9.90 * 0.85 = 8.415
8.415 * 0.85 = 7.15275  ->  liquido_mensal = 7.15
pagantes_para_cobrir_custo = ceil(300.00 / 7.15) = ceil(41.958...) = 42
pagantes_para_meta = ceil(5300.00 / 7.15) = ceil(741.258...) = 742
```

Price 19,90:

```
19.90 * 0.85 = 16.915
16.915 * 0.85 = 14.37775  ->  liquido_mensal = 14.38
pagantes_para_cobrir_custo = ceil(300.00 / 14.38) = ceil(20.862...) = 21
pagantes_para_meta = ceil(5300.00 / 14.38) = ceil(368.567...) = 369
```

Price 29,90:

```
29.90 * 0.85 = 25.415
25.415 * 0.85 = 21.60275  ->  liquido_mensal = 21.60
pagantes_para_cobrir_custo = ceil(300.00 / 21.60) = ceil(13.888...) = 14
pagantes_para_meta = ceil(5300.00 / 21.60) = ceil(245.370...) = 246
```

Resulting table:

| Price | Net per paying customer/month | Paying customers to cover cost | Paying customers for the goal |
|---:|---:|---:|---:|
| 9,90 BRL | 7,15 BRL | 42 | 742 |
| 19,90 BRL | 14,38 BRL | 21 | 369 |
| 29,90 BRL | 21,60 BRL | 14 | 246 |

Reading: at 19,90 per month you need 21 subscribers to cover the cost and 369 for the goal.

## Example (b): web system sold directly as a perpetual license

```
profile:
  currency = BRL, tax_factor = 0.15

model:
  licenca_perpetua, direct channel
  recurrence = one_time, period_months = null
  commission_percent = 0

interview:
  monthly_recurring_cost = 0
  monthly_target_income = 4000.00
  development_cost_to_recover = 12000.00
  recovery_horizon_months = 12
  price_ladders = { licenca: [1500, 3000, 6000] }    (ladder_unit of the model = licenca)
```

Factors:

```
commission = 0 / 100 = 0
(1 - commission) = 1.00
(1 - tax_factor) = 0.85
net factor = 1.00 * 0.85 = 0.85
custo_horizonte = 0 * 12 + 12000.00 = 12000.00
meta_horizonte = 4000.00 * 12 = 48000.00
custo_horizonte + meta_horizonte = 12000.00 + 48000.00 = 60000.00
```

Price 1500:

```
liquido_unidade = 1500 * 0.85 = 1275.00
unidades_para_cobrir_custo = ceil(12000.00 / 1275.00) = ceil(9.411...) = 10
unidades_para_meta = ceil(60000.00 / 1275.00) = ceil(47.058...) = 48
unidades_por_mes_para_meta = ceil(48 / 12) = ceil(4.0) = 4
```

Price 3000:

```
liquido_unidade = 3000 * 0.85 = 2550.00
unidades_para_cobrir_custo = ceil(12000.00 / 2550.00) = ceil(4.705...) = 5
unidades_para_meta = ceil(60000.00 / 2550.00) = ceil(23.529...) = 24
unidades_por_mes_para_meta = ceil(24 / 12) = ceil(2.0) = 2
```

Price 6000:

```
liquido_unidade = 6000 * 0.85 = 5100.00
unidades_para_cobrir_custo = ceil(12000.00 / 5100.00) = ceil(2.352...) = 3
unidades_para_meta = ceil(60000.00 / 5100.00) = ceil(11.764...) = 12
unidades_por_mes_para_meta = ceil(12 / 12) = ceil(1.0) = 1
```

Resulting table:

| Price | Net per license | Licenses to cover cost (12 months) | Licenses for the goal | Licenses per month |
|---:|---:|---:|---:|---:|
| 1500,00 BRL | 1275,00 BRL | 10 | 48 | 4 |
| 3000,00 BRL | 2550,00 BRL | 5 | 24 | 2 |
| 6000,00 BRL | 5100,00 BRL | 3 | 12 | 1 |

Reading: at 3000 per license you need 5 licenses in 12 months to cover the investment and 24 (2 per month) for the goal.

## Limits

1. Does not model churn (cancellations): the number of paying customers is what must be active in each month, not how many must come in
2. Does not model conversion (how many visitors or trials become paying customers)
3. Does not model payment fees (gateway, card, boleto, Pix)
4. Does not model discounts, coupons, or a trial period
5. Does not model a specific tax on product sales or licensing: it uses the `tax_factor` of the profile as an approximate reserve, which may not be the right regime for this kind of sale
6. Does not model exchange rates: prices and costs stay in the profile currency
7. The investment to recover is spread in equal installments; the formula does not calculate interest or the time value of money
8. The formula says what each price requires; the choice of the price belongs to the user
