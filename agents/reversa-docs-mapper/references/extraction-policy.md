# Política de extração de dados (Mapper)

Define quando invocar scripts de extração vs reusar cache em `_reversa_docs/assets/data/`.

## Cache hit (reutilizar)

Use o JSON existente quando **todas** as condições forem verdadeiras:

1. O arquivo existe em `_reversa_docs/assets/data/<nome>.json`.
2. `mtime` do JSON é maior que o `mtime` máximo entre todos os arquivos fonte relevantes:
   - Para `modules.json`: maior `mtime` dentro do código fonte (excluindo `.reversa/`, `_reversa_sdd/`, `node_modules/`, `.git/`).
   - Para `deps.json`: maior `mtime` do código fonte E do `modules.json`.
3. O `schemaVersion` é 1 e o JSON foi produzido após a versão instalada do script correspondente.

## Cache miss (regenerar)

Em qualquer outro caso, invoque o script Python correspondente:
Defina `mapper_dir` como a pasta da skill instalada.

```bash
python "$mapper_dir/scripts/extract_modules.py" \
    --root . \
    --out _reversa_docs/assets/data/modules.json

python "$mapper_dir/scripts/extract_deps.py" \
    --root . \
    --modules _reversa_docs/assets/data/modules.json \
    --out _reversa_docs/assets/data/deps.json
```

## Cobertura e omissões

`modules.json` inventaria os arquivos fonte suportados.
A métrica `complexity` é uma estimativa por pontos de decisão na AST do Python.
Para outros idiomas, omita `complexity`.

`deps.json` resolve imports Python locais a partir da raiz do projeto.
Só inclua arestas demonstradas pelo código.
Arquivos sem dependências internas produzem um grafo vazio válido.
Arquivos sem Python produzem código de saída 3 para a extração de dependências.
Entrada ausente ou inválida não substitui o JSON anterior.

Se faltar Python ou o dado estiver indisponível, registre `{page, reason}` em `.config.json.pagesOmitted` para a página que depende dele.
Não grave um grafo vazio para representar falha ou falta de suporte.
Mantenha `pagesPlanned` como uma lista de caminhos.

## Forçar regeneração

Se o usuário passar `--force-extract` ao `/reversa-docs-mapper`, ignore o cache e regenere. Backup do JSON anterior em `.backup-<timestamp>/assets/data/`.

## Quando o Analyst invoca isolado

Se o `Analyst` rodar antes do Mapper ou em modo isolado e não encontrar `modules.json`/`deps.json`, ele deve invocar os **mesmos scripts** seguindo esta mesma política. O resultado é compartilhado: Mapper subsequente vai usar o cache.
