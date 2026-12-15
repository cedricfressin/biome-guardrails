import type { AnyJsAstNode, SemanticModel } from '@biomejs/runtime/plugin'
import {
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic
} from '@biomejs/runtime/plugin'

const TEST =
  /(?:^|[/\\])__tests__[/\\]|\.(?:test|spec|integration|e2e)\.[cm]?tsx?$/u
const ASSERTIONS = nodeKinds('TS_AS_EXPRESSION', 'TS_TYPE_ASSERTION_EXPRESSION')
const UNKNOWN = nodeKinds('TS_UNKNOWN_TYPE', 'TS_ANY_TYPE')
const ESCAPES = nodeKinds(
  'JS_INITIALIZER_CLAUSE',
  'JS_CALL_ARGUMENT_LIST',
  'JS_RETURN_STATEMENT',
  'JS_PROPERTY_OBJECT_MEMBER',
  'JS_ASSIGNMENT_EXPRESSION'
)
const REFLECT = new Set(['Reflect.get', 'Reflect.apply'])

function declaration(node: AnyJsAstNode | undefined, model: SemanticModel) {
  if (node?.kind === 'JS_IDENTIFIER_EXPRESSION' && node.name) {
    return model.binding(node.name)?.syntax().parent
  }
}

function annotation(node: AnyJsAstNode | undefined) {
  if (node?.kind === 'JS_FORMAL_PARAMETER') {
    return node.typeAnnotation?.ty
  }
  if (
    node?.kind === 'JS_VARIABLE_DECLARATOR' &&
    node.variableAnnotation?.kind === 'TS_TYPE_ANNOTATION'
  ) {
    return node.variableAnnotation.ty
  }
}

function isAny(node: AnyJsAstNode | undefined, model: SemanticModel) {
  if (ASSERTIONS.has(node)) {
    return node.ty?.kind === 'TS_ANY_TYPE'
  }
  const source = declaration(node, model)
  if (annotation(source)?.kind === 'TS_ANY_TYPE') {
    return true
  }
  if (source?.kind === 'JS_VARIABLE_DECLARATOR' && !source.variableAnnotation) {
    const value = source.initializer?.expression
    return ASSERTIONS.has(value) && value.ty?.kind === 'TS_ANY_TYPE'
  }
  return false
}

export const noUnsafeCall = defineRule({
  query: ast('JS_CALL_EXPRESSION', 'JS_NEW_EXPRESSION', { semantic: true }),
  run(node, { model, sourceType }) {
    if (
      sourceType.language.kind === 'typescript' &&
      isAny(node.callee, model)
    ) {
      registerDiagnostic(
        node,
        'error',
        'Avoid an unsafe call. Narrow the callable before invoking it.'
      )
    }
  }
})

export const noUnsafeAssignment = defineRule({
  query: ast('JS_VARIABLE_DECLARATOR', { semantic: true }),
  run(node, { model, filePath, sourceType }) {
    if (
      sourceType.language.kind !== 'typescript' ||
      TEST.test(filePath) ||
      UNKNOWN.has(annotation(node))
    ) {
      return
    }
    if (isAny(node.initializer?.expression, model)) {
      registerDiagnostic(
        node,
        'error',
        'Avoid an unsafe assignment. Receive this value as unknown.'
      )
    }
  }
})

export const noUnsafeArgument = defineRule({
  query: ast('JS_CALL_EXPRESSION', { semantic: true }),
  run(node, { model, filePath, sourceType }) {
    if (sourceType.language.kind !== 'typescript' || TEST.test(filePath)) {
      return
    }
    const target = declaration(node.callee, model)
    if (target?.kind !== 'JS_FUNCTION_DECLARATION') {
      return
    }
    const parameters = target.parameters?.items
    node.arguments?.args.forEach((value, index) => {
      const type = annotation(parameters?.[index])
      if (type && !UNKNOWN.has(type) && isAny(value, model)) {
        registerDiagnostic(
          value,
          'error',
          'Narrow this unsafe argument before calling the function.'
        )
      }
    })
  }
})

export const unboundMethod = defineRule({
  query: ast('JS_STATIC_MEMBER_EXPRESSION', { semantic: true }),
  run(node, { model, filePath, sourceType }) {
    if (
      sourceType.language.kind !== 'typescript' ||
      TEST.test(filePath) ||
      !ESCAPES.has(node.parent)
    ) {
      return
    }
    const source = declaration(node.object, model)
    const value =
      source?.kind === 'JS_VARIABLE_DECLARATOR'
        ? source.initializer?.expression
        : node.object
    if (value?.kind !== 'JS_NEW_EXPRESSION') {
      return
    }
    const owner = declaration(value.callee, model)
    if (owner?.kind !== 'JS_CLASS_DECLARATION') {
      return
    }
    if (
      owner.members.some(
        (member) =>
          member.kind === 'JS_METHOD_CLASS_MEMBER' &&
          member.name?.text === node.member?.text &&
          !member.parameters?.text.includes('this: void')
      )
    ) {
      registerDiagnostic(
        node,
        'error',
        'Wrap this unbound method in an arrow function or bind its receiver.'
      )
    }
  }
})

export const noDynamicReflect = defineRule({
  query: ast('JS_CALL_EXPRESSION', { semantic: true }),
  run(node, { model }) {
    const { callee } = node
    if (
      callee?.kind === 'JS_STATIC_MEMBER_EXPRESSION' &&
      REFLECT.has(callee.text) &&
      !declaration(callee.object, model)
    ) {
      registerDiagnostic(
        node,
        'error',
        'Use typed property access or a direct call instead of Reflect.'
      )
    }
  }
})

