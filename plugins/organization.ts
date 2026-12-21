import type { AnyJsAstNode } from '@biomejs/runtime/plugin'
import {
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic
} from '@biomejs/runtime/plugin'

const TEST_FILE = /\.(?:test|spec)\./u
const TEST_CALL =
  /^(?:describe|it|test|beforeEach|afterEach|beforeAll|afterAll|expect|jest|vitest|cy|assert|should|mock)(?:\.|$)/u
const TEST_NAME = /.+\.test\.tsx?$/u
const TEST_DIRECTORY = /(?:^|[/\\])test[/\\]/u
const DEDICATED_FILE = /^(?:types\.ts|(?:constants|errors)\.tsx?)$/u
const SEPARATOR = /[/\\]/u
const CONSTANT_DEPENDENCY =
  /\/(?:constants|schema)(?:\.ts)?$|\.(?:mp4|webm|ogg|mp3|wav|png|jpe?g|gif|svg|webp)$/u
const ERROR_DEPENDENCY = /\/(?:constants|errors)(?:\.ts)?$/u
const SCHEMA_MODULE = /\/schema(?:\.ts)?$/u
const TYPE_IMPORT = /^import\s+type\b/u
const TYPE_MODULE = /\/types(?:\.ts)?$/u
const INTERNAL = /^(?:\.|\/|@\/|~\/)/u

const TYPES = nodeKinds('TS_TYPE_ALIAS_DECLARATION', 'TS_INTERFACE_DECLARATION')
const VARIABLES = nodeKinds(
  'JS_VARIABLE_DECLARATION_CLAUSE',
  'JS_VARIABLE_STATEMENT'
)
const REEXPORTS = nodeKinds(
  'JS_EXPORT_NAMED_CLAUSE',
  'JS_EXPORT_NAMED_FROM_CLAUSE',
  'JS_EXPORT_FROM_CLAUSE'
)
const SOURCES = nodeKinds('JS_MODULE_SOURCE')
const CALLS = nodeKinds('JS_CALL_EXPRESSION')
const IS_MOCK =
  /^(?:(?:mock|createMock|makeMock|makeTest|generateMock|generateTest|fake|stub)[A-Z])|(?:Test|Mock)Factory$/u
const IS_TEST_UTIL = /(?:^|[/\\])test-utils[/\\]/u
const IS_TEST_SUPPORT =
  /(?:^|[/\\])(?:tests?|__tests__|__mocks__|mocks|jest)[/\\]|(?:^|[/\\])jest\.setup\./u

function isErrorClass(node: AnyJsAstNode) {
  return (
    node.kind === 'JS_CLASS_DECLARATION' &&
    node.extendsClause?.superClass?.text.includes('Error')
  )
}

function isAllowedImport(file: string, node: AnyJsAstNode) {
  const source = node.descendants(SOURCES)[0]?.text.slice(1, -1) ?? ''
  if (!INTERNAL.test(source) || TYPE_MODULE.test(source)) {
    return true
  }
  if (file === 'types.ts') {
    return TYPE_IMPORT.test(node.text) || SCHEMA_MODULE.test(source)
  }
  if (file.startsWith('errors.')) {
    return ERROR_DEPENDENCY.test(source)
  }
  return CONSTANT_DEPENDENCY.test(source)
}

function isAllowedDeclaration(file: string, node: AnyJsAstNode) {
  if (REEXPORTS.has(node)) {
    return true
  }
  if (file === 'types.ts') {
    return TYPES.has(node)
  }
  if (file.startsWith('errors.')) {
    return isErrorClass(node)
  }
  return VARIABLES.has(node) && node.declaration?.kindToken === 'const'
}

// A file named types, constants or errors holds only what its name announces.
export const fileOrganization = defineRule({
  query: ast('JS_MODULE'),
  run(root, { filePath }) {
    const file = filePath.split(SEPARATOR).pop() ?? ''
    if (!DEDICATED_FILE.test(file)) {
      return
    }
    for (const item of root.items) {
      const node = item.kind === 'JS_EXPORT' ? item.exportClause : item
      if (!node) {
        continue
      }
      if (node.kind === 'JS_IMPORT') {
        if (!isAllowedImport(file, node)) {
          registerDiagnostic(
            node,
            'error',
            `Invalid import for ${file}. Check the allowed module dependencies.`
          )
        }
      } else if (!isAllowedDeclaration(file, node)) {
        registerDiagnostic(
          node,
          'error',
          `Only declarations belonging to ${file} are allowed here.`
        )
      }
    }
  }
})

export const testFileLocation = defineRule({
  query: ast('JS_MODULE'),
  run(root, { filePath }) {
    if (!filePath.includes('.test.')) {
      return
    }
    if (TEST_DIRECTORY.test(filePath) || !TEST_NAME.test(filePath)) {
      registerDiagnostic(
        root,
        'error',
        'Please colocate tests beside the source or in its __tests__ directory.'
      )
    }
    if (
      !root
        .descendants(CALLS)
        .some((call) => TEST_CALL.test(call.callee?.text ?? ''))
    ) {
      registerDiagnostic(root, 'error', 'Add a test block to this test file.')
    }
  }
})

export const testUtilsOrganization = defineRule({
  query: ast('JS_FUNCTION_DECLARATION', 'JS_VARIABLE_DECLARATOR'),
  run(node, { filePath }) {
    if (TEST_FILE.test(filePath)) {
      return
    }
    const name = node.id?.text ?? ''
    if (IS_TEST_UTIL.test(filePath)) {
      if (
        name.includes('mock') &&
        !name.includes('Mock') &&
        !IS_MOCK.test(name)
      ) {
        registerDiagnostic(node, 'error', 'Name mocks mockX or createMockX.')
      }
    } else if (IS_MOCK.test(name) && !IS_TEST_SUPPORT.test(filePath)) {
      registerDiagnostic(
        node,
        'error',
        'Move mocks and fixtures to test-utils or a test directory.'
      )
    }
  }
})
