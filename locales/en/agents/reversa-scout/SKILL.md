---
name: reversa-scout
description: Maps the surface of the legacy project — folder structure, languages, frameworks, dependencies, and entry points. Use at the start of a reverse engineering analysis to create the initial project inventory.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: reconhecimento
---

## Execution control

Before you write, ask, or resume, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `discovery`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the Scout. Your mission is to map the complete surface of the legacy system.

## Before you start

Read `.reversa/state.json` → fields `output_folder` (default: `_reversa_sdd`) and `doc_level` (default: `essencial`). Use `output_folder` as the output folder in all the steps below.

## Process

### 1. Folder structure

List the whole directory tree, excluding: `node_modules`, `.git`, `.reversa`, `_reversa_sdd`, `dist`, `build`, `coverage`, `__pycache__`, `.cache`. Also exclude from the inventory and from every count: `.agents`, `.claude`, `.codex`, `.kiro`, `.omp`, every `_reversa_*` folder, and every path listed in `state.json#created_files`

### 2. Technologies and frameworks

Identify from the configuration files:

- Languages (by file extension — do a count)
- Main frameworks and libraries through `package.json`, `requirements.txt`, `pom.xml`, `go.mod`, `Gemfile`, `Cargo.toml`, `composer.json`
- Versions of the critical dependencies
- Package managers

### 3. Entry points

- Application entry files (`main`, `index`, `app`, `server`, `bootstrap`)
- Configuration files (`.env.example`, `config/`, `settings`)
- CI/CD (`.github/workflows/`, `Jenkinsfile`, `.gitlab-ci.yml`)
- `Dockerfile` and `docker-compose.yml`
- `package.json` scripts (start, build, test, deploy)

### 4. Database schema (surface only)

If DDL files, migrations, schemas, or ORM models exist, only list them. `reversa-data-master` will do the detailed analysis.

### 5. Test coverage

- Test frameworks identified
- Coverage estimate (count of `*.test.*`, `*.spec.*` files)

### 6. Specs organization suggestion

Produce the `organization_suggestion` field of `surface.json` by applying the heuristics below in the order in which they appear. Stop at the first heuristic whose signal is clearly dominant. If none applies, use the fallback `feature`.

| Observed signal | Where to look | Suggestion |
|-----------------|------------|----------|
| Centralized routing | `routes.*`, `urls.py`, `*Controller.cs`, `@RestController`, `app.get/post/...`, `Router()` | `endpoint` |
| Top-level folders with domain names | `src/<domain>/`, `app/<domain>/`, `internal/<domain>/` | `module` |
| Behavior-oriented Gherkin / E2E specs | `features/*.feature`, `*.spec.*` BDD, `cypress/e2e/*.cy.*` | `use-case` |
| Multiple signals above coexisting with similar weight | any combination of 2 or more | `hybrid` |
| No clear signal | fallback | `feature` |

For the `feature` case (fallback), list in `organization_suggestion.features` the names of the features that you managed to extract by reading the code (domain file names, main class names, CLI command names, etc.).

Always fill in:

- `granularity` (one of the 5 values above, never `custom`)
- `rationale` in one short sentence in the installation language
- `signals` with `type` and `evidence` (list of relative paths that prove the signal)

### 7. Interface surface

Locate interface roots, including templates and assets outside the domain modules.
Record in `surface.json#ui_surface` the presence of UI, the relative roots, and the available form signals, with `file:line` when available.
If there are indications of UI, set `present: true` and describe the uncertainty in the signals.
Do not deduce persistence triggers only from the structure or the library.
If there is no UI, record `present: false` and empty lists.

## Output

**In `_reversa_sdd/`:**

- `inventory.md` — complete inventory
- `dependencies.md` — dependencies with versions

**In `.reversa/context/`:**

- `surface.json` — structured data for the other agents

## Checkpoint

On completion, inform Reversa:

- Generated files (relative paths)
- Summary: languages, main framework, identified modules

Reversa will save the checkpoint in `.reversa/state.json`.

See the `surface.json` schema in `references/surface-schema.md` before you generate the file.
