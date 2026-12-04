# Plan: Markdown lint and line-length limit

Status: backlog, not started.
Requested by the owner on 2026-12-04, during the skills-language work.

## Goals

1. Lint the Markdown files of this repository with markdownlint, so that malformed Markdown fails a check.
2. Guarantee that every line of every Markdown file is shorter than 2,000 characters.
   Some harnesses fail to read files that contain very long lines.

## Measured state on 2026-12-04

Command: `find agents templates locales docs -name "*.md" | xargs awk 'length($0)>=2000'`.

| Tree | Lines at or above 2,000 characters |
|---|---|
| `agents/` (first-party skills) | 0 |
| `locales/en/` | 0 |
| `docs/` (without `docs/relatorios/`) | 0 |
| `agents/impeccable/` | 13 lines in 3 files |
| `templates/impeccable-agents/` | 2 lines in 1 file |

- The longest line has 5,016 characters (`agents/impeccable/reference/new-work.md:51`).
- All 15 offending lines belong to the vendored Impeccable bundle.
- `markdownlint-cli2` is installed on the owner's machine; the repository has no markdownlint configuration.
- `scripts/verify-locales.mjs` already rejects an overlay line longer than 2,000 characters when the source line is shorter.

## Open decisions for the owner

1. Impeccable: `AGENTS.md` says to keep the vendored bundle unchanged outside its upstream sync.
   Option A: rewrap the long lines inside `scripts/sync-impeccable.mjs`, so each sync reapplies the limit.
   Option B: exempt the vendored trees from the limit and accept the read risk.
   Option C: propose the rewrap upstream.
2. Rule set: which markdownlint rules to enable.
   The skills use long table rows, inline HTML, and repeated headings, so `MD013`, `MD033`, and `MD024` need explicit settings.
3. Scope of the first pass: lint only new and changed files, or fix the whole tree at once.
4. Exact limit: fail at 2,000 characters or more, as stated, or use a lower margin.

## Proposed steps

1. Add `.markdownlint-cli2.jsonc` with the agreed rules and ignore list.
2. Add `scripts/verify-markdown.mjs`: fail when a `.md` line in `agents/`, `templates/`, `locales/`, `docs/`, or the root has 2,000 characters or more.
   A dedicated script keeps the limit enforced even where markdownlint is not installed.
3. Add both checks to `npm run verify` and document them in `AGENTS.md` under Verification.
4. Fix the existing findings, source and overlay together, keeping the line parity that `locales/README.md` requires.
5. Apply the Impeccable decision.
6. Run `npm run verify` and `mkdocs build --strict`.

## Constraints

- A rewrap of a Portuguese source line changes the line count, so its `locales/en/` overlay must change in the same commit.
- Table rows cannot be wrapped; a long row must be shortened or its details moved below the table.
- Installed files are tracked by hash, so reformatted skills appear as `Refresh` in the next `update` preview.
