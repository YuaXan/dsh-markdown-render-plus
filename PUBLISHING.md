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

## Release process

1. Bump the version and create a Git tag:

   ```powershell
   npm version patch   # or minor / major
   git push --follow-tags
   ```

2. On GitHub, open **Releases → Draft a new release**, choose the tag just
   pushed, and publish the release.

3. The workflow can start from either event:
   - **tag push** (`v*`): publishing starts as soon as the tag is pushed;
   - **Release published**: useful when releases are created from an existing
     tag, or when the tag workflow did not run.

   Both paths run the same checks:
   - installs from the lockfile;
   - runs the test suite;
   - rebuilds the checked-in browser bundles;
   - fails if the generated bundles are stale;
   - fails if the tag does not match `package.json` version;
   - skips publishing when that exact version already exists on npm.

   The workflow uses a concurrency group per tag, so a tag push and a Release
   for the same version cannot publish twice. The second run exits green after
   the "already on npm" check.

4. Confirm the result on npmjs.com and in the workflow log.

For a manual publish of the current default-branch version, run
**Actions → Publish npm → Run workflow**.

### Tag or Release?

- `git push --follow-tags` is the shortest path: tag push publishes
  immediately.
- Publishing a GitHub Release is the better audit trail: it captures release
  notes and still works if the tag was pushed before the workflow was added.
- Do both if you like: the second trigger is idempotent and skips the existing
  version.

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
| Tag check fails | `package.json` version and release tag (`v1.3.0` → `1.3.0`) differ |

Trusted publisher settings are matched on the exact owner, repository, workflow
filename, and environment. A renamed repository or workflow file requires
updating the npm setting.

## References

- [npm trusted publishing documentation](https://docs.npmjs.com/trusted-publishers/)
- [GitHub changelog: npm trusted publishing with OIDC](https://github.blog/changelog/2025-07-31-npm-trusted-publishing-with-oidc-is-generally-available/)
- [npm provenance](https://docs.npmjs.com/generating-provenance-statements)
