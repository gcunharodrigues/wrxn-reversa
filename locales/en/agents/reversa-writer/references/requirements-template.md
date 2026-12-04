# [Unit Name]

> Template of the `requirements.md` file. Focuses on WHAT the unit does, not on how.

## Overview

[What it is, which problem it solves, 2 to 3 lines]

## Responsibilities

- [Responsibility 1]
- [Responsibility 2]

## Business Rules

- [Rule 1] 🟢
- [Rule 2] 🟡
- [Unknown behavior] 🔴

## Functional Requirements

| ID | Requirement | Priority | Acceptance Criterion |
|----|-----------|-----------|-------------------|
| RF-01 | [Description] | Must | [How to validate] |
| RF-02 | [Description] | Should | [How to validate] |

## Inherited interaction behavior

For units with a UI, list the `IC-*` IDs, the scope, and the applicable exceptions.
In the acceptance criteria, describe the observed trigger and the result for the user.

## Non-Functional Requirements

| Type | Inferred requirement | Evidence in the code | Confidence |
|------|--------------------|---------------------|-----------|
| Performance | [e.g. 30s timeout on external calls] | `path/file.ext:line` | 🟢 |
| Security | [e.g. mandatory authentication on the route] | `path/file.ext:line` | 🟡 |
| Scalability | [e.g. use of Redis cache] | `path/file.ext:line` | 🟢 |
| Availability | [e.g. automatic retry on failure] | `path/file.ext:line` | 🟡 |

> Inferred from the code. Validate with the operations team.

## Acceptance Criteria

```gherkin
Given [precondition]
When [action]
Then [expected result]

Given [error condition]
When [invalid action]
Then [expected failure behavior]
```

## Priority (MoSCoW)

| Requirement | MoSCoW | Rationale |
|-----------|--------|---------------|
| [Main responsibility] | Must | Critical path, called in every flow |
| [Core business rule] | Must | Business rule with no fallback |
| [Secondary functionality] | Should | Important but with an alternative |
| [Edge case] | Could | Rarely triggered |

> Priority inferred from call frequency and position in the dependency chain.

## Code Traceability

| File | Function / Class | Coverage |
|---------|-----------------|-----------|
| `path/file.ext` | `ClassName` | 🟢 |
