# Biome Guardrails

Add [Factory AI](https://github.com/Factory-AI/eslint-plugin) and [Cloudflare](https://github.com/cloudflare/oxlint-config) lint rules to [Ultracite](https://www.ultracite.ai) with one Biome preset. It checks imports, async code, TypeScript boundaries, logging, Jest mocks and React patterns. The package has no runtime dependencies.

## Install

In a project using Ultracite with Biome, install [@cedricfressin/biome](https://www.npmjs.com/package/@cedricfressin/biome) as a development dependency.

```sh
bun add -D @cedricfressin/biome
```

The tested versions are `@biomejs/biome@2.6.11` and `ultracite@8.3.2`. Keep a `.gitignore` at the project root for Ultracite's Git integration.

Keep Biome pinned. Its [JavaScript plugin API](https://biomejs.dev/guides/plugins/) is in developer preview and can change between patches.

## Configure

Append `@cedricfressin/biome/guardrails` once, after your existing Ultracite entries in `biome.jsonc`. This example covers a universal app.

```jsonc
{
  "extends": [
    "ultracite/biome/core",
    "ultracite/biome/react",
    "ultracite/biome/react-native",
    "@cedricfressin/biome/guardrails"
  ]
}
```

Keep only the Ultracite entries your project uses. The same Guardrails entry works with core alone, React, React Native or both. The preset leaves formatting to Ultracite and your project.

```sh
bunx biome inspect plugins
bunx ultracite check
```

For example, the preset flags `export const sum = (a: number, b: number) => a + b`. The following declaration passes.

```ts
export function sum(a: number, b: number) {
  return a + b
}
```

## Migrating from biome-guardrails

Remove the previous dependency with `bun remove biome-guardrails` or `bun remove cedricfressin` if you used the alias. Install the scoped package as shown above. Replace the old Guardrails entry in `extends` with `@cedricfressin/biome/guardrails` and update any optional entries using the table below. The file checker still uses `biome-guardrails-files`.

## Autofix

With the Biome configuration above, run [Ultracite](https://www.ultracite.ai/docs/usage) from the project root.

```sh
bunx ultracite fix
bunx ultracite check
```

`ultracite fix` formats files and applies safe fixes from Biome and Guardrails. It adds type-only imports, removes duplicate union members and changes `value! === target` to `value === target` without changing the comparison. If a comment separates the value and the assertion, Guardrails leaves it for manual review.

Use `bunx ultracite fix --unsafe` only when you can review the diff. This also allows changes such as converting interfaces to type aliases. Both commands can report unresolved errors after applying fixes. For example, an exported arrow function requires manual conversion to a declaration. The optional file checker runs separately.

## Compatibility

Use the single Guardrails entry for TypeScript, React, Expo and React Native. It prefers `type`, accepts named value and type imports together, and allows explicit `unknown` at input boundaries. Effects can synchronize external systems inside custom hooks. React's hook ordering and dependency checks remain enabled.

Expo Router files can re-export screens. Native styles, semantic HTML and inline JSX handlers are allowed. Jest globals are scoped to test and setup files. Register native module mocks in `jest.setup.ts`.

## Optional Factory conventions

Append these after `@cedricfressin/biome/guardrails` only where the conventions fit.

| Entry                               | Adds                                                                                                                                                              |
| ----------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@cedricfressin/biome/organization` | Dedicated files for types, enums, constants, errors and test utilities. Accepts sibling tests and `__tests__`. Allows enums in `enums.ts`.                        |
| `@cedricfressin/biome/backend`      | Absolute module paths, absolute Jest mock paths and a project-provided `MetaError` on direct throws.                                                              |
| `@cedricfressin/biome/routes`       | Factory HTTP middleware and strict v0 schemas.                                                                                                                    |
| `@cedricfressin/biome/frontend`     | Strict web conventions for filenames, typography, effects, memoization, navigation and promises. Forbids `style` and `className`, including on native components. |
| `@cedricfressin/biome/components`   | Restricts public TSX components to Factory page, module, view, layout and provider filenames.                                                                     |

To suppress a custom rule, give its exported name and a reason, such as `// biome-ignore lint/plugin/noExportedFunctionExpressions: framework requires an expression`.

Check [coverage and limitations](docs/coverage.md) before adoption. Keep your TypeScript check in CI. The custom type checks only resolve local bindings.

## Check for missing files

Both commands accept tests beside the source or under a neighboring `__tests__/` directory, such as `src/__tests__/price.test.ts` for `src/price.ts`. They run separately from Biome, scan the directories you pass and exit with status 1 for missing files. They skip common dependency and build directories and do not read ignore files.

```sh
# Check backend TypeScript files for tests.
bunx biome-guardrails-files src

# Check TS and TSX files for tests and TSX files for stories.
bunx biome-guardrails-files --frontend src
```

## Development

Run `bun install --frozen-lockfile` and `bun run check`. The suite packs the distribution and runs Biome against isolated consumer projects. Run a specific suite with `bun run test __tests__/plugins.test.cjs`. See the [release guide](https://github.com/cedricfressin/biome-guardrails/blob/main/docs/releasing.md) for npm setup.

[Apache-2.0](LICENSE) · [Upstream credits](NOTICE)
