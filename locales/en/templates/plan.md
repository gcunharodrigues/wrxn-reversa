# Exploration Plan — {{PROJECT}}

> Created by Reversa on {{DATE}}
> Mark each done task as `- [x] ✅ <label>`, or as `- [~] skipped: <reason> — <label>` when the documentation level or the project does not need it.
> You can edit this plan before starting: add, remove, or reorder tasks as needed.

---

## Phase 1: Reconnaissance 🔍

- [ ] **Scout** — Mapping of the folder structure and technologies
- [ ] **Scout** — Analysis of dependencies and package managers
- [ ] **Scout** — Identification of entry points, CI/CD, and configuration

## Spec organization decision 🗂️

> Between the Scout and the Archaeologist, Reversa asks how you want to organize the specs (by module, use case, endpoint, hybrid, by features, or custom). The choice is persisted in `.reversa/config.toml` in the `[specs]` section and will not be asked again in future runs. To show the menu again, remove the section manually.

## Phase 2: Excavation 🏗️

> Reversa fills this section with the real modules after the Scout completes the reconnaissance.

- [ ] **Archaeologist** — Analysis of the modules identified by the Scout

## Phase 3: Interpretation 🧠

- [ ] **Detective** — Git archaeology and retroactive ADRs
- [ ] **Detective** — Implicit business rules and state machines
- [ ] **Detective** — Permission matrix (RBAC/ACL)
- [ ] **Visor** — Interface evidence, only when available; does not block the phase
- [ ] **Architect** — C4 diagrams (Context, Containers, Components)
- [ ] **Architect** — Full ERD and external integrations
- [ ] **Architect** — Spec Impact Matrix
- [ ] **Architect** — Interaction and persistence conventions (`interaction-conventions.md`, if there is a UI, at any level)

## Phase 4: Generation 📝

- [ ] **Writer** — SDD specs per component
- [ ] **Writer** — OpenAPI (if applicable)
- [ ] **Writer** — User Stories (if applicable)
- [ ] **Writer** — Code/Spec Matrix

## Phase 5: Review ✅

- [ ] **Reviewer** — Cross-review of the specs
- [ ] **Reviewer** — Resolution of gaps with the user
- [ ] **Reviewer** — Final confidence report

---

## Independent Agents

> Run these agents when the resources are available — they can run in any phase.

- [ ] **Data Master** — Full analysis of the database
- [ ] **Design System** — Extraction of design tokens

---

## Next step

After the Discovery Team finishes and `_reversa_sdd/` is populated, you can trigger one of the following flows:

- `/reversa-migrate`: orchestrator of the **Migration Team** (Paradigm Advisor → Curator → Strategist → Designer → Screen Translator → Inspector). It generates the specs of the new system. Output in `_reversa_sdd/migration/` and `_reversa_sdd/screens/`.
- `/reversa-reconstructor`: generates a bottom-up plan to reimplement the software from the legacy specs (one task per session).
