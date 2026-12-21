# Rule coverage

This port targets [Factory AI e713ca4](https://github.com/Factory-AI/eslint-plugin/tree/e713ca4f0376c4389a80a8dff23da368a487e8f5) and [Cloudflare 3a533e6](https://github.com/cloudflare/oxlint-config/blob/3a533e662d9a71a839b90f5ad0ab26fccebf1e9a/index.js). The tested baseline is Ultracite 8.3.2 and Biome 2.6.11.

The default preset combines core, React, test placement and dedicated-file checks in one entry. The `expo`, `next` and `astro` layers only relax rules for files their framework requires, such as default-exported routes. Factory's backend, route, component and frontend conventions, its export placement rules and its stories requirement are not ported: they conflict with file-based routing, utility-class styling and one file per domain concept.

## Fixes and compatibility

Of the 66 native rules explicitly enabled in the default preset, Biome 2.6.11 lists two safe fixes (`useImportType` and `noDuplicateTypeConstituents`), 21 unsafe fixes and 43 rules without a fix. Run `bunx biome explain <rule>` for details. Additional Ultracite rules have their own fixes. Of the 23 custom rules, `noConfusingNonNullAssertion` supplies a [safe fix](https://biomejs.dev/reference/javascript-plugins/#registerdiagnostic) for direct non-null assertions before `==` or `===`. The remaining 22 report diagnostics only. The integration suite runs `ultracite fix` on a consumer of the packed archive, repeats the command to verify stability and runs `ultracite check`.

The preset overrides Ultracite's preference for interfaces and separate type imports. It prefers type aliases, accepts mixed imports such as `import { useState, type ComponentProps } from "react"`, and allows inline callbacks in JSX. The default allows effects in custom hooks and retains React's dependency and ordering checks. React Compiler diagnostics do not enforce a general ban on manual memoization.

The default keeps Ultracite's `noLeakedRender` check. If a boolean from a hook triggers it, an explicit ternary such as `isOpen ? children : null` preserves conditional rendering. Use named re-exports for feature entry points. `export *` remains restricted.

## Factory AI

| Original rule                    | Preset or command      | Behavior and differences                                                                                                                |
| -------------------------------- | ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| no-exported-function-expressions | default                | Direct named variable and default expression exports.                                                                                   |
| structured-logging               | default                | Dynamic templates and additions in logError, logException, logInfo, logWarn and single-argument Error constructors. No source rewrites. |
| no-log-exception-with-throw      | default                | Direct throw in the nearest block, including member logging calls. Nested control flow may differ.                                      |
| no-unstable-mock-module          | default                | Also rejects jest.doMock from the recommended preset.                                                                                   |
| jest-mock-require-actual         | default                | Checks test mock factories and redundant single spreads. Exempts jest.setup files.                                                      |
| types-file-organization          | default                | types.ts holds only types, with type-only and schema imports.                                                                           |
| constants-file-organization      | default                | constants.ts holds only const declarations and constant or asset imports.                                                               |
| errors-file-organization         | default                | errors.ts holds only classes extending an Error.                                                                                        |
| test-file-location               | default                | Accepts .test.ts and .test.tsx beside the source or in `__tests__`. Checks for test calls.                                              |
| test-utils-organization          | default                | Mock helpers stay in test-utils, tests, `__mocks__`, mocks, jest directories or jest.setup files.                                       |
| require-test-files               | biome-guardrails-files | Backend TS tests, excluding definition and config files, shared modules and basenames starting with use.                                |
| no-dynamic-styled-components     | default                | Default and namespace styled-components tags inside functions.                                                                          |

The organization plugin groups the three dedicated-file rules under `fileOrganization`. It checks only the contents of files named after their kind and never asks to move an export, so a domain file can export its type, constants and functions together. It checks direct module statements and import paths, including the ~/ alias. Re-exports, namespaces and wrappers can differ from ESLint. The file-presence check runs separately because it needs filesystem access. It recognizes sibling tests and tests in a neighboring `__tests__` directory. It skips `tests/fixtures`, `jest.setup.ts` and Expo Router glue files (`_layout.tsx`, `+html.tsx`, `+not-found.tsx`, `+middleware.ts`). It does not read project ignore files.

## Cloudflare

| Explicit upstream settings                                            | Biome implementation                                                                               |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| eqeqeq, import/no-self-import, no-eval                                | noDoubleEquals with ignoreNull false, noSelfImport, noGlobalEval                                   |
| consistent-type-specifier-style, consistent-type-imports              | useImportType with auto, preserving inline type specifiers in mixed imports                        |
| no-confusing-non-null-assertion, no-non-null-assertion                | Custom equality check and noNonNullAssertion                                                       |
| no-unnecessary-type-assertion, no-unsafe-type-assertion               | noUselessTypeAssertion, noUnsafeTypeAssertion                                                      |
| no-unsafe-member-access, no-unsafe-return                             | noUnsafeMemberAccess, noUnsafeReturn                                                               |
| no-unsafe-argument                                                    | Direct any arguments to locally declared functions with annotated parameters                       |
| no-unsafe-assignment                                                  | Variable initializers using explicit any values, except any and unknown destinations               |
| no-unsafe-call                                                        | Calls and constructors with directly identifiable any bindings or assertions                       |
| unbound-method                                                        | Method references escaping from locally constructed class instances                                |
| switch-exhaustiveness-check                                           | useExhaustiveSwitchCases with requireExplicitCase false. Ultracite also requires a default clause. |
| no-misused-promises, no-promise-executor-return, no-floating-promises | noMisusedPromises, noPromiseExecutorReturn, noFloatingPromises                                     |
| use-unknown-in-catch-callback-variable                                | Inline rejection callbacks in .catch and the second argument of .then, matched by method name      |
| prefer-set-has, only-throw-error                                      | useSetHas, useThrowOnlyError                                                                       |
| no-known-value-widening, no-object-parameters, prefer-top-level-await | No additional restriction from this layer                                                          |

The [plugin semantic model](https://biomejs.dev/reference/javascript-plugins/) resolves local bindings. The custom checks cannot reproduce TypeScript inference across modules, overloads, generics or control-flow narrowing. A method named catch can belong to a non-Promise. Biome's native type-aware rules also have their own inference and diagnostics. Keep `tsc --noEmit` or the project's existing typecheck in CI.

Cloudflare's TypeScript test exceptions cover test, spec, integration, e2e and `__tests__`. JavaScript skips the five unsafe value checks. Factory also allows console and explicit any in .test files and test-utils. Test files and Jest setup files declare the standard Jest globals and `__DEV__`. Use a project override for additional globals. Native mocks can use `require` in `jest.setup.ts`. Index files can re-export named symbols. Default exports are allowed in `*.config.*`, `mocks/` and `*.stories.*`. The `expo` layer exempts `*+api.ts` filenames under `app/` from the filename convention and allows default exports and re-exports in JSX or TSX files under `app/`, `app/+middleware.ts` and `App.tsx`. The `next` layer does the same under `app/`, `pages/`, `pages/api/` and in `middleware`. These directory exceptions apply to all matching files, including helpers.

## Inherited presets

Ultracite supplies the baseline for imports, correctness, React and accessibility. The [default preset](../presets/guardrails.json) adds selected rules from @nkzw/oxlint-config 4.2.1, including promise safety, array operations and comparison checks. Custom checks cover chained assertions, broad Record types with any, object or empty object values, aliases hiding unknown, local widening, Reflect.get/apply, conditional empty spreads and adjacent map/filter calls on identifiable arrays. Explicit unknown return types and `Record<string, unknown>` are allowed. Biome checks accumulator spread.

This is a selective port of inherited settings. It does not load Airbnb, Jest, the React ESLint compiler plugin, Oxlint's compiler diagnostics or the entire nkzw, Unicorn and Vitest suites. Import resolution, plugin options, autofixes and diagnostic counts can differ. The presets preserve Ultracite formatting.
