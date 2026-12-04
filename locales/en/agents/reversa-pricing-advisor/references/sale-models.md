# Catalog of sale models and viability rules (version 1.0)

This file is the reference of the `reversa-pricing-advisor` agent. It defines the five sale models, the deterministic scoring and blocking rules, the default risks of each model, and the presentation order. The rules are simple on purpose: the goal is to guide someone who has never priced software, not to predict the market.

## Catalog

Canonical keys, in this catalog order. The catalog order breaks the tie when two models have the same score.

| # | key | Plain name | Track | Recurrence |
|---|---|---|---|---|
| 1 | `servico_sob_medida` | Charge for the work of building or evolving it for a client | service | not applicable |
| 2 | `licenca_perpetua` | Sell the license once, the client installs it and uses it forever | product | one-time sale |
| 3 | `aluguel` | License per period (monthly or yearly), the client installs and renews | product | recurring |
| 4 | `assinatura` | Ongoing access to software you host, billed monthly or yearly | product | recurring |
| 5 | `loja_de_apps` | Publish in a store (Google Play, App Store, Microsoft Store, Steam), one-time sale or subscription inside the store, with commission | product | depends on `store_billing` |

The `service` track leads to the per-feature pipeline (`size` and `estimate`). The `product` track leads to `product` (break-even).

## Inputs

The rules use the six answers of the interview, with the canonical values:

```
software_type           app_mobile | app_desktop | sistema_web | api_servico | ferramenta_interna | outro
origin                  encomenda | muitos | ambos
payer                   pessoa_fisica | empresa | ambos
hosting                 eu_hospedo | cliente_instala | nao_sei
monthly_recurring_cost  number >= 0, or null when recurring_cost_known = false
income_preference       unico | recorrente | tanto_faz
```

## Scoring and blocking rules

For each model, `score` starts at 0 and adds the points of the rules that match. A block does not zero the score: it only makes the model non-viable. The score is still calculated and displayed.

```
viable = score >= 1 AND no block
```

Comparisons with `monthly_recurring_cost`: when the value is `null` (the user answered "I don't know"), no cost rule scores, neither the `> 0` one nor the `= 0` one.

### `servico_sob_medida`

| Rule | Points | Sentence for the reason |
|---|---|---|
| `origin` in {encomenda, ambos} | +2 | it was commissioned, so someone pays for the work |
| `payer` in {empresa, ambos} | +1 | companies usually hire development and evolution work |
| `software_type = ferramenta_interna` | +1 | an internal tool is work done for whoever uses it |

No block. If the score is 0, the reason is: "there is no client commissioning the work".

### `assinatura`

| Rule | Points | Sentence for the reason |
|---|---|---|
| `hosting = eu_hospedo` | +2 | you host, so you can charge for ongoing access |
| `monthly_recurring_cost > 0` | +1 | there is a monthly cost, and recurring billing covers that cost |
| `income_preference` in {recorrente, tanto_faz} | +1 | you accept recurring income |
| `software_type` in {sistema_web, api_servico} | +1 | web systems and APIs are accessed over the network, the natural format for a subscription |

Block: `software_type = ferramenta_interna`, reason "an internal tool is not sold to third parties".

### `aluguel`

| Rule | Points | Sentence for the reason |
|---|---|---|
| `hosting = cliente_instala` | +2 | the client installs, so the license can have a term and renewal |
| `income_preference` in {recorrente, tanto_faz} | +1 | you accept recurring income |
| `monthly_recurring_cost > 0` | +1 | there is a monthly cost, and renewal helps cover it |

Blocks:

- `hosting = eu_hospedo`, reason "you host: the equivalent model is subscription"
- `software_type = ferramenta_interna`, reason "an internal tool is not sold to third parties"

### `licenca_perpetua`

| Rule | Points | Sentence for the reason |
|---|---|---|
| `hosting = cliente_instala` | +2 | the client installs and uses it on their own |
| `income_preference` in {unico, tanto_faz} | +1 | you accept a one-time payment |
| `monthly_recurring_cost = 0` | +1 | with no monthly cost, a one-time sale leaves no open bill |

Mandatory risk when `monthly_recurring_cost > 0` or `null`: "a one-time sale does not cover an ongoing monthly cost".

Blocks:

- `hosting = eu_hospedo`, reason "you host: the equivalent model is subscription"
- `software_type = ferramenta_interna`, reason "an internal tool is not sold to third parties"

### `loja_de_apps`

| Rule | Points | Sentence for the reason |
|---|---|---|
| `software_type` in {app_mobile, app_desktop} | +2 | mobile and desktop apps are distributed through stores |
| `payer` in {pessoa_fisica, ambos} | +1 | individuals buy in stores |
| `origin` in {muitos, ambos} | +1 | made for many, and the store reaches many |

