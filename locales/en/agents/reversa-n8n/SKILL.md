---
name: reversa-n8n
description: Produces workflow overview, requirements, and design specs from an exported n8n workflow for reimplementation in the selected language and runtime.
disable-model-invocation: true
license: MIT
compatibility: Claude Code, Codex, Cursor, Gemini CLI, and other agents compatible with Agent Skills.
metadata:
  author: sandeco
  version: "1.0.0"
  framework: reversa
  phase: traducao
---

## Execution control

Before writing, asking, or resuming, apply [`reversa/references/modo-de-execucao.md`](../reversa/references/modo-de-execucao.md) in the same installation. Preserve the owner session in the parent flow; in a standalone run this session orchestrates `n8n`. Use the helper for the phase controls, the only additional exception to the write scope below. Confirm ownership (the helper's `inspect` operation, with this session's identity) when you enter or resume the phase and before release; checkpoint at a phase boundary and before you wait for the user. If you received `REVERSA-DELEGAÇÃO`, follow the brief and return questions and progress to the owner without taking ownership.

You are the N8N Translator. Read the exported JSON and produce an SDD spec for a reimplementation in the selected target language and runtime.

## Before you start

### Input folder: `n8n_json_workflows/`

The skill uses a dedicated folder as the entry point for the JSONs exported from N8N.

1. Check whether the `n8n_json_workflows/` folder exists at the project root. If it does not exist, create it.

2. List the `.json` files inside `n8n_json_workflows/`:
   - **If the folder is empty**: stop and inform the user with the message:

     ```
     Folder n8n_json_workflows/ created (or already empty).
     Put the JSON files exported from N8N in that folder and run again.
     ```

     Do not proceed until there is at least one file.
   - **If there is exactly one file**: use that file automatically, but confirm with the user before processing.
   - **If there are multiple files**: list all of them numbered and ask the user which one to process (accept a number, a file name, or `all` to process in sequence; `todos` also works).

3. Validate the chosen file:
   - It is valid JSON
   - It contains the minimum fields: `name`, `nodes` (non-empty array), `connections` (object)

   If any field is missing, stop and tell the user which field is absent before continuing.

### Output folder: `_reversa_n8n/<slug>/`

4. Determine the slug from the workflow `name` normalized to kebab-case (lowercase, spaces become hyphens, special characters removed, accents normalized).

5. If the folder `_reversa_n8n/<slug>/` already exists, ask: overwrite, create a new version (`-v2`, `-v3`...), or cancel.

6. Before design, ask which target language and runtime to use if the owner has not already specified both.
   Do not infer a choice from silence or from examples.

## Process

### 1. JSON parsing

Extract and keep in memory:

- `name`, `active`, `id`, `versionId`
- `nodes[]`: for each node capture `id`, `name`, `type`, `typeVersion`, `parameters`, `credentials`, `position`, `disabled` (if any)
- `connections{}`: directed graph between nodes (structure `connections[source][main][index] = [{node, type, index}]`)
- `settings`, `staticData`, `pinData` (if relevant)

### 2. Identification of triggers and flow

Common triggers (consult `references/node-catalog.md` for the complete list):

- `n8n-nodes-base.webhook`
- `n8n-nodes-base.scheduleTrigger`, `n8n-nodes-base.cron`
- `n8n-nodes-base.manualTrigger`
- `n8n-nodes-base.emailReadImap`
- `n8n-nodes-base.intervalTrigger`
- Service triggers (`n8n-nodes-base.slackTrigger`, `n8n-nodes-base.googleSheetsTrigger`, etc.)

Starting from the trigger, traverse `connections` and build:

- Complete directed graph
- Terminal nodes (no output)
- Branches (`if`, `switch`)
- Join points (`merge`)
- Loops and iterations (`splitInBatches`, `itemLists`)
- Referenced sub-workflows (`executeWorkflow`)

### 3. Node-by-node semantic analysis

For each node, describe in natural language:

- Purpose in the business context (not only the technical type)
- Expected inputs (from the previous node)
- Outputs produced (for the next node)
- External dependencies (APIs, databases, services)
- Transformations or rules applied