export const noUnknownContracts = defineRule({
  query: ast('TS_TYPE_ALIAS_DECLARATION', 'TS_RETURN_TYPE_ANNOTATION'),
  run(node) {
    const type = node.ty
    const alias = node.kind === 'TS_TYPE_ALIAS_DECLARATION'
    const variants = type?.kind === 'TS_UNION_TYPE' ? type.types : [type]
    const unknown = variants.some(
      (value) =>
        value?.kind === 'TS_UNKNOWN_TYPE' ||
        (!alias &&
          value?.kind === 'TS_REFERENCE_TYPE' &&
          (value.name?.text === 'Promise' ||
            value.name?.text === 'PromiseLike') &&
          value.typeArguments?.tsTypeArgumentList[0]?.kind ===
            'TS_UNKNOWN_TYPE')
    )
    if (unknown) {
      registerDiagnostic(
        node,
        'error',
        alias
          ? 'This alias hides unknown. Keep it explicit at the boundary.'
          : 'Parse the value and return a domain type.'
      )
    }
  }
})

export const noConditionalEmptyObjectSpread = defineRule({
  query: ast('JS_SPREAD'),
  run(node) {
    if (node.parent?.kind !== 'JS_OBJECT_MEMBER_LIST') {
      return
    }
    const value =
      node.argument?.kind === 'JS_PARENTHESIZED_EXPRESSION'
        ? node.argument.expression
        : node.argument
    if (
      value?.kind === 'JS_CONDITIONAL_EXPRESSION' &&
      [value.consequent, value.alternate].some(
        (item) => item?.kind === 'JS_OBJECT_EXPRESSION' && !item.members.length
      )
    ) {
      registerDiagnostic(
        node,
        'error',
        'Use a conditional spread with a value or spread null.'
      )
    }
  }
})

export const noArrayFilterMap = defineRule({
  query: ast('JS_CALL_EXPRESSION', { semantic: true }),
  run(node, { model }) {
    const outer = node.callee
    if (
      outer?.kind !== 'JS_STATIC_MEMBER_EXPRESSION' ||
      outer.object?.kind !== 'JS_CALL_EXPRESSION'
    ) {
      return
    }
    const inner = outer.object.callee
    if (inner?.kind !== 'JS_STATIC_MEMBER_EXPRESSION') {
      return
    }
    const pair = [inner.member?.text, outer.member?.text].join('.')
    if (pair !== 'filter.map' && pair !== 'map.filter') {
      return
    }
    const source = declaration(inner.object, model)
    if (
      inner.object?.kind === 'JS_ARRAY_EXPRESSION' ||
      (source?.kind === 'JS_VARIABLE_DECLARATOR' &&
        source.initializer?.expression?.kind === 'JS_ARRAY_EXPRESSION') ||
      annotation(source)?.kind === 'TS_ARRAY_TYPE'
    ) {
      registerDiagnostic(
        node,
        'error',
        'Combine these array passes with flatMap or a single loop.'
      )
    }
  }
})

const BROAD_KEYS = new Set(['string', 'number', 'symbol', 'PropertyKey'])
const BROAD_VALUES = new Set(['unknown', 'any', 'object', '{}'])
const KNOWN_VALUES = nodeKinds(
  'JS_NUMBER_LITERAL_EXPRESSION',
  'JS_STRING_LITERAL_EXPRESSION',
  'JS_BOOLEAN_LITERAL_EXPRESSION',
  'JS_OBJECT_EXPRESSION',
  'JS_ARRAY_EXPRESSION',
  'JS_NEW_EXPRESSION',
  'JS_TEMPLATE_EXPRESSION',
  'JS_ARROW_FUNCTION_EXPRESSION',
  'JS_FUNCTION_EXPRESSION'
)

export const noConfusingNonNullAssertion = defineRule({
  query: ast('JS_BINARY_EXPRESSION'),
  run(node) {
    if (
      (node.operatorToken === '==' || node.operatorToken === '===') &&
      node.left?.text.endsWith('!')
    ) {
      registerDiagnostic(
        node.left,
        'error',
        'Remove the confusing non-null assertion before this equality operator.'
      )
    }
  }
})

export const noUnsafeDictionaryType = defineRule({
  query: ast('TS_REFERENCE_TYPE'),
  run(node) {
    if (node.name?.text !== 'Record') {
      return
    }
    const [key, value] = node.typeArguments?.tsTypeArgumentList ?? []
    if (
      key &&
      value &&
      BROAD_KEYS.has(key.text) &&
      BROAD_VALUES.has(value.text)
    ) {
      registerDiagnostic(
        node,
        'error',
        'Use a dictionary with specific keys or a validated value type.'
      )
    }
  }
})

export const noWidenThenAssert = defineRule({
  query: ast('TS_AS_EXPRESSION', 'TS_TYPE_ASSERTION_EXPRESSION', {
    semantic: true
  }),
  run(node, { model }) {
    const source = declaration(node.expression, model)
    if (source?.kind !== 'JS_VARIABLE_DECLARATOR' || UNKNOWN.has(node.ty)) {
      return
    }
    const parent = source.parent?.parent
    if (
      parent?.kind !== 'JS_VARIABLE_DECLARATION' ||
      parent.kindToken !== 'const'
    ) {
      return
    }
    const value = source.initializer?.expression
    const known =
      ASSERTIONS.has(value) && UNKNOWN.has(value.ty) ? value.expression : value
    if (
      KNOWN_VALUES.has(known) &&
      (UNKNOWN.has(annotation(source)) || ASSERTIONS.has(value))
    ) {
      registerDiagnostic(
        node,
        'error',
        'Keep the precise type instead of widening it before an assertion.'
      )
    }
  }
})
