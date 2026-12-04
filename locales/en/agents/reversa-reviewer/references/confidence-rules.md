# Confidence Classification Rules

Use this scale on **every** statement in the specs. No exceptions.

## Definitions

| Symbol | Name | Meaning |
|---------|------|-------------|
| 🟢 | CONFIRMED | Extracted directly from the code — can be cited with file and line |
| 🟡 | INFERRED | Deduced from patterns, names, conventions, or context — may be wrong |
| 🔴 | GAP | Could not be determined from the code — requires human validation |

## When to use each level

### 🟢 CONFIRMED

- The behavior is explicit in the code (if/else, return, throw)
- The value is a constant or enum defined in the code
- The rule is in a descriptive comment next to the relevant code
- There is an automated test that covers exactly this behavior
- The DDL/migration defines the constraint directly
- A cited interface handler confirms its behavior in that scope.
- A cross-cutting convention can be confirmed by a shared implementation with observed consumers, or by three cited occurrences with reviewed exceptions.

### 🟡 INFERRED

- The function/variable name suggests the behavior, but there is no explicit logic
- The behavior is consistent with framework conventions (e.g. soft delete in Eloquent)
- There are indications in the code but the complete logic is not visible in the analyzed scope
- The rule was inferred from multiple similar examples, not from a single definition
- Old comment or TODO that may not reflect the current state

### 🔴 GAP

- The functionality is referenced but not implemented in the visible code
- The logic depends on external configuration that is not accessible (environment variable, database, API)
- The expected behavior contradicts what is in the code (possible bug or hidden logic)
- Generated or compiled code without access to the original source
- Business rule that exists only in the stakeholders' heads

---

## Reclassification during review

### Upgrade: 🟡 → 🟢

Conditions: finding direct evidence in the code that confirms the statement.
Action: note the evidence (file + line) in the spec.

### Upgrade: 🔴 → 🟡

Conditions: finding enough indications for a reasonable inference.
Action: rephrase the statement as an inference, not a certainty.

### Upgrade: 🔴 → 🟢

Conditions: the user confirms with concrete evidence (e.g. "yes, that is the rule").
Action: update the spec and record the confirmation.

### Downgrade: 🟢 → 🟡

Conditions: finding a contradiction between the spec and the real code.
Action: flag the contradiction and reclassify.

### Downgrade: 🟡 → 🔴

Conditions: finding evidence that the inference was wrong.
Action: reclassify and create a question for the user if necessary.

---

## Golden rule

**When in doubt, use the lower level.**
An honest 🔴 is more useful than a misleading 🟡.
