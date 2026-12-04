# Reconstruction Plan — {{PROJECT_NAME}}

**Spec source:** migration
**Target paradigm:** {{PARADIGM}}
**Topology:** {{TOPOLOGY}}
**Stack:** {{STACK}}
Stack target: migration
**Owner decisions:** {{OWNER_DECISIONS}}

Source: [Migration target](stack.md#migration-target), or the approved migration brief on older installations.
**Strategy:** {{STRATEGY}}
**Generated on:** {{DATE}}
**Status:** {{TOTAL}} tasks | {{DONE}} done | {{PENDING}} pending

---

## Preflight alerts

> Review before starting. DEFERRED TO CODING items (`REFERIDOS À CODIFICAÇÃO` in Portuguese artifacts) in `ambiguity_log.md` that affect specific tasks are marked.

{{#each PREFLIGHT_ALERTS}}

- ⚠️ **{{this.item}}** — affects Task {{this.task_number}} ({{this.task_name}}). Origin: `_reversa_sdd/migration/ambiguity_log.md`
{{/each}}

{{#if NO_ALERTS}}
No blocking item. You can start.
{{/if}}

---

## Tasks

### Task 01 — New Project Setup

**Status:** pending
**Reads:** `_reversa_sdd/migration/topology_decision.md`, `_reversa_sdd/migration/paradigm_decision.md`
**Builds:** initial folder/module structure, base configuration, minimal dependencies
**Done when:** The skeleton of the new repository matches the approved topology and the chosen paradigm
**Tests first:** tests that prove the criterion above, written and seen to fail before the code

---

### Task 02 — Target Database Schema

**Status:** pending
**Reads:** `_reversa_sdd/migration/target_data_model.md`
**Builds:** migrations, schema, and the data access layer from the selected target, including raw SQL where applicable.
**Done when:** All the tables/collections of the target data model exist with correct types, constraints, and relationships
**Tests first:** tests that prove the criterion above, written and seen to fail before the code

---

### Task 03 — Data Migration Plan

**Status:** pending
**Reads:** `_reversa_sdd/migration/data_migration_plan.md`, `_reversa_sdd/migration/target_data_model.md`
**Builds:** ETL scripts/jobs, integrity validations, rollback
**Done when:** Migration scripts tested on a representative volume, validations match the plan
**Tests first:** tests that prove the criterion above, written and seen to fail before the code
**Note:** Skip if the strategy in `migration_strategy.md` does not involve data migration (e.g. new system from scratch with no legacy data)

---

### Task 04 — Target Domain Entities

**Status:** pending
**Reads:** `_reversa_sdd/migration/target_domain_model.md`, `_reversa_sdd/migration/target_business_rules.md`
**Builds:** entities, value objects, aggregates, business rules
**Done when:** Domain implemented according to the target model, business rules covered by tests
**Tests first:** tests that prove the criterion above, written and seen to fail before the code

---

<!-- MODULE_TASKS_START -->
<!-- The Reconstructor inserts here one task per module identified in target_architecture.md, in dependency order. -->
<!-- Example: -->

### Task 05 — [Module Name]

**Status:** pending
**Reads:** `_reversa_sdd/migration/target_architecture.md` (section `[module]`), `_reversa_sdd/migration/target_domain_model.md`, `_reversa_sdd/migration/target_business_rules.md`
**Builds:** [module path according to the approved topology]
**Done when:** [parity criterion extracted from parity_specs.md, if applicable; otherwise, criterion in target_architecture.md]
**Tests first:** tests that prove the criterion above, written and seen to fail before the code
**Alert:** [if there is an associated DEFERRED TO CODING item]

<!-- MODULE_TASKS_END -->

---

### Task {{PARITY_N}} — Parity Validation

**Status:** pending
**Reads:** `_reversa_sdd/migration/parity_specs.md`, `_reversa_sdd/migration/parity_tests/[list of .feature files]`
**Builds:** parity test suite running against legacy and new, divergence report
**Done when:** All the critical flows defined in parity_specs.md pass on both systems with equivalent results
**Tests first:** tests that prove the criterion above, written and seen to fail before the code

---

### Task {{CUTOVER_N}} — Cutover

**Status:** pending
**Reads:** `_reversa_sdd/migration/cutover_plan.md`
**Builds:** cutover scripts/checklists, traffic switch, executable rollback plan
**Done when:** The new system receives traffic according to the plan and the legacy system can be shut down/frozen as decided
**Tests first:** tests that prove the criterion above, written and seen to fail before the code
