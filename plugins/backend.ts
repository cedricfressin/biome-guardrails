import { ast, defineRule, registerDiagnostic } from '@biomejs/runtime/plugin'

const RELATIVE_PATH = /^['"`]\./u
const JEST_MOCK = /^jest\.(?:mock|doMock|unmock|dontMock)$/u
const IS_TEST = /\.(?:test|spec)\.|(?:^|[/\\])__tests__[/\\]/u

export const jestMockAbsolutePaths = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node, { filePath }) {
    if (!(IS_TEST.test(filePath) && JEST_MOCK.test(node.callee?.text ?? ''))) {
      return
    }
    const arg = node.arguments?.args[0]
    if (
      arg &&
      (RELATIVE_PATH.test(arg.text) ||
        (arg.kind === 'JS_CALL_EXPRESSION' &&
          arg.callee?.text === 'require.resolve'))
    ) {
      registerDiagnostic(
        arg,
        'error',
        'Use an absolute module path in Jest mocks.'
      )
    }
  }
})

export const absoluteImports = defineRule({
  query: ast('JS_MODULE_SOURCE'),
  run(node) {
    if (node.text[1] === '.') {
      registerDiagnostic(node, 'error', 'Use an absolute import path.')
    }
  }
})

export const useMetaError = defineRule({
  query: ast('JS_THROW_STATEMENT'),
  run(node) {
    if (
      node.argument?.kind === 'JS_NEW_EXPRESSION' &&
      node.argument.callee?.text === 'Error'
    ) {
      registerDiagnostic(
        node,
        'error',
        'Throw a MetaError with structured metadata.'
      )
    }
  }
})
