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
- Replace a bundled skill file that differs from the bundle and keep the previous content in `.reversa/_backup/`.
- Keep such files only when the user passes `--keep-edits`.
- Preserve files the bundle does not ship, edited instruction blocks, and edited templates, and report them in the preview.
- Do not modify an installation while a Reversa flow owns the checkout.
- Keep the vendored Impeccable bundle unchanged outside its upstream sync process.
- Keep project trust, harness settings, and hook activation under user control.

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

## Release workflow

1. Confirm that the owner authorized the npm release.
2. Verify that `origin` points to `https://github.com/gcunharodrigues/wrxn-reversa.git`.
3. Check that the release will fast-forward `origin/main` without publishing unrelated commits.
4. Check the current npm `latest` version.
5. Select a SemVer version appropriate to the change.
6. Update `package.json` and both root version entries in `package-lock.json`.
7. Create a release commit that contains only the release changes.
8. Build and verify the tarball from that exact commit.
9. Publish that tarball as `wrxn-reversa` with the `latest` tag.
10. Let the account owner complete any npm authentication or provider approval.
11. Confirm that the public `latest` version and integrity match the verified tarball.
12. Push the exact verified release commit to `origin/main` after every authorized npm release.
13. Confirm that `origin/main` contains the release commit.
14. Report the npm version and Git commit together.

- The owner authorizes the post-release push only to this repository's `origin/main` as part of the authorized npm release.
- Do not force-push or push to `upstream`.
- Stop if the remote branch diverges or the push would include unrelated commits.
- Do not push unrelated work to fix a blocked release push.
- Report an npm release and a failed Git push separately.
- Do not retry an accepted npm upload while waiting for the registry to expose it.
- Do not publish an npm package or push just because a local task is complete.