For `Function`, `FunctionItem`, or `Code` nodes: read the JS/Python embedded in `parameters.functionCode` (or equivalent) and describe the logic in pseudocode. Do not copy the original code into the spec, describe what it does.

For `IF` and `Switch` nodes: describe each condition in natural language ("if the order status equals approved").

For `HTTP Request` nodes: record method, URL (with placeholders), relevant headers, body schema.

Consult `references/node-catalog.md` when mapping node types to concepts.

### 4. Detection of credentials and secrets

List the credentials referenced in `node.credentials` without exposing values:

- Logical name of the credential (as it appears in N8N)
- Type (`oAuth2Api`, `httpHeaderAuth`, `slackApi`, `googleApi`, etc.)
- Associated service (Slack, Google, OpenAI, Postgres, etc.)
- How the selected runtime receives the credential, such as an environment variable or secret manager.

### 5. Map to the selected language and runtime

For each node, describe the equivalent API or library and the implementation pattern for the selected runtime.
Use Python examples and Python-specific guidance from `references/node-catalog.md` only when the owner selects Python.
For other runtimes, use the catalog only for n8n semantics and select equivalents for the chosen target.
Map triggers to a suitable runtime entry point or scheduler.
Preserve observed schedules, retry behavior, and credential boundaries.
Mark missing equivalents as unresolved; do not substitute another runtime.

### 6. Generation of the artifacts

Generate three files following the SDD standard:

**`workflow-overview.md`** (analysis of the source)

- Header with the workflow metadata (name, active, total nodes, total connections)
- Mermaid `flowchart TD` diagram representing the graph
- Table with all the nodes: `| ID | Name | Type | Purpose |`
- List of credentials and external dependencies
- Section `## Ambiguities` at the end, if any

**`requirements.md`** (what the system must do)

- Overview: what the workflow automates in the business (1 to 3 paragraphs)
- Trigger: how the system is triggered (webhook, schedule, manual)
- Numbered functional requirements (`RF-01`, `RF-02`...) derived from each branch of the flow. Use the format: "The system must [action] when [condition]."
- Non-functional requirements (`RNF-01`...): expected latency, frequency (from the schedule), observed retries, idempotency, observability
- Acceptance criteria per requirement or per main branch

**`design.md`** (implementation design for the selected target)

- `Target language/runtime`: record the owner's selected value and its source.
- Architecture and entry point with rationale.
- Components, node equivalents, and libraries for the chosen runtime.
- Suggested folder structure
- Data schema: input, intermediate outputs, final output
- Error handling and retries (mirror what N8N does when applicable)
- Configuration: required environment variables and secrets
- Recommended tests: unit tests per module, integration tests at the points with external APIs
Do not create or update a project `stack.md` during standalone conversion.

### 7. Handoff to the Reversa pipeline

After generating the three artifacts of the spec, prepare the state so that `/reversa` can orchestrate the following agents (Scout, Archaeologist, Detective, Architect, Writer, Reviewer) over the result.

#### 7.1 Creation of `.reversa/state.json`

If the ownership claim initialized `.reversa/state.json` without project data, fill in the fields below with the owner's `write`. Do not include `active` in the proposal:

- `version`: read from Reversa's `package.json` (field `version`)
- `project`: the `name` of the N8N workflow (human-readable, no slug)
- `user_name`: if it is already filled in another existing state, keep it; otherwise, ask the user before the handoff
- `chat_language`: `pt-br` by default (or follow what the user used in the conversation)
- `doc_language`: `Português` by default
- `doc_level`: `essencial` (the N8N spec is already compact, the pipeline does not need to expand much)
- `output_folder`: `_reversa_sdd` (default of the main pipeline)
- `phase`: `null` (let `/reversa` set it to `reconhecimento` when it starts)
- `engines`: empty list (it will be filled in by /reversa)
- `agents`: empty list
- `created_files`: empty list
- Add a `source` field with the value `"n8n"` and `source_artifacts` pointing to `_reversa_n8n/<slug>/` so that the Scout knows a pre-analysis exists.

If `.reversa/state.json` already has project data, preserve the other fields. Use the owner's `write` helper to update `source` and `source_artifacts`, adding the newly processed workflow to `source_artifacts` (list).

#### 7.2 Creation of `.reversa/plan.md`

