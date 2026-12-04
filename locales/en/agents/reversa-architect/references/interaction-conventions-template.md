# Interaction and persistence conventions

Use this checklist at any documentation level when there is UI.
Record the behavior of the project, not a generic recommendation.

| ID | Convention | Observed behavior | Coverage | Exceptions | Evidence | Confidence | Applicable to new work |
|---|---|---|---|---|---|---|---|
| IC-01 | Persistence trigger | | | | | | |
| IC-02 | Persistence granularity and operation | | | | | | |
| IC-03 | Unsaved changes and protection on exit | | | | | | |
| IC-04 | Validation timing | | | | | | |
| IC-05 | Error feedback | | | | | | |
| IC-06 | Success feedback | | | | | | |
| IC-07 | Optimistic update and rollback | | | | | | |
| IC-08 | Confirmations | | | | | | |
| IC-09 | Navigation | | | | | | |
| IC-10 | Lists: pagination, sorting, and filters | | | | | | |
| IC-11 | Keyboard and focus | | | | | | |
| IC-12 | Loading indicators | | | | | | |
| IC-13 | Concurrency | | | | | | |
| IC-14 | Undo | | | | | | |
| IC-15 | Formatting and input masks | | | | | | |
| IC-16 | Localization | | | | | | |
| IC-17 | Accessibility | | | | | | |

Do not leave cells unanswered.
Use `Unknown` when the evidence is not enough and `Not applicable` only with a justification.
In coverage, state the sample, for example `3 of 5 forms`, or `not measured`.
In exceptions, identify the screen or flow and cite its source; do not turn the majority into a rule for a contrary screen.
In evidence, cite `file:line`, a recording with an excerpt, or a user report, distinguishing these sources.
Use 🟢 for a cross-cutting convention if there is a shared implementation with observed consumers, or three cited occurrences with reviewed exceptions.
Use 🟡 for an inference and 🔴 for a gap.
A static image does not confirm when the screen saves or validates.
In new work, indicate where the pattern applies and reuse the ID in the spec; require approval for a deviation.
