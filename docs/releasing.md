# Releases

[GitHub Actions](../.github/workflows/publish.yml) publishes the tested npm archive automatically when you publish a stable GitHub release. The tag must match `v` followed by the version in `package.json`. Pushes to main, pull requests, prereleases and manual workflow runs only run checks. Drafts and tags alone do not publish.

## First publication (v0.2.1)

[npm trusted publishing](https://docs.npmjs.com/cli/v11/commands/npm-trust/#prerequisites) requires an existing package. Only the v0.2.1 publish step receives a temporary token.

1. With the intended npm maintainer account, create a short-lived [granular access token](https://docs.npmjs.com/requiring-2fa-for-package-publishing-and-settings-modification/) with write access to create the unscoped package and Bypass 2FA enabled.
2. Save it as the [repository secret `NPM_TOKEN`](https://github.com/cedricfressin/biome-guardrails/settings/secrets/actions/new). Publish the v0.2.1 release on GitHub.
3. Check the [workflow run](https://github.com/cedricfressin/biome-guardrails/actions/workflows/publish.yml) and run `npm view biome-guardrails version`. Revoke the temporary token on npm and delete the GitHub secret.

## Set up trusted publishing once

Before the next stable release, register [GitHub Actions as a trusted publisher](https://docs.npmjs.com/trusted-publishers/) in the npm package settings. Use owner `cedricfressin`, repository `biome-guardrails` and workflow filename `publish.yml`. Allow publishing and leave the environment blank. Alternatively, sign in as a maintainer with 2FA and run the following command.

```sh
npm trust github biome-guardrails --repo cedricfressin/biome-guardrails --file publish.yml --allow-publish
```

Publish the next stable release [within two days](https://docs.npmjs.com/trusted-publishers/#trusted-publisher-configuration-expiry) of registering the publisher or the configuration expires.

## Later releases

1. Update the version in `package.json` and the README examples. Run `bun run check` and `actionlint .github/workflows/publish.yml`.
2. Push the reviewed commit to main and wait for CI to pass.
3. Publish a stable GitHub release at that commit with the corresponding tag.
4. Verify the workflow run and `npm view biome-guardrails version`.

The check job tests the packed distribution, runs a publish dry run and saves the tarball as the `npm-package` artifact for seven days. The publish job downloads that same archive and uses OIDC with provenance. Only that job gets `id-token: write`. Later releases have no token fallback.
