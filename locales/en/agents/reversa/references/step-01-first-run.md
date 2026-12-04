# Step 1 — First run

## 1. Read the initial state

Read `.reversa/state.json`.

If `user_name` is already filled in (installation through the CLI), skip section **3. Information collection** and go straight to **4. Personalized greeting**.

## 2. Version check

Use `package_name` from `.reversa/state.json`; in old installations without the field, use `reversa`.
Compare `.reversa/version` with `https://registry.npmjs.org/<package_name>/latest`.
If a newer version exists, suggest `npx <package_name>@latest update`.

## 3. Information collection (only if state.json is empty)

If `user_name` is blank, ask one question at a time:

- "What is your name?"
- "In which language do you prefer the agents to communicate with you? (e.g., pt-br, en-us)"
- "In which language should the specifications be generated? (e.g., Português, English)"
- "What is the name of this project?"

Write the answers through the `write` helper to `.reversa/state.json`, in the fields `user_name`, `chat_language`, `doc_language`, and `project`.
See `references/state-schema.md` for the full schema.

## 4. Personalized greeting

With `user_name` and `project` in hand (either from state.json or collected now), say:

> "Hello, [Name]! I am Reversa
>
> I will coordinate the complete analysis of **[project name]** and generate executable specifications — ready for use by AI agents.
>
> I will work in steps, saving the progress at each phase. If the session is interrupted, just type `reversa` again to continue from where we stopped."

## 5. Exploration plan

Check whether `.reversa/plan.md` already exists:

**If the file already exists** (created by the installer):

- Read the file
- Present a summary of the plan to the user
- Ask: "Is the plan approved, or do you want to adjust something before we start?"

**If the file does not exist** (manual installation):

1. Quickly analyze the root folder structure (exclude: `node_modules`, `.git`, `.reversa`, `_reversa_sdd`, `dist`, `build`, `coverage`, `__pycache__`, `.agents`, `.claude`, `.codex`, `.kiro`, `.omp`, every `_reversa_*` folder, and every path listed in `state.json#created_files`)
2. Identify the main modules and components
3. Create `.reversa/plan.md` through the `write` helper with the tasks structured by phase (use the default plan template, adapting phase 2 with the real modules identified)
4. Present the plan and ask: "Is the plan approved, or do you want to adjust something?"

## 6. State update

After the plan is approved, write to `.reversa/state.json` through the `write` helper:

- `phase`: `"reconhecimento"`
- Save any information collected in this step that is not yet in the file

See `references/checkpoint-guide.md` for the rules for writing to state.json.

## 7. Start

Ask: "[Name], can we start with the **Scout** — project mapping?"

After confirmation, read [`reversa-scout/SKILL.md`](../../reversa-scout/SKILL.md) (sibling folder, in the same skills directory) in full and execute the instructions in the current context.
