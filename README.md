# Biome Guardrails

Add [Factory AI](https://github.com/Factory-AI/eslint-plugin) and [Cloudflare](https://github.com/cloudflare/oxlint-config) lint rules to [Ultracite](https://www.ultracite.ai) with one Biome preset. It checks imports, async code, TypeScript boundaries, logging, Jest mocks, test placement and React patterns. Optional layers adapt it to Expo, Next.js and Astro. The package has no runtime dependencies.

## Install

In a project using Ultracite with Biome, install [@cedricfressin/biome](https://www.npmjs.com/package/@cedricfressin/biome) as a development dependency.

```sh
bun add -D @cedricfressin/biome
```

The tested versions are `@biomejs/biome@2.6.11` and `ultracite@8.3.2`. Keep a `.gitignore` at the project root for Ultracite's Git integration.

Keep Biome pinned. Its [JavaScript plugin API](https://biomejs.dev/guides/plugins/) is in developer preview and can change between patches.

## Configure

Append `@cedricfressin/biome/guardrails` once, after your existing Ultracite entries in `biome.jsonc`, then the layer of your framework. This example covers a universal Expo app.

```jsonc
{
  "extends": [
    "ultracite/biome/core",
    "ultracite/biome/react",
    "ultracite/biome/react-native",
    "@cedricfressin/biome/guardrails",
    "@cedricfressin/biome/expo"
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

Remove the previous dependency with `bun remove biome-guardrails` or `bun remove cedricfressin` if you used the alias. Install the scoped package as shown above. Replace the old Guardrails entry in `extends` with `@cedricfressin/biome/guardrails` and add your framework layer. The file checker still uses `biome-guardrails-files`.

## Migrating from 0.4

The `organization`, `backend`, `routes`, `frontend` and `components` entries are gone. Remove them from `extends`, along with any plugin entry pointing at `plugins/organization.ts`.

- Test placement, mock placement and the contents of `types.ts`, `constants.ts` and `errors.ts` are now part of Guardrails.
- Exports are no longer moved to dedicated files, and exported string unions are allowed, so one file can hold a whole concept.
- Expo Router, Next.js and Astro exceptions moved from Guardrails to the `expo`, `next` and `astro` layers.
- The Factory backend, route, component and styling conventions and `biome-guardrails-files --frontend` were removed.

## Autofix

With the Biome configuration above, run [Ultracite](https://www.ultracite.ai/docs/usage) from the project root.

```sh
bunx ultracite fix
bunx ultracite check
```

`ultracite fix` formats files and applies safe fixes from Biome and Guardrails. It adds type-only imports, removes duplicate union members and changes `value! === target` to `value === target` without changing the comparison. If a comment separates the value and the assertion, Guardrails leaves it for manual review.

Use `bunx ultracite fix --unsafe` only when you can review the diff. This also allows changes such as converting interfaces to type aliases. Both commands can report unresolved errors after applying fixes. For example, an exported arrow function requires manual conversion to a declaration. The optional file checker runs separately.

## Compatibility

Guardrails works with any TypeScript or React project. It prefers `type`, accepts named value and type imports together, and allows explicit `unknown` at input boundaries. Effects can synchronize external systems inside custom hooks. React's hook ordering and dependency checks remain enabled.

One file can hold a whole concept: its type, constants and functions. Files named `types.ts`, `constants.ts` or `errors.ts` hold only what their name announces. Tests sit beside the source or in `__tests__`, and mock helpers live in `test-utils`, `tests`, `__mocks__`, `mocks`, `jest` directories or `jest.setup.ts`. Native styles, semantic HTML and inline JSX handlers are allowed. Jest globals are scoped to test and setup files. Register native module mocks in `jest.setup.ts`.

## Framework layers

Append the layer of your framework after `@cedricfressin/biome/guardrails`, next to the matching Ultracite entry.

| Entry                        | Pairs with                     | Allows                                                                                                                                                                                    |
| ---------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@cedricfressin/biome/expo`  | `ultracite/biome/react-native` | Default exports and re-exported screens under `app/`, `app/+middleware` and `App.tsx`, `+api` filenames, CommonJS Babel and Metro configs. Disables the DOM-only `noLabelWithoutControl`. |
| `@cedricfressin/biome/next`  | `ultracite/biome/next`         | Default exports under `app/` and `pages/`, including `pages/api`, and in `middleware`.                                                                                                    |
| `@cedricfressin/biome/astro` | `ultracite/biome/astro`        | HTML attributes such as `hreflang` in `.astro` templates.                                                                                                                                 |

To suppress a custom rule, give its exported name and a reason, such as `// biome-ignore lint/plugin/noExportedFunctionExpressions: framework requires an expression`.

Check [coverage and limitations](docs/coverage.md) before adoption. Keep your TypeScript check in CI. The custom type checks only resolve local bindings.

## Check for missing files

The command requires a test for each TypeScript module, beside the source or under a neighboring `__tests__/` directory, such as `src/__tests__/price.test.ts` for `src/price.ts`. It runs separately from Biome, scans the directories you pass and exits with status 1 for missing files. It skips common dependency and build directories, hooks, definition files and Expo Router glue files, and does not read ignore files.

```sh
bunx biome-guardrails-files src
```

## Development

Run `bun install --frozen-lockfile` and `bun run check`. The suite packs the distribution and runs Biome against isolated consumer projects. Run a specific suite with `bun run test __tests__/plugins.test.cjs`. See the [release guide](https://github.com/cedricfressin/biome-guardrails/blob/main/docs/releasing.md) for npm setup.

[Apache-2.0](LICENSE) · [Upstream credits](NOTICE)
