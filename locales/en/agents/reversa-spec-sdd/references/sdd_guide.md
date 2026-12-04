# Methodology Guide — Spec-Driven Development

## What is SDD?

Spec-Driven Development is the practice of writing a detailed behavior specification **before** writing any code. The spec answers **what** the system must do — not **how** to implement it.

Do not confuse it with:

- **TDD** (Test-Driven Development): writes tests before the code — complementary to SDD
- **DDD** (Domain-Driven Design): architectural pattern — independent of SDD
- **BDD** (Behavior-Driven Development): focus on behaviors with Gherkin — a subset of SDD

---

## Fundamental Principles

### 1. Behavior, not Implementation

The spec describes the observable behavior, not the internal implementation.

❌ Bad: "The system must use Redis to cache the sessions"
✅ Good: "The system must keep the user's session active for 30 days on devices where the user checked 'remember me'"

The implementation (Redis, JWT, database) is a technical decision of the implementer — not of the spec.

### 2. Ambiguity = Future Bug

Every ambiguity in the spec becomes a bug, an alignment meeting, or a PR discussion in the future. Make ambiguities explicit with `⚠️ ABERTO:` — a visible open item is better than a silent assumption.

### 3. Non-Goals are as important as Goals

"What we are not going to do" prevents scope creep, aligns expectations, and speeds up decisions. A feature without non-goals tends to grow indefinitely.

### 4. The Spec is a Living Contract

The spec changes as the understanding evolves — and that is healthy. What matters is that the changes are recorded (Decision Log) and that all stakeholders are aligned with the current version.

### 5. LLM-Readiness

A good modern spec must be readable by the LLMs that will help implement it. This means:

- Numbered requirements (traceable IDs)
- Explicit behaviors, not implicit ones
- Documented edge cases (LLMs do not guess extreme cases)
- Business context included (the "why" helps to make good implementation decisions)

---

## The SDD Cycle

```
Idea/Problem
      ↓
  Interview   ←──────────────────────┐
      ↓                              │
  Spec Draft                         │
      ↓                              │
  Evaluation (Score)                 │
      ↓                              │
  Score < 80? ──── Yes ──── Identify gaps
      ↓ No
  Spec Approved
      ↓
  Implementation
      ↓
  Spec vs. Code (final validation)
```

---

## When to Write the Spec

| Feature size | Recommendation |
|-------------------|--------------|
| Bug fix | No spec needed |
| Small improvement (< 1 dev day) | Minimal spec: goals + main requirements |
| New feature (1–5 days) | Complete spec, but concise |
| Complex feature (> 5 days) | Complete spec + review by 2+ people |
| New system | Architecture spec + specs per feature |

---

## Requirement Priorities (MoSCoW)

| Priority | Meaning | Decision if it does not fit the deadline |
|-----------|-------------|-------------------------------|
| **Must** | Mandatory — it does not ship without this | Blocks the release |
| **Should** | Important — but there is a workaround | Postpones to the next version |
| **Could** | Nice-to-have | Drops it if necessary |
| **Won't** | Consciously out of scope | Documents it as a Non-Goal |

---

## Common Anti-Patterns

### "Spec like a big-company PRD"

50-page specs that nobody reads. Prefer concise specs that cover the essentials clearly.

### "Spec as a list of technical tasks"

"Create the users table, add the POST /auth endpoint, integrate with OAuth..." — that is an implementation plan, not a spec. The spec speaks in behavior.

### "Verbal spec / spec on Slack"

Decisions made in conversation with no record get lost and generate conflicts. Every spec must exist as a written document.

### "Spec that never changes"

Frozen specs that do not reflect the reality of what was implemented. The spec must be updated when the implementation diverges intentionally.

### "Silent Open Questions"

Assuming answers to unanswered questions. Always use `⚠️ ABERTO:` and resolve before implementing.

---

## SDD Vocabulary

| Term | Definition |
|-------|-----------|
| **Spec** | Document that describes the expected behavior of a feature |
| **RF** | Functional Requirement (*Requisito Funcional*) — what the system must do |
| **RNF** | Non-Functional Requirement (*Requisito Não-Funcional*) — how the system must behave (performance, security...) |
| **Goal** | Objective that the feature must achieve |
| **Non-Goal** | What is explicitly out of scope |
| **Edge Case** | Boundary or non-obvious case that the system must handle correctly |
| **Happy Path** | The main and most common flow of use |
| **Acceptance Criterion** | Verifiable condition that defines when a requirement is implemented |
| **Open Question** | Unresolved question that can impact the design |
| **Decision Log** | Record of important decisions and why they were made |