Block: `software_type` in {sistema_web, api_servico, ferramenta_interna}, reason "app stores distribute mobile and desktop apps".

Mandatory risk, always: "the store charges a commission on every sale; see the table in store-commissions.md".

### `hosting = nao_sei`

No model receives the hosting points. Add the note, in `notes_pt_br` and below the table: "find out who will host: that decides between subscription and rental/license".

## How to build the reason (`reason_pt_br`)

1. If the model has a block: the reason is the block sentence. If more than one block matches, use the first one in the order listed above.
2. Otherwise, if the score is greater than 0: join the sentences of the rules that matched, separated by semicolons, in the order of the model table.
3. Otherwise (score 0, no block): `servico_sob_medida` uses "there is no client commissioning the work"; the others use "none of your answers points to this model".

## Default risks per model (`risks_pt_br`)

Plain language, 2 to 3 per model. The conditional mandatory risks go at the front of the list when the condition matches.

### `servico_sob_medida`

1. Income stops when the project ends: you need new clients all the time.
2. A scope change without a change order becomes free work.
3. Depending on one large client leaves you vulnerable if that client leaves.

### `licenca_perpetua`

1. (mandatory if `monthly_recurring_cost > 0` or `null`) a one-time sale does not cover an ongoing monthly cost
2. After the sale, every update and support request is your cost with no new revenue.
3. Copying and use beyond what was agreed are hard to control when the client installs.

### `aluguel`

1. The client may not renew, and revenue drops without warning.
2. You need a way to block use when the license expires, and that takes technical work.
3. Supporting several versions installed on different machines costs time.

### `assinatura`

1. Server, APIs, and support are your bill every month, even with few subscribers.
2. Cancellations erode revenue: you must replace customers all the time.
3. Any service outage becomes an immediate complaint from every subscriber.

### `loja_de_apps`

1. (mandatory, always) the store charges a commission on every sale; see the table in store-commissions.md
2. The store can reject or remove the app under its own rules, and review delays releases.
3. The price is exposed and compared with competitors in the same storefront.

Never quote a commission percentage from memory. The percentage, the source, and the date come from [`reversa-pricing-product/references/store-commissions.md`](../../reversa-pricing-product/references/store-commissions.md) (sibling folder).

## Ordering

Descending score. Tie: catalog order (1 to 5). The five models always appear, including the non-viable ones, so the user understands why they were discarded.

## Presentation table

```
# | Model | Viable | Points | Why | Risks
```

`Model` shows the plain name and the key in parentheses. `Viable` shows "Yes" or "No". `Risks` lists the risks separated by semicolons.

## Examples

### Example A: mobile app for many, individual, I host, cost 200, recurring

Answers:

```
software_type           = app_mobile
origin                  = muitos
payer                   = pessoa_fisica
hosting                 = eu_hospedo
monthly_recurring_cost  = 200   (recurring_cost_known = true)
income_preference       = recorrente
```

Calculations:

```
servico_sob_medida   origin muitos: 0  | payer pessoa_fisica: 0 | not ferramenta_interna: 0        -> score 0, no block, non-viable (score < 1)
assinatura           eu_hospedo: +2    | cost > 0: +1           | recorrente: +1 | app_mobile: 0    -> score 4, viable
aluguel              cliente_instala: 0 | recorrente: +1        | cost > 0: +1                      -> score 2, BLOCK (eu_hospedo), non-viable
licenca_perpetua     cliente_instala: 0 | unico/tanto_faz: 0    | cost = 0: 0                       -> score 0, BLOCK (eu_hospedo), non-viable
loja_de_apps         app_mobile: +2    | pessoa_fisica: +1      | muitos: +1                        -> score 4, viable
```

Ordering: assinatura (4) and loja_de_apps (4) tie; assinatura comes first because it is item 4 of the catalog and loja_de_apps is item 5. Then aluguel (2). Then servico_sob_medida (0, item 1) and licenca_perpetua (0, item 2).

Resulting table:

