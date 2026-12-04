# Tax regime catalog

Extensible catalog used by the `reversa-pricing-profile` agent to map the tax regime declared by the user to an approximate `tax_factor`. The factors are didactic reserves for budgeting, not exact statutory tax rates.

## How to read this file

Each regime has:

- `key`: canonical key saved in `profile.json`
- `country`: ISO 3166-1 alpha-2 code or `INTL`
- `name_pt_br`: friendly name used in the chat
- `tax_factor`: approximate factor applied over the direct cost
- `tax_factor_kind`: `effective_reserve_estimate`, `statutory_proxy`, or `not_computed`
- `includes_vat`: whether it combines income tax/contributions with itemized VAT/IVA/ISS
- `vat_pass_through_warning`: whether the estimate must warn that part of the tax can be passed through to the client
- `tax_factor_source`: public source or description of the basis
- `notes_pt_br`: short note for the user

## Mandatory disclaimer

The factors recorded here are didactic approximations based on the public reference known in 2026-05. They do not replace accounting guidance. The accuracy depends on deductible expenses, municipality, revenue tier, CNAE, tax classification, withholdings, international treaties, and the rules in effect when the invoice is issued.

The agent must repeat the disclaimer during the interview and in the footer of `profile.md`.

## Brazil (BR)

| key | name_pt_br | tax_factor | tax_factor_kind | includes_vat | vat_pass_through_warning | tax_factor_source | notes_pt_br |
|---|---|---:|---|---|---|---|---|
| MEI | Microempreendedor Individual (MEI) | 0.06 | effective_reserve_estimate | true | true | Portal do Empreendedor and public DAS-MEI rules | Simplified reserve. MEI usually has a fixed DAS and a revenue limit. Software activity may require validation of the tax classification. |
| simples_servicos | Simples Nacional, IT services | 0.15 | effective_reserve_estimate | true | true | Receita Federal, Simples Nacional, annexes and fator R | Average reserve. The real rate depends on the annex, RBT12, fator R, ISS, and withholdings. |
| lucro_presumido | Lucro Presumido, services | 0.165 | effective_reserve_estimate | true | true | Receita Federal, IRPJ, CSLL, PIS, COFINS, and ISS | Combined reserve for services. Validate municipal ISS and withholdings. |
| autonomo_pf | Self-employed individual (pessoa fisica autonoma), carne-leao | 0.275 | effective_reserve_estimate | false | false | Receita Federal, progressive IRPF and INSS | Reserve for a senior professional. The effective rate varies by deductions and social security contribution. |

## United States (US)

| key | name_pt_br | tax_factor | tax_factor_kind | includes_vat | vat_pass_through_warning | tax_factor_source | notes_pt_br |
|---|---|---:|---|---|---|---|---|
| self_employed_1099 | Self-Employed, 1099, sole proprietor | 0.30 | effective_reserve_estimate | false | false | IRS, self-employment tax and federal income tax | Combined reserve. Does not include state tax or specific deductions. |
| s_corp_llc | S-Corp or LLC with S-Corp election | 0.22 | effective_reserve_estimate | false | false | IRS, payroll tax, reasonable salary, and distributions | Simplified reserve. Requires an accountant for reasonable salary and distributions. |

## Portugal (PT)

| key | name_pt_br | tax_factor | tax_factor_kind | includes_vat | vat_pass_through_warning | tax_factor_source | notes_pt_br |
|---|---|---:|---|---|---|---|---|
| pt_simplificado | Categoria B, regime simplificado | 0.21 | effective_reserve_estimate | true | true | Autoridade Tributaria, IRS Categoria B, IVA, and Seguranca Social | Combined reserve. IVA can be itemized and passed through to the client. |
| pt_organizada | Categoria B, contabilidade organizada | 0.18 | effective_reserve_estimate | true | true | Autoridade Tributaria, contabilidade organizada | Simplified reserve. Real costs can reduce the taxable base. |

## Mexico (MX)

| key | name_pt_br | tax_factor | tax_factor_kind | includes_vat | vat_pass_through_warning | tax_factor_source | notes_pt_br |
|---|---|---:|---|---|---|---|---|
| mx_resico | Regimen Simplificado de Confianza (RESICO) | 0.10 | effective_reserve_estimate | true | true | SAT, RESICO PF, and IVA | Combined reserve. ISR can be low, but IVA may apply depending on the case. |
| mx_actividad_empresarial | Actividad Empresarial y Profesional (PF) | 0.20 | effective_reserve_estimate | true | true | SAT, progressive ISR and IVA | Simplified reserve for an independent professional. |

## International (INTL)

| key | name_pt_br | tax_factor | tax_factor_kind | includes_vat | vat_pass_through_warning | tax_factor_source | notes_pt_br |
|---|---|---:|---|---|---|---|---|
| intl_freelance_no_withhold | International freelance, client without withholding | 0.00 | not_computed | false | false | Depends on the provider's country | The client pays gross. Use the provider's national regime for the real tax. |
| intl_freelance_with_withhold | International freelance, client withholds at source | 0.15 | effective_reserve_estimate | false | false | Bilateral treaties and local rules | The real withholding depends on the treaty and the client's country. |

## Other

| key | name_pt_br | tax_factor | tax_factor_kind | includes_vat | vat_pass_through_warning | tax_factor_source | notes_pt_br |
|---|---|---:|---|---|---|---|---|
| outro | Other regime, not listed | 0.00 | not_computed | false | false | User reported an uncataloged regime | Tax not computed. The estimate must warn that the calculation is left to the accountant. |

## Essential regimes for future regions

Do not enable these countries as covered in the Market scenario without cataloging minimum regimes:

| country | essential regimes |
|---|---|
| GB | sole_trader_self_assessment, limited_company |
| DE | freiberufler, gewerbe_einzelunternehmen, gmbh |
| ES | autonomo_estimacion_directa_simplificada, autonomo_estimacion_directa_normal, sociedad_limitada |
| AR | monotributo, responsable_inscripto |
| CO | regimen_simple, regimen_ordinario_persona_natural, sociedad |

Official sources verified:

- UK GOV.UK, sole trader and limited company: https://www.gov.uk/set-up-business/sole-trader.html
- Germany, federal administrative portal, tax registration: https://verwaltung.bund.de/leistungsverzeichnis/EN/leistung/99102019120000/herausgeber/HH-S1000020010000009790/region/020000000000
- Spain, Agencia Tributaria, regimes for determining income: https://sede.agenciatributaria.gob.es/Sede/irpf/empresarios-individuales-profesionales/regimenes-determinar-rendimiento-actividad.html
- Argentina ARCA, Monotributo: https://www.afip.gob.ar/monotributo/
- Colombia DIAN, Regimen Simple de Tributacion: https://micrositios.dian.gov.co/regimen-simple-tributacion/

## Suggested default regime by country

When the user answers "I don't know", the agent suggests the default below and sets `tax_regime_confidence = "low"`:

| country | suggested default regime |
|---|---|
| BR | simples_servicos |
| US | self_employed_1099 |
| PT | pt_simplificado |
| MX | mx_resico |
| Other country | no suggestion, ask for an explicit choice |

## How to extend

1. Add the country section with the same table
2. Cite a public source
3. Mark whether the factor includes VAT, IVA, or itemized tax
4. Do not call `tax_factor` a statutory tax rate
5. Update the schema if new fields are needed
