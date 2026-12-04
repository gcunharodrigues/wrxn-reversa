# Data extraction policy (Mapper)

Defines when to invoke extraction scripts vs reuse the cache in `_reversa_docs/assets/data/`.

## Cache hit (reuse)

Use the existing JSON when **all** the conditions are true:

1. The file exists in `_reversa_docs/assets/data/<name>.json`.
2. The `mtime` of the JSON is greater than the maximum `mtime` among all relevant source files:
   - For `modules.json`: greatest `mtime` inside the source code (excluding `.reversa/`, `_reversa_sdd/`, `node_modules/`, `.git/`).
   - For `deps.json`: greatest `mtime` of the source code AND of `modules.json`.
3. The `schemaVersion` is 1 and the JSON was produced after the installed version of the corresponding script.

## Cache miss (regenerate)

In any other case, invoke the corresponding Python script:
Set `mapper_dir` to the folder of the installed skill.

```bash
python "$mapper_dir/scripts/extract_modules.py" \
    --root . \
    --out _reversa_docs/assets/data/modules.json

python "$mapper_dir/scripts/extract_deps.py" \
    --root . \
    --modules _reversa_docs/assets/data/modules.json \
    --out _reversa_docs/assets/data/deps.json
```

## Coverage and omissions

`modules.json` inventories the supported source files.
The `complexity` metric is an estimate by decision points in the Python AST.
For other languages, omit `complexity`.

`deps.json` resolves local Python imports from the project root.
Include only edges demonstrated by the code.
Files without internal dependencies produce a valid empty graph.
Files without Python produce exit code 3 for the dependency extraction.
Missing or invalid input does not replace the earlier JSON.

If Python is missing or the data is unavailable, record `{page, reason}` in `.config.json.pagesOmitted` for the page that depends on it.
Do not write an empty graph to represent a failure or a lack of support.
Keep `pagesPlanned` as a list of paths.

## Force regeneration

If the user passes `--force-extract` to `/reversa-docs-mapper`, ignore the cache and regenerate. Back up the earlier JSON to `.backup-<timestamp>/assets/data/`.

## When the Analyst invokes standalone

If the `Analyst` runs before the Mapper or in standalone mode and does not find `modules.json`/`deps.json`, it must invoke the **same scripts** following this same policy. The result is shared: a subsequent Mapper will use the cache.
