# Releases

[GitHub Actions](../.github/workflows/publish.yml) publishes the tested npm archive automatically when you publish a stable GitHub release. The tag must match `v` followed by the version in `package.json`. Pushes to main, pull requests, prereleases and manual workflow runs only run checks. Drafts and tags alone do not publish.

## npm authentication

Only the stable release publish step receives the GitHub Actions secret `NPM_TOKEN`. Use a [granular npm token](https://docs.npmjs.com/requiring-2fa-for-package-publishing-and-settings-modification/) with write access to `biome-guardrails` and Bypass 2FA enabled. Keep account 2FA enabled. Check the token expiration date before releasing.

npm [plans to end direct publishing with these tokens on February 28, 2027](https://github.blog/changelog/2026-12-14-npm-ending-bypass-2fa-direct-publishing-feb-28-2027-whats-next-ga/). Switch to trusted publishing before then.

## Trusted publishing

Register [GitHub Actions as a trusted publisher](https://docs.npmjs.com/trusted-publishers/) in the npm package settings. Use owner `cedricfressin`, repository `biome-guardrails` and workflow filename `publish.yml`. Allow publishing and leave the environment blank. Alternatively, sign in as a maintainer with 2FA and run the following command.

```sh
npm trust github biome-guardrails --repo cedricfressin/biome-guardrails --file publish.yml --allow-publish
```

Publish the next stable release [within two days](https://docs.npmjs.com/trusted-publishers/#trusted-publisher-configuration-expiry) of registering the publisher or the configuration expires. Remove `NPM_TOKEN` from GitHub before that release to verify OIDC works independently. Revoke the unused token on npm.

## Publish a release

1. Update the version in `package.json` and the README examples. Run `bun run check` and `actionlint .github/workflows/publish.yml`.
2. Push the reviewed commit to main and wait for CI to pass.
3. Publish a stable GitHub release at that commit with the corresponding tag.
4. Verify the workflow run and `npm view biome-guardrails version`.

The check job tests the packed distribution and saves the tarball as the `npm-package` artifact for seven days. For stable releases, the check job also runs a publish dry run to catch version conflicts. The publish job downloads that same archive and publishes it with provenance. Only that job gets `id-token: write`. After publishing, it waits for the registry to report the version and compares its SHA-512 integrity with the tested tarball. If verification fails, check the registry before retrying.
