import {
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic
} from '@biomejs/runtime/plugin'

const ERROR_LOGGER = /(?:^|\.)log(?:Error|Exception)$/u
const LOGGER = /^log(?:Error|Exception|Info|Warn)$/u
const ERROR_CLASS = /^\w*Error$/u
const UNSTABLE_MOCK = /^jest\.(?:unstable_mockModule|doMock)$/u

const FUNCTIONS = nodeKinds(
  'JS_ARROW_FUNCTION_EXPRESSION',
  'JS_FUNCTION_EXPRESSION'
)

export const noExportedFunctionExpressions = defineRule({
  query: ast('JS_EXPORT'),
  run(node) {
    const clause = node.exportClause
    if (clause?.kind === 'JS_VARIABLE_DECLARATION_CLAUSE') {
      for (const item of clause.declaration?.declarators ?? []) {
        if (FUNCTIONS.has(item.initializer?.expression)) {
          registerDiagnostic(
            item.id ?? item,
            'error',
            'Use a function declaration for exported functions.'
          )
        }
      }
    }
    if (
      clause?.kind === 'JS_EXPORT_DEFAULT_EXPRESSION_CLAUSE' &&
      FUNCTIONS.has(clause.expression)
    ) {
      registerDiagnostic(
        clause,
        'error',
        'Use a function declaration for exported functions.'
      )
    }
  }
})

const CALLS = nodeKinds('JS_CALL_EXPRESSION')
const BLOCKS = nodeKinds(
  'JS_MODULE',
  'JS_SCRIPT',
  'JS_FUNCTION_BODY',
  'JS_BLOCK_STATEMENT'
)
const JEST_SETUP = /(?:^|[/\\])jest\.setup\.(?:ts|[cm]?js)$/u
const IS_TEST = /\.(?:test|spec)\.|(?:^|[/\\])__tests__[/\\]/u

export const noUnstableMockModule = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node) {
    if (UNSTABLE_MOCK.test(node.callee?.text ?? '')) {
      registerDiagnostic(
        node,
        'error',
        'Use jest.mock() so the mock can be hoisted.'
      )
    }
  }
})

export const jestMockRequireActual = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node, { filePath }) {
    if (
      node.callee?.text !== 'jest.mock' ||
      !IS_TEST.test(filePath) ||
      JEST_SETUP.test(filePath)
    ) {
      return
    }
    const factory = node.arguments?.args[1]
    if (
      !factory
        ?.descendants(CALLS)
        .some((call) => call.callee?.text === 'jest.requireActual')
    ) {
      registerDiagnostic(
        factory ?? node,
        'error',
        'Provide a mock factory that calls jest.requireActual().'
      )
      return
    }
    if (!FUNCTIONS.has(factory)) {
      return
    }
    const { body } = factory
    const first = body?.kind === 'JS_FUNCTION_BODY' ? body.statements[0] : body
    const value = first?.kind === 'JS_RETURN_STATEMENT' ? first.argument : first
    const object =
      value?.kind === 'JS_PARENTHESIZED_EXPRESSION' ? value.expression : value
    if (
      object?.kind !== 'JS_OBJECT_EXPRESSION' ||
      object.members.length !== 1
    ) {
      return
    }
    const [spread] = object.members
    if (
      spread?.kind === 'JS_SPREAD' &&
      spread.argument?.kind === 'JS_CALL_EXPRESSION' &&
      spread.argument.callee?.text === 'jest.requireActual'
    ) {
      registerDiagnostic(
        node,
        'error',
        'Remove this redundant mock or override at least one export.'
      )
    }
  }
})

export const structuredLogging = defineRule({
  query: ast('JS_NEW_EXPRESSION', 'JS_CALL_EXPRESSION'),
  run(node) {
    const args = node.arguments?.args ?? []
    const callee = node.callee?.text ?? ''
    const matches =
      node.kind === 'JS_NEW_EXPRESSION'
        ? ERROR_CLASS.test(callee) && args.length === 1
        : LOGGER.test(callee)
    if (!matches) {
      return
    }
    for (const arg of args) {
      if (
        (arg.kind === 'JS_TEMPLATE_EXPRESSION' &&
          arg.elements.some((part) => part.kind === 'JS_TEMPLATE_ELEMENT')) ||
        (arg.kind === 'JS_BINARY_EXPRESSION' && arg.operatorToken === '+')
      ) {
        registerDiagnostic(
          arg,
          'error',
          'Keep the message static and pass dynamic values as structured metadata.'
        )
        return
      }
    }
  }
})

export const noLogExceptionWithThrow = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node) {
    const name = node.callee?.text ?? ''
    if (!ERROR_LOGGER.test(name)) {
      return
    }
    const parents = node.ancestors()
    if (
      name.endsWith('logError') &&
      parents.some((parent) => parent.kind === 'JS_CATCH_CLAUSE')
    ) {
      registerDiagnostic(node, 'error', 'Use logException in a catch block.')
    }
    const block = parents.find((parent) => BLOCKS.has(parent))
    const statements =
      block?.kind === 'JS_MODULE' ? block.items : block?.statements
    if (
      statements?.some((statement) => statement.kind === 'JS_THROW_STATEMENT')
    ) {
      registerDiagnostic(
        node,
        'error',
        'Avoid duplicate reporting. Either log or throw in this block.'
      )
    }
  }
})

export const restrictedSyntax = defineRule({
  query: ast('JS_LABELED_STATEMENT', 'JS_FOR_IN_STATEMENT'),
  run(node) {
    registerDiagnostic(
      node,
      'error',
      node.kind === 'JS_FOR_IN_STATEMENT'
        ? 'Iterate over Object.keys(), values or entries.'
        : 'Remove the statement label.'
    )
  }
})

export const noChainedTypeAssertions = defineRule({
  query: ast('TS_AS_EXPRESSION', 'TS_TYPE_ASSERTION_EXPRESSION'),
  run(node) {
    const value = node.expression
    const inner =
      value?.kind === 'JS_PARENTHESIZED_EXPRESSION' ? value.expression : value
    if (
      inner?.kind === 'TS_AS_EXPRESSION' ||
      inner?.kind === 'TS_TYPE_ASSERTION_EXPRESSION'
    ) {
      registerDiagnostic(
        node,
        'error',
        'Narrow the value instead of using chained assertions.'
      )
    }
  }
})

export const useUnknownInCatchCallbackVariable = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node, { sourceType }) {
    if (sourceType.language.kind !== 'typescript') {
      return
    }
    const { callee } = node
    if (callee?.kind !== 'JS_STATIC_MEMBER_EXPRESSION') {
      return
    }
    const name = callee.member?.text
    if (name !== 'catch' && name !== 'then') {
      return
    }
    const fn = node.arguments?.args[name === 'catch' ? 0 : 1]
    if (!FUNCTIONS.has(fn)) {
      return
    }
    const params = fn.parameters
    const first = params?.kind === 'JS_PARAMETERS' ? params.items[0] : params
    if (
      first &&
      !(
        first.kind === 'JS_FORMAL_PARAMETER' &&
        first.typeAnnotation?.ty?.kind === 'TS_UNKNOWN_TYPE'
      )
    ) {
      registerDiagnostic(
        first,
        'error',
        'Type the rejection reason as unknown and narrow it before use.'
      )
    }
  }
})