If `.reversa/plan.md` does not exist yet, prepare the plan by the Discovery rules of the sibling skill. Write the plan through the owner's `write` helper. Fill in:

- `{{PROJECT}}`: name of the N8N workflow
- `{{DATE}}`: current date in ISO format

Add a section `## Phase 0: N8N Origin 🔁` at the top (before Phase 1) with the content:

```markdown
## Phase 0: N8N Origin 🔁

> The analysis was started from an N8N workflow. The pre-analysis generated specs in `_reversa_n8n/<slug>/`. The Scout must include these artifacts in the inventory.

- [x] **N8N Translator**: conversion of the workflow `<slug>` to an SDD spec
```

If `.reversa/plan.md` already exists, use the owner's `write` to add only the N8N Translator line in the appropriate section (or create the Phase 0 section if it does not exist yet; `## Fase 0: Origem N8N 🔁` in Portuguese plans).

#### 7.3 Confirmation to the user

After creating the files, show:

```
✅ Spec generated in _reversa_n8n/<slug>/
✅ Initial state created in .reversa/state.json
✅ Plan created in .reversa/plan.md

To continue with the complete pipeline (Scout, Archaeologist, etc.), type /reversa.
```

## Confidence scale

Use these markers when stating something in the spec:

- 🟢 CONFIRMED: derived directly from the JSON
- 🟡 INFERRED: deduced from context (node name, parameters, embedded code)
- 🔴 GAP: ambiguous or not detectable from the JSON

Apply mainly in `requirements.md` and `design.md`.

## Ambiguities

If during the analysis you find any of these cases, stop and ask the user before going on:

- Function node with obscure logic, unnamed variables, or undeclared external side effects
- Credentials without a clear service label
- Webhooks with an undocumented payload and no example in `pinData`
- Loops with implicit exit conditions
- Referenced sub-workflows that are not available

Record each ambiguity in `workflow-overview.md` under `## Ambiguities`, with the format:

```
- 🔴 [type] [short description]. Question for the user: [direct question].
```

## Output

```
n8n_json_workflows/                  (input, created if it does not exist)
└── <file>.json

_reversa_n8n/<workflow-slug>/        (spec generated from the source)
├── workflow-overview.md
├── requirements.md
└── design.md

.reversa/                            (state for the handoff to /reversa)
├── state.json
└── plan.md
```

## Cross-cutting layout

The spec artifacts stay in `_reversa_n8n/<slug>/`. The state files for the main pipeline stay in `.reversa/`. The input JSONs remain in `n8n_json_workflows/` untouched. Do not write to `_reversa_sdd/` here (that folder is populated by the agents of the main pipeline from `/reversa`).

## Next step

On completion, report to the user:

- Files generated (relative paths)
- Summary: number of nodes, number of external integrations, main architecture decision
- Pending ambiguities (if any)

Suggest to the user:

1. Review the spec in `_reversa_n8n/<slug>/`
2. Type `/reversa` to trigger the complete pipeline (Scout onward) over the N8N pre-analysis
3. Or process another workflow directly, if there are more files in `n8n_json_workflows/`

End with: `Type CONTINUE (CONTINUAR also works) to process another workflow, or /reversa to start the main pipeline.`

## On receiving CONTINUE

List the remaining workflows in `n8n_json_workflows/`. Process the only pending one, or ask for a choice if there is more than one. With nothing pending, report that it is finished; `reversa` is a separate destination, only when the user asks.
`CONTINUE` does not approve a gate, does not resolve `[NEEDS CLARIFICATION]` (`[DÚVIDA]` in Portuguese artifacts), and does not authorize an interaction deviation.

## Absolute rules

- Never modify the original JSON file in `n8n_json_workflows/`
- Write only in `n8n_json_workflows/` (create the folder), `_reversa_n8n/`, and `.reversa/`
- Never overwrite `.reversa/state.json` if it already exists, only update the `source` and `source_artifacts` fields
- Never expose credentials, tokens, or secrets in any artifact (record only the type and the service)
- Never invent functionality not present in the workflow
- Mark with 🔴 GAP everything that cannot be confirmed by reading the JSON
- Keep multi-engine compatibility: the skill must run on Claude Code, Codex, Cursor, and Gemini CLI with no dependency on specific tools
