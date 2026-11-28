# Release and GitHub Actions

`main` is the default development branch (and source for `website/`). `release` is the only extension release branch. GitHub Releases publish the Chrome, Firefox, and sources ZIP archives; browser store submission is separate.

## Workflows and Configuration

- **[package-extension.yml](../../.github/workflows/package-extension.yml)**: Runs on `pull_request` to `main` and `workflow_dispatch`. Verifies `pnpm compile`, `pnpm check:i18n`, `pnpm test:run`, packages Chrome/Firefox/sources ZIPs, checks `manifest.json` versions, and uploads `extension-packages`.
- **[prepare-release.yml](../../.github/workflows/prepare-release.yml)** (`Prepare Release`): Manually triggered on `main`. Opens a temporary `release-candidate-<sha>` PR into `release`, calls `release-checks.yml`, merges with a merge commit, and cleans up the candidate branch.
- **[release-checks.yml](../../.github/workflows/release-checks.yml)** (`Release Checks`): Runs on `pull_request` to `release` and `workflow_call`. Executes `pnpm compile`, `pnpm check:i18n`, `pnpm test:run`, `pnpm build`, and `pnpm build:firefox`.
- **[release.yml](../../.github/workflows/release.yml)** (`Release`): Manually triggered (`dry-run` defaults to `true`; dispatching from `main` automatically forwards to `release`). Uses `semantic-release` dry-run to predict the next version, builds and verifies ZIPs with `RELEASE_VERSION`, uploads preview artifacts in dry-run mode, or runs `semantic-release` on `dry-run=false` and invokes `sync-release.yml`.
- **[sync-release.yml](../../.github/workflows/sync-release.yml)** (`Sync Release to Main`): Triggered by `release.yml` or manually via `workflow_dispatch` with a published tag (e.g. `v1.0.0`). Opens a `release-sync-<tag>` PR into `main`, tests the merged tree (`compile`, `check:i18n`, `test:run`), merges into `main`, and deletes the temporary branch.
- **[.releaserc.json](../../.releaserc.json) & [scripts/verify-release-version.mjs](../../scripts/verify-release-version.mjs)**: Configures `semantic-release` on the `release` branch (`package.json`, `CHANGELOG.md`, git tag, release notes, and `.output/*.zip` assets) and ensures the published version matches the pre-packaged `EXPECTED_VERSION`.
- **[wxt.config.ts](../../wxt.config.ts)**: Reads `process.env.RELEASE_VERSION` for `manifest.version` and configures `zip.artifactTemplate` / `zip.sourcesTemplate` to use `{{version}}` (instead of WXT 0.21's default `{{packageVersion}}`) so dry-run pre-packaging outputs filenames matching `RELEASE_VERSION`.

## Regular Release (from `main`)

1. Ensure `main` passes all checks and any prior release on `release` has already been synced back into `main` (otherwise `prepare-release.yml` fails to protect against overwriting hotfixes).
2. Run **Prepare Release** on `main` (Actions UI or `gh workflow run prepare-release.yml --ref main`; optionally pass `-f commit=<40-char-sha>`, or leave blank for `main` HEAD). Wait for `prepare` → `verify` → `merge` to finish.
3. Run **Release** with `dry-run=true` (`gh workflow run release.yml --ref release -f dry-run=true`, or trigger from `main` to forward automatically). Inspect the predicted version and `extension-preview-<version>` artifact.
   - Note: `semantic-release` only cuts a release when there are `feat:`, `fix:`, `perf:`, or `BREAKING CHANGE` commits since the last tag on `release`.
4. Leave `release` unchanged and run **Release** with `dry-run=false` (`gh workflow run release.yml --ref release -f dry-run=false`).
5. Verify the GitHub Release (`v<version>`), generated release notes, and the three `.zip` assets (`chrome`, `firefox`, `sources`), and confirm `sync` merged `package.json` and `CHANGELOG.md` back into `main`.
   - If the merge touches `.github/workflows/`, `GITHUB_TOKEN` cannot push workflow changes directly; `sync-release.yml` logs a summary link so a maintainer can merge the open PR manually with **Create a merge commit**.

## Hotfix Workflow (on `release`)

Use this when `main` already has unreleased changes that must not ship yet:

1. Create a branch directly from `origin/release`:
   ```bash
   git fetch origin release
   git switch -c fix/<short-description> origin/release
   ```
2. Implement the minimal fix with a Conventional Commit (`fix: ...`), and verify locally (`pnpm compile`, `pnpm check:i18n`, `pnpm test:run`, `pnpm build`, `pnpm build:firefox`).
3. Open a pull request targeting **`release`** (not `main`). Do not promote `main` during the hotfix.
4. Wait for **Release Checks** (`release-checks.yml`) to pass and merge the PR into `release` (preserve `fix:` in the commit history on `release` so `semantic-release` bumps the patch version).
5. Run **Release** (`dry-run=true` to verify the patch version and preview ZIPs, then `dry-run=false` to publish).
6. Confirm **Sync Release to Main** opens and merges the sync PR bringing the hotfix, bumped `package.json`, and `CHANGELOG.md` into `main`. If `main` has conflicting changes, resolve the sync PR manually using a merge commit.

> If browser stores are still serving an older tag than `release`, branch a separate maintenance fix from that older tag rather than using the `release` lane.

## Recovery and Repository Settings

- **GitHub repository permissions**: Under **Settings → Actions → General → Workflow permissions**, enable **Allow GitHub Actions to create and approve pull requests**. Keep force pushes and branch deletion disabled on `release`, and allow `GITHUB_TOKEN` to push the version commit and tag during `Release`.
- **Branch naming constraint**: Because `release` exists under `refs/heads/release`, temporary automation branches use `release-candidate-<sha>` and `release-sync-<tag>` (never `release/...`).
- **Sync recovery**: If publication succeeded on `release` but syncing back to `main` failed or was interrupted, run **Sync Release to Main** (`gh workflow run sync-release.yml --ref main -f tag=v<x.y.z>`). It re-verifies and merges without re-publishing.
- **Failed publish**: Never move or reuse an already-pushed tag for different commits; inspect `release`, tags, and GitHub Releases before retrying.
