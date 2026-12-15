# Releases

The [workflow](../.github/workflows/publish.yml) checks pushes to main, pull requests, manual runs and published GitHub releases. It tests the packed distribution, runs a dry run and saves the tarball as the `npm-package` artifact for seven days. Only a published, stable GitHub release from this repository can start the npm publish job. The tag must match `v` followed by the version in `package.json`.

## First publication

[npm trust](https://docs.npmjs.com/cli/v11/commands/npm-trust/) requires an existing package and a maintainer account with two-factor authentication. Use npm 11.21.3 or a compatible newer CLI. Confirm the name is still available and use the intended maintainer account.

1. Download the `npm-package` artifact from the green main run for the release commit and unzip it in an empty directory.
2. Check the contents, sign in and publish the verified archive once. Approve npm's authentication prompts.
3. Register the trusted publisher for the workflow. Do not configure a GitHub environment name or a persistent npm token.

```sh
tar -tzf biome-guardrails-0.2.0.tgz
npm login
npm whoami
npm publish ./biome-guardrails-0.2.0.tgz --access public --ignore-scripts
npm trust github biome-guardrails --repo cedricfressin/biome-guardrails --file publish.yml --allow-publish
```

Do not publish a GitHub release for the version already uploaded manually. npm versions are immutable. A Git tag by itself does not trigger publication.

## Later releases

1. Update the package version and the install example. Run `bun run check` and `actionlint .github/workflows/publish.yml`.
2. Push the reviewed commit to main and wait for the checks to pass.
3. Publish a stable GitHub release at that commit, for example `v0.2.1` for version `0.2.1`. Drafts and prereleases do not publish to npm.
4. Verify the [workflow](https://github.com/cedricfressin/biome-guardrails/actions/workflows/publish.yml) and run `npm view biome-guardrails version`.

The publish job downloads the archive from its own check job and uses [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/) with OIDC and provenance. Only that job gets `id-token: write`. If authentication fails, verify the npm package settings, workflow filename and repository metadata before retrying.
