# Biome Guardrails

Add [Factory AI](https://github.com/Factory-AI/eslint-plugin) and [Cloudflare](https://github.com/cloudflare/oxlint-config) lint rules to [Ultracite](https://www.ultracite.ai) with one Biome preset. It checks imports, async code, TypeScript boundaries, logging, Jest mocks and React patterns. The package has no runtime dependencies.

## Install

Install from GitHub with Bun. Keep the existing `.gitignore` at your project root because Ultracite enables Git integration.

```sh
bun add -D --exact @biomejs/biome@2.6.11 ultracite@8.3.2 cedricfressin/biome-guardrails#v0.2.0
```

Once version 0.2.0 is on npm, you can replace the GitHub reference with `biome-guardrails@0.2.0`. Keep Biome pinned. Its [JavaScript plugin API](https://biomejs.dev/guides/plugins/) is in developer preview and can change between patches.

## Configure

Append `biome-guardrails` once, after your existing Ultracite entries in `biome.jsonc`. This example covers a universal app.

```jsonc
{
  "extends": [
    "ultracite/biome/core",
    "ultracite/biome/react",
    "ultracite/biome/react-native",
    "biome-guardrails"
  ]
}
```

Keep only the Ultracite entries your project uses. The same Guardrails entry works with core alone, React, React Native or both. The preset leaves formatting to Ultracite and your project.

```sh
bunx biome inspect plugins
bunx biome check .
```

For example, the preset flags `export const sum = (a: number, b: number) => a + b`. The following declaration passes.

```ts
export function sum(a: number, b: number) {
  return a + b
}
```

**Upgrading from 0.1.0** — Remove the old scoped package and its core, React and React Native entries. Replace them with the single entry above. Update optional paths to the unscoped names below.

## Optional Factory conventions

Append these after `biome-guardrails` only where the conventions fit.

| Entry                           | Adds                                                                                                                                                                    |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `biome-guardrails/organization` | Dedicated files for types, enums, constants, errors and test utilities. Requires sibling tests instead of a separate `__tests__` directory. Allows enums in `enums.ts`. |
| `biome-guardrails/backend`      | Absolute module paths, absolute Jest mock paths and a project-provided `MetaError` on direct throws.                                                                    |
| `biome-guardrails/routes`       | Factory HTTP middleware and strict v0 schemas.                                                                                                                          |
| `biome-guardrails/frontend`     | Web conventions for filenames, effects, memoization, routing, events, fetch and promise chains. Forbids `style` and `className`, including on native components.        |
| `biome-guardrails/components`   | Restricts public TSX components to Factory page, module, view, layout and provider filenames.                                                                           |

Custom rules report errors. Native rules keep Biome's fixes. To suppress a custom rule, give its exported name and a reason, such as `// biome-ignore lint/plugin/noExportedFunctionExpressions: framework requires an expression`.

Check [coverage and limitations](docs/coverage.md) before adoption. Keep your TypeScript check in CI. The custom type checks only resolve local bindings.

## Check for missing files

These two optional checks need filesystem access. They run separately from Biome, scan the directories you pass and exit with status 1 for missing files. They skip common dependency and build directories and do not read ignore files.

```sh
# Check backend TypeScript files for sibling tests.
bunx biome-guardrails-files src

# Check TS and TSX files for sibling tests and TSX files for stories.
bunx biome-guardrails-files --frontend src
```

## Development

Run `bun install --frozen-lockfile` and `bun run check`. The suite packs the distribution and runs Biome against isolated consumer projects. Run a specific suite with `bun run test __tests__/plugins.test.cjs`. See the [release guide](https://github.com/cedricfressin/biome-guardrails/blob/main/docs/releasing.md) for npm setup.

[Apache-2.0](LICENSE) · [Upstream credits](NOTICE)
