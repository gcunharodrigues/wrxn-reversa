# Step 2 — Session resume

## 0. Ownership and check for a migration in progress

Before you resume, read `modo-de-execucao.md` in this folder and inspect ownership. If it does not belong to this session, show the position and apply the transfer before you act: if the heartbeat is older than 30 minutes, or the user says the earlier session is closed, transfer and tell the user in one line; ask for confirmation only when the heartbeat is recent. If it belongs to this session, reread the `SKILL.md` of the installed phase and check the artifacts before you offer to continue.

Before anything else, read `.reversa/state.json` only to resolve `output_folder` (default `_reversa_sdd`).

Check whether `<output_folder>/migration/.state.json` exists. If it does not exist, skip this section and go on to section 1.

If it exists, read the file and classify the migration state:

| Condition | State |
|----------|--------|
| `pendingAgents.length > 0` or `currentAgent.agent` different from `null` | in progress |
| `currentAgent.status == "awaiting_user_approval"` | intra-agent pause pending |
| `pendingAgents.length == 0`, `currentAgent.agent == null`, and `<output_folder>/migration/handoff.md` exists | completed |

If the state is **completed**, skip this section (the migration already finished, nothing to ask) and go on to section 1.

If the state is **in progress** or **intra-agent pause pending**, present the question to the user before anything else:

> "[Name], I found a **migration in progress** in `<output_folder>/migration/`.
>
> - Completed: <N> of 6 agents (<list of completedAgents>)
> - Pending: <list of pendingAgents>
> - Current state: <currentAgent.agent or \"waiting for human approval\">
>
> How do you prefer to continue:
>
> 1. **Resume the migration**: go back to the Migration Team from where it stopped
> 2. **Resume the Reversa flow**: continue discovery/forward, ignore the migration for now
> 3. **Cancel**: end this session without changing anything
> 4. **Other**: describe what you prefer to do
>
> Use the engine's interactive menu mechanism (in Claude Code, `AskUserQuestion`); in engines without menu support, ask the user to type the number 1–4 or free text."

Wait for the answer. DO NOT choose on your own.

- If **1**: end `/reversa` here with the final instruction:
  > "To resume the migration, type `/reversa-migrate`. It detects the saved state and offers the resume options."
  
  DO NOT activate `reversa-migrate` automatically; let the user type it (Reversa's explicit handoff pattern).
- If **2**: proceed with section 1 of this step normally.
- If **3**: end without doing anything.
- If **4** (free text): interpret the user's intent and offer the best possible route, without inventing new flows. If the intent is ambiguous, ask the question again once before you decide.

## 1. Read the state

Read `.reversa/state.json` and `.reversa/plan.md`.

## 2. Version check

Use `package_name` from `.reversa/state.json`; in old installations without the field, use `reversa`.
Compare `.reversa/version` with `https://registry.npmjs.org/<package_name>/latest`.
If a newer version exists, suggest `npx <package_name>@latest update`.

## 3. Greeting

Say: "[Name], welcome back to Reversa! 🎼"

## 4. Progress summary

Show:

- ✅ Completed phases (field `completed` of state.json)
- 🔄 Current phase (field `phase`) with the last task recorded in `checkpoints`
- ⏳ Next phases (field `pending`)

Example:
> "Current progress:
> ✅ Reconnaissance completed
> 🔄 Excavation in progress — modules `auth` and `orders` analyzed, `payments` and `users` pending
> ⏳ Interpretation, Generation, Review"

## 5. Gap answer mode

If `answer_mode` is `"file"`:
> "Remember: fill in your answers to the questions in `_reversa_sdd/questions.md`. Tell me when you finish."

If `answer_mode` is `"chat"` (default):
> Continue normally — I will ask the questions here in the chat.

## 6. Confirmation

Ask only: "Do we continue from where we stopped? (CONTINUE to go on; `CONTINUAR` also works)"

After confirmation, resume the first item still pending according to the plan, the checkpoint, and the existing artifacts. If the verifiable checkpoint of a completed item exists without the marker in the plan, correct the marker before you continue, with a direct edit by the owner session or through the helper. Do not assume acceptance from `CONTINUE`.

**🚫 Do not offer to clear the context and come back (for example, `/clear` + `/reversa`) at this moment.** The user just resumed the session; asking to clear and reopen now is redundant. The pause prompt between phases (described in `SKILL.md`, section "Preventive checkpoint between phases") applies only **after** an agent completes work inside this session, never in the resume greeting itself.

See `references/checkpoint-guide.md` for the rules for writing to state.json.
