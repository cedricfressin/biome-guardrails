# Biome Guardrails

Layer Factory AI and Cloudflare conventions over Ultracite. Run everything through Biome except the optional check for missing test and story files. No ESLint or Oxlint runtime is required.

## Install

Use Git credentials with read access to this repository. The username in the URL tells Bun to clone through Git. Replace it with your GitHub login if needed. Keep tokens out of the URL. In a project with an existing `.gitignore`, run:

```sh
bun add -D --exact @biomejs/biome@2.6.11 ultracite@8.3.2 'git+https://cedricfressin@github.com/cedricfressin/biome-guardrails.git#v0.1.0'
```

[Biome's JavaScript plugin API](https://biomejs.dev/guides/plugins/) is in developer preview. Keep the exact Biome version until the suite passes against a new runtime. The host supplies the plugin API.

## Configure

Keep Ultracite first in `biome.jsonc`. This example enables both web and native checks in a universal project.

```jsonc
{
  "extends": [
    "ultracite/biome/core",
    "ultracite/biome/react",
    "ultracite/biome/react-native",
    "@cedricfressin/biome-guardrails/core",
    "@cedricfressin/biome-guardrails/react",
    "@cedricfressin/biome-guardrails/react-native"
  ]
}
```

For React web, remove both `/react-native` entries. For native-only checks, remove both `/react` entries. For plain JavaScript or TypeScript, keep the two `/core` entries. Existing formatter settings stay in your project.

```sh
bunx biome inspect plugins
bunx biome check .
```

For example, `export const sum = (a: number, b: number) => a + b` reports a plugin error. Use `export function sum(a: number, b: number) { return a + b }`.

## Presets

Append any optional preset using the same `@cedricfressin/biome-guardrails/` prefix. Each entry adds rules to the preceding presets.

| Suffix         | Behavior                                                                                                                                                      |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `core`         | Cloudflare safety rules, named exports, declaration style, logging and Jest checks.                                                                           |
| `react`        | Effect and styled-component checks, web typography, React Compiler and Next.js default export exceptions.                                                     |
| `react-native` | Shared hooks and styled-component checks, React Compiler and Expo Router default export exceptions. Supports native styling.                                  |
| `organization` | Factory module layout, string unions, enums, test utilities and sibling tests. Allows enums in `enums.ts`. Conflicts with a dedicated `__tests__` convention. |
| `backend`      | Absolute module paths, absolute Jest mocks and `MetaError` on direct throws. Requires your own error class.                                                   |
| `routes`       | Factory HTTP middleware and strict v0 schemas. Enable for projects using those conventions.                                                                   |
| `frontend`     | Strict web rules for filenames, hooks, navigation, event types, fetch, promise chains, style and className. Pair with `react`.                                |
| `components`   | Restrict exported TSX components to Factory's page, module, view, layout and provider filenames.                                                              |

The custom rules report errors. Native rules keep Biome's fixes. To suppress one custom rule on a line, use a reasoned comment such as `// biome-ignore lint/plugin/noExportedFunctionExpressions: framework requires an expression`. See [rule coverage and limitations](docs/coverage.md) before enforcing this in CI. Keep your TypeScript compiler check.

## Optional companion files

Run one command against source directories. The command exits with status 1 when files are missing. It scans the filesystem independently of Biome and skips dependency, build, coverage and common framework output directories.

```sh
# Backend. Check for sibling .test.ts files.
bunx biome-guardrails-files src

# Frontend. Check sibling tests and require .stories.tsx for TSX.
bunx biome-guardrails-files --frontend src
```

## Development

Run `bun install --frozen-lockfile`, then `bun run check`. Jest launches the actual Biome CLI in isolated consumer directories. To check one suite, use `bun run test __tests__/presets.test.cjs`.

[Apache-2.0](LICENSE) · [Upstream credits](NOTICE)
