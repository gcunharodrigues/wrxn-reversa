# Reconstruction Plan — {{PROJECT_NAME}}

**Stack:** {{STACK}}
Stack target: current
**Owner decisions:** {{OWNER_DECISIONS}}

Source: [Current stack](stack.md#current-stack), if a record exists.
**Generated on:** {{DATE}}
**Status:** {{TOTAL}} tasks | {{DONE}} done | {{PENDING}} pending

---

## Preflight alerts

> Review these points before starting. Gaps marked with ⚠️ block the associated task.

{{#each PREFLIGHT_ALERTS}}

- ⚠️ **{{this.gap}}** — blocks Task {{this.task_number}} ({{this.task_name}})
{{/each}}

{{#if NO_ALERTS}}
No critical gap identified. It is safe to start.
{{/if}}

---

## Tasks

<!-- Only include the schema task when the extraction indicates a database. -->
### Task 01 — Database Schema

**Status:** pending
**Reads:** [ERD in `<output_folder>/erd-complete.md` or `<output_folder>/architecture.md`; list `<output_folder>/data-dictionary.md` if it exists]
**Builds:** migrations, schema, and the data access layer from the selected stack, including raw SQL where applicable.
**Done when:** All the tables of the ERD exist with correct types, constraints, and foreign keys
**Tests first:** tests that prove the criterion above, written and seen to fail before the code
**Alert:** [if evidence for the schema is missing, state the blocking gap; keep `pending`]

---

### Task 02 — Domain Entities

**Status:** pending
**Reads:** `_reversa_sdd/domain.md`, `_reversa_sdd/data-dictionary.md`
**Builds:** entities, value objects, domain validations
**Done when:** All the entities implemented with the business rules described
**Tests first:** tests that prove the criterion above, written and seen to fail before the code

---

### Task 03 — State Machines

**Status:** pending
**Reads:** `_reversa_sdd/state-machines.md`
**Builds:** implementation of the state flows of each entity
**Done when:** All the documented states and transitions are implemented
**Tests first:** tests that prove the criterion above, written and seen to fail before the code
**Note:** Skip this task if `_reversa_sdd/state-machines.md` does not exist

---

<!-- COMPONENT_TASKS_START -->
<!-- The Reconstructor inserts here one task per unit, in the bottom-up order determined by dependencies.md -->
<!-- Example of a unit task: -->

### Task 04 — [Unit Name]

**Status:** pending
**Reads:** `_reversa_sdd/[unit]/requirements.md`, `_reversa_sdd/[unit]/design.md`, `_reversa_sdd/[unit]/tasks.md`, `_reversa_sdd/dependencies.md`
**Builds:** [module path according to the stack]
**Done when:** [acceptance criterion extracted from requirements.md, "Given/When/Then" field]
**Tests first:** tests that prove the criterion above, written and seen to fail before the code
**Alert:** [if there is an associated gap, describe it here]

<!-- COMPONENT_TASKS_END -->

---

<!-- Only include the API task if there are relevant OpenAPI files. -->
### Task {{API_N}} — API Layer

**Status:** pending
**Reads:** `_reversa_sdd/openapi/[list of files]`
**Builds:** endpoints, controllers, middlewares, authentication
**Done when:** All the endpoints respond according to the OpenAPI contracts
**Tests first:** tests that prove the criterion above, written and seen to fail before the code

---

<!-- Only include the flows task if there are relevant user stories. -->
### Task {{STORIES_N}} — User Flows

**Status:** pending
**Reads:** `_reversa_sdd/user-stories/[list of files]`
**Builds:** end-to-end integration, complete user flows
**Done when:** All the acceptance criteria of the user stories are satisfied
**Tests first:** tests that prove the criterion above, written and seen to fail before the code
