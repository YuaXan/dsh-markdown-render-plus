# Publishing

This repository can publish to npm automatically from GitHub Actions. The
workflow is [`.github/workflows/publish.yml`](.github/workflows/publish.yml).
Repository: <https://github.com/YuaXan/dsh-markdown-render-plus>.

> First release? The package has not been published to npm yet. Start with
> [First publish](#first-publish), then configure trusted publishing.

There are two supported authentication modes:

1. **Trusted publishing (recommended)** — GitHub OIDC, no long-lived npm token.
2. **`NPM_TOKEN` repository secret** — useful for the first publish or when
   trusted publishing cannot be configured yet.

## Prerequisites

- The package name in `package.json` must be available on npm:
  `dsh-markdown-render-plus`.
- If the name is taken, change the package name (for example to
  `@your-scope/dsh-markdown-render-plus`) and update the README install value.
- Trusted publishing provenance is only available for public source
  repositories.
- Trusted publishing requires npm CLI 11.5.1 or newer. The publish step runs
  `npx --yes npm@11 publish`, so the runner's bundled npm version does not
  matter for the trusted-publishing path.

## First publish

npm's trusted publisher setting is configured from the package's settings page,
so a brand-new package normally needs one initial publish first. Choose one:

### Option A: publish once locally

```powershell
npm login
npm publish --access public
```

Then continue with trusted publishing below.

### Option B: publish with a temporary token

1. Create a granular npm access token with **Read and write** package
   permissions.
2. Add it to the GitHub repository as the secret `NPM_TOKEN`.
3. Run the **Publish npm** workflow manually (`workflow_dispatch`).
4. After the first publish, configure trusted publishing and optionally delete
   the token.

Never commit a token, `.npmrc`, or `.env` file.

## Configure trusted publishing

After the package exists on npmjs.com:

1. Open the package page on npmjs.com.
2. Go to **Settings → Trusted Publisher**.
3. Select **GitHub Actions** and enter:
   - **Organization or user**: `YuaXan`;
   - **Repository**: `dsh-markdown-render-plus`;
   - **Workflow filename**: `publish.yml`;
   - **Environment name**: leave blank unless you add a matching GitHub
     environment to the workflow.
4. Save the trusted publisher.
5. Ensure the workflow has `permissions: id-token: write` (it does).

The next workflow run authenticates through OIDC and npm publishes provenance
automatically; `--provenance` is not required.

If trusted publishing is configured, the workflow's `Publish` step takes the
first branch because `NPM_TOKEN` is empty.

### Verify the trusted publisher (48-hour window)

A newly created trusted publisher is marked **pending verification** and must
successfully publish once within 48 hours. Verification requires a publish
through that OIDC configuration, not just a manual token publish.

If the current `package.json` version already exists on npm, the workflow's
"already on npm" check skips the publish step and therefore does **not** verify
the configuration. Bump to a version that is not on npm and push a new tag
before the npm deadline:

```powershell
npm version patch --message "chore(release): %s"
git push origin main --follow-tags
```

After a successful OIDC publish, npm binds the configuration to the repository's
immutable identity and the pending state clears. Editing or recreating the
configuration restarts the 48-hour window; changing the repository or workflow
requires a new trust relationship.

## Release process (tag-driven)

The workflow triggers on a version tag push. GitHub Releases are optional and
are not required for publishing.

1. Start from a clean working tree with CI passing.

2. Bump the version and create an annotated tag:

   ```powershell
   npm version patch --message "chore(release): %s"
   git push origin main --follow-tags
   ```

   `npm version` updates `package.json`, creates the release commit, and creates
   an annotated `vX.Y.Z` tag. `--follow-tags` pushes that annotated tag with the
   branch. If the branch already has an upstream, `git push --follow-tags` is
   enough.

3. The tag push starts the **Publish npm** workflow. It:
   - checks that the tag matches `package.json` version;
   - installs from the lockfile;
   - runs the test suite;
   - rebuilds the checked-in browser bundles;
   - fails if the generated bundles are stale;
   - skips publishing when that exact version already exists on npm;
   - publishes through trusted publishing or the `NPM_TOKEN` fallback.

4. Confirm the version on npmjs.com and the run in GitHub Actions.

5. Optionally create a GitHub Release from the same tag for release notes. It
   does not trigger a second publish; the tag push already did.

For a manual publish of the current default-branch version, run
**Actions → Publish npm → Run workflow**. Manual dispatch skips the tag check
and publishes the current `package.json` version if it is not already on npm.

### Tag rules

- Use the `v` prefix: `v1.3.1` for `1.3.1`.
- Bump `package.json` before tagging. A tag alone does not change the
  package version; the workflow checks the `package.json` at the tag commit.
- Use annotated tags; `npm version` does this by default.
- The workflow file must exist in the commit the tag points to. Tagging an old
  commit that predates `.github/workflows/publish.yml` will not run it.
- Protect `v*` tags in **GitHub → Settings → Rules → Tags**. Creating a tag is
  effectively publish permission, so only maintainers should be able to do it.
- Do not move or delete a tag after its version is published. Bump the version
  instead.
- `git push --follow-tags` only pushes annotated tags. If your branch has no
  upstream, use `git push origin main --follow-tags`. For a lightweight tag,
  push it explicitly: `git push origin v1.3.1`.
- If the tagged workflow fails before publishing, fix the workflow and use
  `workflow_dispatch` for that version, or delete and recreate the tag while it
  is still protected by your tag rules.

## Authentication decision in the workflow

The `Publish` step checks whether the `NPM_TOKEN` secret is set:

```text
NPM_TOKEN empty      -> npm publish uses trusted publishing/OIDC
NPM_TOKEN non-empty  -> NODE_AUTH_TOKEN is set for that command
```

This lets a new package use a token for the first publish and switch to
trusted publishing later without editing the workflow.

## Troubleshooting

| Symptom | Likely cause |
| --- | --- |
| `E404` on publish | Package name unavailable, wrong registry, or no auth |
| `E403` | Token lacks publish permission, trusted publisher mismatch, or the version already exists (the workflow normally skips that case) |
| `ENEEDAUTH` | Neither trusted publishing nor `NODE_AUTH_TOKEN` is configured |
| Provenance missing | Source repository is private, or publishing bypassed trusted publishing |
| Workflow fails `git diff --exit-code` | `npm run build` produced different bundles; rebuild locally and commit |
| Publish skipped, trusted publisher still pending | The current version already exists on npm; bump the version and push a new tag |
| Tag check fails: `package.json is 1.3.0 but tag is 1.3.1` | The tag was created without bumping `package.json`, or it points to an older commit. Delete/recreate the tag after `npm version`, or bump to a fresh version. |

Trusted publisher settings are matched on the exact owner, repository, workflow
filename, and environment. A renamed repository or workflow file requires
updating the npm setting.

## References

- [npm trusted publishing documentation](https://docs.npmjs.com/trusted-publishers/)
- [GitHub changelog: npm trusted publishing with OIDC](https://github.blog/changelog/2025-07-31-npm-trusted-publishing-with-oidc-is-generally-available/)
- [npm provenance](https://docs.npmjs.com/generating-provenance-statements)
