<!--
Body template for principles.md
Loaded by /reversa-principles.

FILLING RULES:
- Principles are numbered in Roman numerals (I, II, III, ...). Numbering is stable and never recycled.
- Retired principles are NOT deleted; they are marked as "retired on YYYY-MM-DD" and moved to the end.
- Each principle has a short title, a full description, and ONE concrete example of application.
- The "Impact" section lists which templates depend on that principle.
- A principle that records the answer to a decision of owner-decisions.md has the field `**Owner decision.** OD-<n>`; the other principles do not have this field.
- Principles are rare, typically changing less than once a month.
-->

# Project principles

> Project: `<project name>`
> Date of last change: `YYYY-MM-DD`
> Maintained by: `/reversa-principles`

## Active principles

### I. <Short title>

**Description.** <Paragraph of one to three sentences describing the principle in plain language.>

**Example of application.** <Concrete scenario where the principle applies and how it influences the decision.>

**Impact on templates.**

- `requirements-template.md`: <how this principle shapes the content of the requirements>
- `roadmap-template.md`: <how this principle shapes technical decisions>
- `actions-template.md`: <when applicable>

**Created on.** `YYYY-MM-DD`
**Last review.** `YYYY-MM-DD`
**Owner decision.** `OD-<n>` (only when the principle records the answer to an owner decision)

---

### II. <Short title>

**Description.** <...>

**Example of application.** <...>

**Impact on templates.**

- `requirements-template.md`: <...>
- `roadmap-template.md`: <...>

**Created on.** `YYYY-MM-DD`
**Last review.** `YYYY-MM-DD`

---

## Retired principles

<!--
Principles that no longer apply stay here, with their retirement date.
Do not delete them; the history helps explain old decisions.
-->

### <ROMAN NUMERAL>. <Original title>

**Original description.** <text>

**Retired on.** `YYYY-MM-DD`
**Reason.** <why it no longer applies>

---

## Change history

| Date | Operation | Principle | Summary |
|------|----------|-----------|--------|
| YYYY-MM-DD | create | I | Initial version |
| YYYY-MM-DD | add | II | <summary> |
| YYYY-MM-DD | change | I | <summary of the change> |
| YYYY-MM-DD | retire | III | <short reason> |
