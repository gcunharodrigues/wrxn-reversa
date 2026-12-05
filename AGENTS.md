# Repository instructions

## Project and setup

- This repository publishes `wrxn-reversa`, a fork of `sandeco/reversa`.
- Use Node.js 18.20.2 or later.
- Run `npm ci` to install dependencies.
- Use `bin/reversa.js` for the CLI entry point and `lib/` for CLI and installer code.
- Use `agents/` for bundled skills and `templates/` for installed templates.
- Portuguese is the source language of both trees; `locales/<lang>/` holds translation overlays.
- When you change a Portuguese source file, update its overlay in the same change and follow `locales/README.md`.
- Use `scripts/` for verifiers and `docs/` for public documentation.
- Treat `docs/relatorios/` as local reports, not release content.

## Installer and compatibility

- Use `.agents/skills/` as the canonical skill discovery path.
- Preserve safe checkout-local aliases and engine-specific discovery paths.
- Use checkout state and manifest hashes to identify files the installer owns.
- On update, replace every Reversa file that differs from the bundle: skills, templates, hook scripts, native agents, and an edited Reversa block.
- Ask whether to save a backup before replacing; write it as one archive, `.reversa/_backup/<timestamp>.tar.gz`; keep local versions only with `--keep-edits`.
- Treat `install` over an existing installation as `update`.
- Preserve project configuration, files the bundle does not ship, and the user's text outside the Reversa block.
- On uninstall, remove every file Reversa installed, edited or not, and every file inside a Reversa skill folder; offer a backup first, written as `_reversa_backup/<timestamp>.tar.gz`.
- On a fresh install, offer to restore from the latest uninstall backup.
- Do not modify an installation while a Reversa flow owns the checkout.
- A satellite installation (`--role=satellite`) gets the skills, the worker card, and the legacy edit policy, and no specs, plan, or flow files; keep the role on `update`, `add-engine`, `status`, and `uninstall`.
- Change the role of an installation only with `role set`; write `.reversa/repositories.json` only through the `repo` command, which the owner runs in the hub.
- Keep the session helper free of dependencies, with one job per module in `agents/reversa/scripts/lib/`.
- The session helper never writes in, or changes the Git state of, a repository other than the hub.
- Put a procedure that spans several skills in a shared reference and link to it from each skill with one line; do not repeat it in the skills.
- Keep the vendored Impeccable bundle unchanged outside its upstream sync process.
- Keep project trust, harness settings, and hook activation under user control.
- Make each interactive command self-contained for the task it names.
- Present all applicable choices in that command, with clear effects and safe defaults, before applying the change.
- Do not require a follow-up command to complete a choice that belongs in installation or update.
- Keep standalone commands for later changes, and preserve any approval that the harness or provider requires.

### Update an original Reversa installation

- Run `npx wrxn-reversa@<version> update` from the installed project's root.
- Use the intended published version in place of `<version>`.
- Do not uninstall the original Reversa before an in-place update.
- Back up project state, local changes, and ignored outputs before the update.
- Review each `Replace` and `Keep` item before confirming the preview.
- Use `add-engine` to add OMP or another engine to an existing installation.

## Verification

- Run the smallest checks that cover the change while developing it.
- Run `npm run verify` before an npm release.
- Run `mkdocs build --strict` for public documentation changes.
- Keep every Markdown line under 2,000 characters and every agent-read Markdown file at or under 25,000 bytes; `node scripts/verify-markdown.mjs` checks both.
- Run `npm run lint:md` for Markdown changes; `.markdownlint-cli2.jsonc` holds the rules.
- Enable the pre-commit hook once per clone with `git config core.hooksPath .githooks`.
- For installer changes, test the affected paths in a temporary project.
- For releases, test installation from the actual npm tarball.

### Bounded independent review

- Give a read-only reviewer subagent the exact delivery for one initial review.
- Require each finding to include a severity (`high`, `medium`, or `low`) and `file:line`.
- Fix every reported high and medium finding.
- List any low cosmetic findings left open in the delivery return.
- Ask the reviewer to recheck only the findings it reported, without looking for new problems.
- Keep a finding open when its fix is missing, incomplete, or breaks the same behavior.
- The reviewer returns only open findings.
- Repeat the fix and targeted recheck until every reported high and medium finding is closed.
- Pass the delivery when that condition holds.

### End-to-end dry run

- Before a release with a large change to the skills, run the end-to-end dry run in `scripts/dry-run/README.md`.
- A large change alters several skills, a shared reference, a flow step or gate, skill references, a language, or what the installer writes.
- Build the sandboxes with `node scripts/dry-run/build-sandboxes.mjs <empty-target-dir>` and start one fresh agent per sandbox with `scripts/dry-run/brief.md`.
- Confirm each finding against the skill text and compare it with the release baseline.
- Record pre-existing defects in the backlog; they do not block the release.
- Block the release only on scenario failures caused by regressions introduced by the release.
- Fix regressions in the source and overlay and rerun the affected sandboxes.
- Report the sandboxes run, the findings fixed, and the findings left open with the reason.
- Do not call the flows verified when only `npm run verify` ran.

## Release workflow

1. Confirm that the owner authorized the npm release.
2. Verify that `origin` points to `https://github.com/gcunharodrigues/wrxn-reversa.git`.
3. Check that the release will fast-forward `origin/main` without publishing unrelated commits.
4. Check the current npm `latest` version.
5. Select a SemVer version appropriate to the change.
6. Update `package.json` and both root version entries in `package-lock.json`.
7. Create a release commit that contains only the release changes.
8. Build and verify the tarball from that exact commit.
   Apply bounded independent review to the release diff, including version metadata, release notes, and the built tarball file list.
9. Publish that tarball as `wrxn-reversa` with the `latest` tag.
10. Open the npm approval page and let the account owner complete authentication or approval.
11. Confirm that the public `latest` version and integrity match the verified tarball.
12. Push the exact verified release commit to `origin/main` after every authorized npm release.
13. Confirm that `origin/main` contains the release commit.
14. Report the npm version and Git commit together.

- After the owner authorizes a release, run the Git, npm, and installation checks with the existing machine tools.
- Start `npm publish` in an interactive terminal so the npm CLI can open the approval page.
- Ask the owner only to complete the provider approval when existing tools can do the remaining work.
- Do not request passwords, tokens, or one-time codes in chat.
- Push only to this repository's `origin/main` as part of the authorized npm release.
- Push a release tag only when the owner explicitly authorized that tag.
- Do not force-push or push to `upstream`.
- Stop if the remote branch diverges or the push would include unrelated commits.
- Do not push unrelated work to fix a blocked release push.
- Report an npm release and a failed Git push separately.
- Do not retry an accepted npm upload while waiting for the registry to expose it.
- Do not publish an npm package or push just because a local task is complete.
