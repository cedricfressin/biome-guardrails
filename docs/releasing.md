# Releases

[GitHub Actions](../.github/workflows/publish.yml) publishes the tested npm archive automatically when you publish a stable GitHub release. The tag must match `v` followed by the version in `package.json`. Pushes to main, pull requests, prereleases and manual workflow runs only run checks. Drafts and tags alone do not publish.

## Trusted publishing

The publish job uses GitHub Actions OIDC. It requires no npm token or interactive 2FA during releases.

For initial setup or recovery, register [GitHub Actions as a trusted publisher](https://docs.npmjs.com/trusted-publishers/) in the [@cedricfressin/biome settings](https://www.npmjs.com/package/@cedricfressin/biome/access). Use owner `cedricfressin`, repository `biome-guardrails` and workflow filename `publish.yml`. Allow publishing and leave the environment blank. Alternatively, sign in as a maintainer with 2FA and run the following command.

```sh
npm trust github @cedricfressin/biome --repo cedricfressin/biome-guardrails --file publish.yml --allow-publish
```

Publish the next stable release [within two days](https://docs.npmjs.com/trusted-publishers/#trusted-publisher-configuration-expiry) of registering the publisher or the configuration expires. The first successful publish binds the configuration to the repository.

## Publish a release

1. Update the version in `package.json`. Run `bun run check` and `actionlint .github/workflows/publish.yml`.
2. Push the reviewed commit to main and wait for CI to pass.
3. Publish a stable GitHub release at that commit with the corresponding tag.
4. Verify the workflow run and `npm view @cedricfressin/biome version`.

The check job tests the packed distribution and saves the tarball as the `npm-package` artifact for seven days. For stable releases, the check job also runs a publish dry run to catch version conflicts. The publish job downloads that same archive and publishes it with provenance. Only that job gets `id-token: write`. After publishing, it waits for the registry to report the version and compares its SHA-512 integrity with the tested tarball. If verification fails, check the registry before retrying.