| # | Model | Viable | Points | Why | Risks |
|---|---|---|---|---|---|
| 1 | Ongoing access to software you host, billed monthly or yearly (`assinatura`) | Yes | 4 | you host, so you can charge for ongoing access; there is a monthly cost, and recurring billing covers that cost; you accept recurring income | Server, APIs, and support are your bill every month, even with few subscribers; Cancellations erode revenue: you must replace customers all the time; Any service outage becomes an immediate complaint from every subscriber |
| 2 | Publish in a store (Google Play, App Store, Microsoft Store, Steam), one-time sale or subscription inside the store, with commission (`loja_de_apps`) | Yes | 4 | mobile and desktop apps are distributed through stores; individuals buy in stores; made for many, and the store reaches many | the store charges a commission on every sale; see the table in store-commissions.md; The store can reject or remove the app under its own rules, and review delays releases; The price is exposed and compared with competitors in the same storefront |
| 3 | License per period (monthly or yearly), the client installs and renews (`aluguel`) | No | 2 | you host: the equivalent model is subscription | The client may not renew, and revenue drops without warning; You need a way to block use when the license expires, and that takes technical work; Supporting several versions installed on different machines costs time |
| 4 | Charge for the work of building or evolving it for a client (`servico_sob_medida`) | No | 0 | there is no client commissioning the work | Income stops when the project ends: you need new clients all the time; A scope change without a change order becomes free work; Depending on one large client leaves you vulnerable if that client leaves |
| 5 | Sell the license once, the client installs it and uses it forever (`licenca_perpetua`) | No | 0 | you host: the equivalent model is subscription | a one-time sale does not cover an ongoing monthly cost; After the sale, every update and support request is your cost with no new revenue; Copying and use beyond what was agreed are hard to control when the client installs |

If the user chooses 1 and 2: `selected_models = ["assinatura", "loja_de_apps"]`, `forced_models = []`, `tracks = { service: false, product: true }`, and the agent asks the two extra store questions.

### Example B: commissioned web system, company, client installs, cost 0, one-time

Answers:

```
software_type           = sistema_web
origin                  = encomenda
payer                   = empresa
hosting                 = cliente_instala
monthly_recurring_cost  = 0   (recurring_cost_known = true)
income_preference       = unico
```

Calculations:

```
servico_sob_medida   encomenda: +2      | empresa: +1            | not ferramenta_interna: 0         -> score 3, viable
assinatura           eu_hospedo: 0      | cost > 0: 0            | unico: 0 | sistema_web: +1        -> score 1, no block, viable
aluguel              cliente_instala: +2 | unico: 0              | cost > 0: 0                       -> score 2, viable
licenca_perpetua     cliente_instala: +2 | unico: +1             | cost = 0: +1                      -> score 4, viable
loja_de_apps         sistema_web: 0     | empresa: 0             | encomenda: 0                      -> score 0, BLOCK (sistema_web), non-viable
```

Ordering: licenca_perpetua (4), servico_sob_medida (3), aluguel (2), assinatura (1), loja_de_apps (0). There is no tie.

Resulting table:

| # | Model | Viable | Points | Why | Risks |
|---|---|---|---|---|---|
| 1 | Sell the license once, the client installs it and uses it forever (`licenca_perpetua`) | Yes | 4 | the client installs and uses it on their own; you accept a one-time payment; with no monthly cost, a one-time sale leaves no open bill | After the sale, every update and support request is your cost with no new revenue; Copying and use beyond what was agreed are hard to control when the client installs |
| 2 | Charge for the work of building or evolving it for a client (`servico_sob_medida`) | Yes | 3 | it was commissioned, so someone pays for the work; companies usually hire development and evolution work | Income stops when the project ends: you need new clients all the time; A scope change without a change order becomes free work; Depending on one large client leaves you vulnerable if that client leaves |
| 3 | License per period (monthly or yearly), the client installs and renews (`aluguel`) | Yes | 2 | the client installs, so the license can have a term and renewal | The client may not renew, and revenue drops without warning; You need a way to block use when the license expires, and that takes technical work; Supporting several versions installed on different machines costs time |
| 4 | Ongoing access to software you host, billed monthly or yearly (`assinatura`) | Yes | 1 | web systems and APIs are accessed over the network, the natural format for a subscription | Server, APIs, and support are your bill every month, even with few subscribers; Cancellations erode revenue: you must replace customers all the time; Any service outage becomes an immediate complaint from every subscriber |
| 5 | Publish in a store (Google Play, App Store, Microsoft Store, Steam), one-time sale or subscription inside the store, with commission (`loja_de_apps`) | No | 0 | app stores distribute mobile and desktop apps | the store charges a commission on every sale; see the table in store-commissions.md; The store can reject or remove the app under its own rules, and review delays releases; The price is exposed and compared with competitors in the same storefront |

Note that `licenca_perpetua` does not receive the risk "a one-time sale does not cover an ongoing monthly cost" because the monthly cost provided was 0.

If the user chooses 1 and 2: `selected_models = ["licenca_perpetua", "servico_sob_medida"]`, `forced_models = []`, `tracks = { service: true, product: true }`. If the user chooses 5 and confirms "Y" (`S` also works) on "Do you want to keep it anyway?", `loja_de_apps` enters `selected_models` and `forced_models`.
