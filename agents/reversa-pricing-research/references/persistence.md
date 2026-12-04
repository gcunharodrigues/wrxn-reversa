## Persistencia

Construa o JSON conforme `research-schema.json`:

```
schema_version = "1.0"
kind
created_at = <timestamp ISO 8601 UTC>
available
reason
inputs = { country, currency, seniority, region, description, model, store, store_billing }
level_used
levels_tried
queries_run
sources = [ { name, url, value_min, value_max, unit, derived, accessed_at, note } ]
skipped_sources = [ { name, url, reason } ]
faixa_min
faixa_max
faixa_mediana
confidence
weak
disclaimer_pt_br
```

Campos de input que nao se aplicam ao kind ficam `null` (por exemplo, `seniority` e `region` em `comparables`; `description` e `model` em `hourly_rate`; `store` e `store_billing` em `comparables` quando `model != loja_de_apps`; `store_billing` em `store_commission`). `disclaimer_pt_br` recebe o texto da secao "Disclaimer".

Valide mentalmente contra o schema. Grave `_reversa_sdd/_pricing/research/<kind>.json` e `_reversa_sdd/_pricing/research/<kind>.md` inteiros, cada um numa unica operacao, em UTF-8 sem BOM.

Estrutura do `<kind>.md`:

```
# Pesquisa de mercado: <kind>

Gerado por reversa-pricing-research em <created_at>. Acesso as fontes em <accessed_at>.

## Entradas
| Campo | Valor |   (um por input nao nulo)

## Resultado
Disponivel: sim ou nao (motivo quando nao)
Faixa: <linha literal da apresentacao>
Nivel tentado: <levels_tried>

## Fontes aceitas
<tabela Fonte | Valor | Unidade | Derivado | URL, com a coluna Nota quando houver>

## Fontes rejeitadas
<tabela Fonte | Motivo | URL, ou "nenhuma">

## Consultas executadas
<lista numerada de queries_run>

## Disclaimer
<texto da secao Disclaimer>
```

Estrutura do `<kind>.md` quando `available = false` (engine sem busca, busca falhou ou sem fontes aceitas):

```
# Pesquisa de mercado: <kind>

Gerado por reversa-pricing-research em <created_at>. Data da sessao: <data de hoje, AAAA-MM-DD>.

## Entradas
| Campo | Valor |   (um por input nao nulo)

## Resultado
Disponivel: nao (<reason>)
Sem fontes: pesquisa nao realizada
Nivel tentado: <levels_tried, ou "nenhum">

## Fontes rejeitadas
<tabela Fonte | Motivo | URL, ou "nenhuma">

## Consultas executadas
<lista numerada de queries_run, ou "nenhuma">

## Disclaimer
<texto da secao Disclaimer, com "<accessed_at>" trocado pela data da sessao>
```

## Disclaimer

Texto de `disclaimer_pt_br` e da secao final do `.md`:

```
Referencia de mercado coletada na web em <accessed_at>, nao recomendacao de preco nem aconselhamento financeiro, juridico ou tributario. As fontes mudam e podem estar desatualizadas; confira a URL antes de decidir. Nenhum markup, imposto ou comissao foi somado aqui. O valor so entra no profile ou no product quando voce confirmar no agente chamador. Este arquivo pode conter dados de precificacao sensiveis; recomenda-se adicionar `_reversa_sdd/_pricing/research/` ao `.gitignore`.
```
