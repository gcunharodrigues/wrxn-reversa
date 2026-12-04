# Step 3, Specs organization

This step happens immediately after the user chooses the `doc_level` (Essential / Complete / Detailed) and before the Archaeologist is invoked. It is the moment when Reversa decides and persists the structure in which the specs will be generated.

## 1. Decide whether to show the menu

Read, in this order, and merge key by key (full precedence for `config.user.toml`):

1. `.reversa/config.toml`, section `[specs]` (config managed by Reversa)
2. `.reversa/config.user.toml`, section `[specs]` (manual override by the user)

The merge is evaluated per key: each key present in `config.user.toml` replaces the matching key in `config.toml`. Absent keys still come from `config.toml`.

The section is considered **decided** when, after the merge, `granularity` is filled in with one of the valid values: `module`, `use-case`, `endpoint`, `hybrid`, `feature`, `custom`.

- **If decided:** skip this whole step. Go straight to the Archaeologist invocation.
- **If not decided** (section absent, or `granularity` empty): present the menu (step 2 below).

### Special case, RF-18

If `granularity` is empty in `config.toml` (or the section was removed) **and** a `[specs]` section exists in `config.user.toml` with any key filled in, warn the user before you show the menu. Use exactly this format:

> "I detected that `.reversa/config.toml` has no specs organization decision, but `.reversa/config.user.toml` contains an override in `[specs]`. The override will stay active after your choice and can overwrite fields that you decide now.
>
> Current override in `config.user.toml`:
> [list keys and values]
>
> Do you want to proceed with the menu anyway? (y/N; `s` also works)"

Wait for an explicit affirmative answer before you go on to the menu. An empty or negative answer aborts without persisting anything.

## 2. Present the menu

Read `.reversa/context/surface.json` → `organization_suggestion`. Use the `granularity` field to pre-select the suggested option and the `rationale` field to show the reason.

If `surface.json` does not have `organization_suggestion` filled in (the Scout did not run or failed), show the menu with no Scout suggestion, pre-select option 1 as `(recommended)`, and tell the user that there is no suggestion.

Use exactly this format (language following `chat_language` from `state.json`, example below in English):

```
How do you want to organize the specs of this project?

The Scout analyzed the legacy system and suggests: [translation of the suggested granularity].
Reason: [organization_suggestion.rationale]

  [1] [marker] By code module
  [2] [marker] By use case
  [3] [marker] By endpoint/contract
  [4] [marker] Hybrid (module at the root, nested use cases)
  [5] [marker] By features (the Scout lists the discovered features)
  [6] [marker] Custom

Choice (a blank reply or "ok" accepts the pre-selected option):
```

Where `[marker]` is `*` (asterisk) on the pre-selected option and a space on the others. Add `(suggested)` next to the pre-selected option.

Mapping of the 6 options to the `granularity` value:

| Option | `granularity` |
|-------|---------------|
| 1 | `module` |
| 2 | `use-case` |
| 3 | `endpoint` |
| 4 | `hybrid` |
| 5 | `feature` |
| 6 | `custom` |

### Accept the input

- A blank reply, or "ok": accepts the pre-selected option.
- Number from 1 to 6: accepts the matching option.
- Any other input: ask again without persisting anything.
- A request to cancel: abort the execution and do not persist anything (EC-02).

### Option 6, custom

If the user chooses 6, open the following prompt:

> "What are the names of the first-level folders? List them separated by commas or one per line (minimum 1)."

Accept the input, sanitize each name (remove characters forbidden by the OS file system, discard empty names). If the resulting list is empty, repeat the prompt (EC-07). The names go to `custom_folders`.

## 3. Detect a conflict with a structure already on disk (RF-11)

Before you persist the decision, check whether a specs structure is already materialized in `<output_folder>/` (defined in `state.json`).

If the output folder has subfolders that match a granularity different from the one chosen now (for example, `endpoint` was chosen but the disk has folders that look like `module`), show a warning that compares the two structures and ask for confirmation:

> "I detected that specs already exist, generated with the **[old]** structure in `<output_folder>/`. You now chose **[new]**, which differs from the previous one.
>
> I will create the new structure in parallel, without touching the previous one. Existing specs stay preserved.
>
> Confirm? (y/N; `s` also works)"

Wait for an explicit affirmative answer. A negative answer aborts without persisting.

The detection is heuristic and best-effort: compare top-level subfolder names with the modules identified by the Scout (`module`), with URIs/routes (`endpoint`), with features (`feature`), etc. When the heuristic cannot decide clearly, do **not** show the warning (this avoids a false positive).

## 4. Persist the decision (RNF-03, single write)

Update `.reversa/config.toml`, section `[specs]`, with:

```toml
[specs]
layout = "feature-folder"
granularity = "<user's choice>"
custom_folders = [<list>]   # only when granularity == "custom", otherwise []
scout_suggestion = "<organization_suggestion.granularity from surface.json>"
decided_at = "<ISO 8601 UTC timestamp, example 2026-05-03T14:32:00Z>"
```

Rules:

- **Persistence:** use `write` with the current hash of `.reversa/config.toml` and the TOML outside `[specs]` preserved.
- **scout_suggestion is immutable** (RF-14): if the `[specs]` section already existed but had `granularity` empty and `scout_suggestion` filled in, preserve `scout_suggestion`. On a first run, copy the current value of `organization_suggestion.granularity` from `surface.json`.
- **Non-destructive:** preserve any key/section that you are not explicitly updating. Do not touch `[project]`, `[user]`, `[output]`, `[agents]`, `[engines]`, `[analysis]`, or other sections.
- **Do not change `.reversa/config.user.toml`.** That file belongs to the user.
- **IO failure** (disk full, no permission, EC-06): show a clear error, do not create spec folders, do not consider the choice confirmed. The user can try again on the next run.

## 5. Flow continuation

After successful persistence, proceed with the Archaeologist invocation according to `plan.md`. The decision is available to all agents that write specs.

## 6. Manual re-presentation (RF-17)

There is no dedicated CLI flag to reconfigure. The user brings the menu back by manually removing the `[specs]` section from `.reversa/config.toml` (or emptying `granularity`). On the next run, this step detects the "not decided" state and runs again.

## Folder language (RF-10)

The names that Reversa uses for the feature folders follow `doc_language` from `state.json`. Do not ask about language in this step. In a `pt-br` installation, the folders come out in pt-br; in `en`, in English.

## Checklist before advancing

- [ ] Read `[specs]` from `config.toml` and merge with `config.user.toml` key by key
- [ ] If already decided, skip the step
- [ ] If there is an override in `config.user.toml` but `config.toml` is empty, show the RF-18 warning
- [ ] Read `organization_suggestion` from `surface.json`
- [ ] Show the menu with the suggestion pre-selected
- [ ] Accept a blank reply or "ok", a number from 1 to 6, or cancellation
- [ ] If option 6, collect `custom_folders`
- [ ] Detect a conflict with the structure on disk and ask for confirmation
- [ ] Single write of `config.toml`
- [ ] Preserve `scout_suggestion` on re-runs with a partial section
- [ ] Proceed to the Archaeologist
