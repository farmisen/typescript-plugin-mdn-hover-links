# Release MDN Hover Links

A maintainer runs **Release** from `main` to publish a versioned npm tarball
on [GitHub Releases](https://github.com/farmisen/typescript-plugin-mdn-hover-links/releases).
The workflow leaves the npm registry untouched. Dispatching it authorizes
the version-only commit and matching tag.

## Configure GitHub once

1. In **Settings → Environments**, create `release`. Under deployment branches
   and tags, select **Selected branches and tags** and add only the branch
   `main`. Add required reviewers if your project uses release approvals.
2. Create a dedicated SSH key pair for this repository. Use a fresh filename
   and an empty passphrase so the runner can use the key non-interactively.
   Keep both files outside the checkout.
3. Under **Settings → Deploy keys**, add the public key and enable write
   access. Store the entire private key as the **environment secret**
   `RELEASE_DEPLOY_KEY` in `release`. Keep it out of repository secrets,
   workflow inputs, and logs.
4. Check the rules for `main` and `v*` tags. If rules block a direct release
   push, grant the deploy key only the bypass needed for the version commit
   and tag. Keep normal PR protections in place. The publish job also needs
   permission to write GitHub Releases using its built-in token.

CI and packaging have read-only repository access. Only the publish job
uses the environment, the SSH key for Git, and a token with `contents: write`
for GitHub Releases.

## Run a release

1. Check that the intended changes are on `main` and that no earlier release
   is waiting for recovery. In **Actions → Release → Run workflow**, select
   `main` and choose `patch`, `minor`, or `major`. From `0.0.1` these produce
   `0.0.2`, `0.1.0`, and `1.0.0` respectively.
2. Check the CI and packaging jobs. Packaging bumps the manifest and lockfile
   in a fresh checkout, then installs and checks the versioned tarball offline.
   If prompted, review the run and approve the `release` deployment.
3. The publish job checks the remote refs and version files, attaches the
   verified tarball to a draft, pushes the version commit and tag atomically,
   then publishes the draft.
4. Confirm the tag points to the version commit on `main`. Check that the
   release has the matching asset, for example `v0.0.2` and
   `typescript-plugin-mdn-hover-links-0.0.2.tgz`. Download it and follow the
   [editor installation guide](editors.md) to check the shipped plugin.

## Recover a failed run

Check the run summary, remote refs, and GitHub Releases before retrying.
A network error can hide a successful push. For example, for `v0.0.2` run
the following from the checkout.

```sh
git ls-remote origin refs/heads/main refs/tags/v0.0.2
gh release view v0.0.2 --json isDraft,tagName,assets
```

- **No draft or pushed refs.** Correct any CI, key, or environment problem.
  If `main` moved, review the new commits. Dispatch a fresh run from the
  current `main` instead of rerunning the old revision.
- **Draft exists and the push failed.** Verify that neither the release
  commit nor the tag landed. Remove only that stale draft, resolve the push
  failure, then dispatch a fresh run. Do not delete a tag to retry a release.
- **Both refs landed but the release is still a draft.** Confirm the tag
  points to the intended commit, that commit is on `main`, and its version
  matches the draft. Compare the draft tarball with the verified tarball in
  the run's `release-package-<attempt>` artifact. Publish the existing draft
  from GitHub Releases without another bump.
- **The release is already public.** Verify the tag and asset before treating
  the run as complete. If refs disagree or an asset differs, stop and
  investigate before making any changes. Never force-push a release tag.
