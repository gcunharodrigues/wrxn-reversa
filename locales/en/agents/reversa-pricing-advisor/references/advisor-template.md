# Template of advisor.md

This is the Markdown template that the `reversa-pricing-advisor` agent uses to generate `_reversa_sdd/_pricing/advisor.md`. Replace all the `<placeholders>` with the actual values. Keep the structure fixed.

```markdown
# Sale Model

**Generated at:** <created_at_local_readable>
**Schema version:** 1.0
**Rules:** `sale-models.md` v1.0
**JSON artifact:** `<output_folder>/_pricing/advisor.json`

## Your answers

| Question | Answer |
|---|---|
| Type of software | <software_type_readable> (`<software_type>`) |
| Origin | <origin_readable> (`<origin>`) |
| Who pays | <payer_readable> (`<payer>`) |
| Who hosts | <hosting_readable> (`<hosting>`) |
| Monthly cost to keep it running | <monthly_recurring_cost or "I don't know"> |
| Income preference | <income_preference_readable> (`<income_preference>`) |

## Sale models evaluated

| # | Model | Viable | Points | Why | Risks |
|---|---|---|---|---|---|
| 1 | <plain_name> (`<model>`) | <Yes or No> | <score> | <reason_pt_br> | <risks_pt_br separated by semicolons> |
| 2 | ... | ... | ... | ... | ... |
| 3 | ... | ... | ... | ... | ... |
| 4 | ... | ... | ... | ... | ... |
| 5 | ... | ... | ... | ... | ... |

<unknown_hosting_note_if_applicable>

## Chosen models

- `<model>`: <plain_name>
- ...

<forced_models_block_if_applicable>

<store_block_if_applicable>

Tracks: service = <true or false>, product = <true or false>

## Next step

<next_step_text>

## Disclaimer

This is a guide to options, not commercial consulting. Viability is calculated by simple rules over your answers. Store commission percentages come from `store-commissions.md` and change over time; check the official page before deciding. It is recommended to add `_reversa_sdd/_pricing/advisor.json` and `_reversa_sdd/_pricing/advisor.md` to `.gitignore` before committing.
```

## Readable labels

| Field | Value | Label |
|---|---|---|
| software_type | app_mobile | Mobile app |
| software_type | app_desktop | Desktop app |
| software_type | sistema_web | Web system |
| software_type | api_servico | API or service |
| software_type | ferramenta_interna | Internal tool |
| software_type | outro | Other |
| origin | encomenda | Commissioned by a client |
| origin | muitos | To sell to many |
| origin | ambos | Both |
| payer | pessoa_fisica | Individual |
| payer | empresa | Company |
| payer | ambos | Both |
| hosting | eu_hospedo | I host it and the client accesses it |
| hosting | cliente_instala | The client installs it on their own machine or server |
| hosting | nao_sei | I don't know |
| income_preference | unico | One-time payment |
| income_preference | recorrente | Recurring income |
| income_preference | tanto_faz | Either one |

## Conditional blocks

Unknown hosting note, when `answers.hosting = nao_sei`:

```markdown
> Find out who will host: that decides between subscription and rental/license.
```

Forced models block, when `forced_models` is not empty:

```markdown
> Kept even though non-viable by the rules: `<model>` (<reason_pt_br>), ...
```

Store block, when `loja_de_apps` is in `selected_models`:

```markdown
Store: <store_readable> (`<store>`), billing inside the store: <one-time or subscription>. Reference commission: <commission_percent>% (source: <source>, reference date <date>), according to `store-commissions.md`. If the table is not available, write "commission: see store-commissions.md in product".
```

## Next step (`<next_step_text>`)

One sentence, according to the routing of SKILL.md:

- profile.json missing: "Run `/reversa-pricing-profile` to record how you bill."
- profile present, `tracks.product = true`, and product.json missing: "Run `/reversa-pricing-product` to see how many customers each price demands."
- profile present, `tracks.service = true` (with no product pending), active feature with tasks and without size.json: "Run `/reversa-pricing-size` to measure the active feature."
- any other case: "Use `/reversa-pricing` to see the state of the team and the next step."
