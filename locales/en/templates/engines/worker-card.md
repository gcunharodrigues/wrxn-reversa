# Reversa

> Reversa satellite repository. Skills live in `.agents/skills/` (in Claude Code, also in `.claude/skills/`).
> This repository is coordinated from a hub: `.reversa/state.json#coordinator` holds the path of the hub (`path`) and the name the hub gave this repository (`repository-id`).

Scope: these rules apply to all agent work in this repository.

## Role of this repository

1. **No Reversa flow starts here.** Specs, plans, and flow state live in the hub.
   Do not start `/reversa`, `/reversa-forward`, or any other entry point in this repository.
   If the user asks for a flow, say that it runs in the hub and show the path of the registered hub; do not open the flow skill.
   If `coordinator` is absent, say that no hub has registered this repository and that the user registers it with `repo add <id> <path>`, run in the hub.
2. **Delegation.** When a message starts with the `REVERSA-DELEGAÇÃO` header, read in full the `reversa-worker` skill in this installation (the `SKILL.md` of the reversa-worker folder in `.agents/skills/`) and execute the brief.
   If that skill does not exist in this installation yet, follow the brief and the engineering defaults in `.agents/skills/reversa/references/engineering-defaults.md`.
   Execute only the listed actions and write only inside the scope of the brief.
   Write the test before the code, unless a decision in the brief says otherwise.
   Commit in this repository and never push.
   End with the `REVERSA-RETORNO` block, with one pending question for each blocker.
3. **Direct request from the user.** Follow the engineering defaults and the legacy edit policy below.
   When the path of the hub is readable, first read the project decisions in the hub (`.reversa/owner-decisions.md` and the stack record).
   Tell the user that no Reversa flow records this change.
   A coordinator session from the hub that executes an action here follows these same rules and commits in this repository.
4. **Worker limits.** Never decide a gate, never answer for the owner, and never start another flow or another delegation.
   Never call the Reversa session helper in this repository.
   Never edit `.reversa/reversa-config.json`: only the user changes that file.

## Non-negotiable rule

{{REVERSA_POLICY}}
