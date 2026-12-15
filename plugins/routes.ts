import type { AnyJsAstNode } from '@biomejs/runtime/plugin'
import {
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic
} from '@biomejs/runtime/plugin'

const SCHEMAS = /[/\\]schemas[/\\]/u
const HANDLER_FACTORY = /(?:Handler|Middleware)/u
const MIDDLEWARE = /(?:^|\.)handle\w*Middleware$/u

const HTTP = /^(?:GET|HEAD|POST|DELETE|PUT|PATCH|OPTIONS)$/u
const V0 = /(?:^|[/\\])api[/\\]v0[/\\]/u
const FUNCTIONS = nodeKinds(
  'JS_ARROW_FUNCTION_EXPRESSION',
  'JS_FUNCTION_EXPRESSION',
  'JS_FUNCTION_DECLARATION'
)

function startsWithMiddleware(fn: AnyJsAstNode, v0: boolean) {
  if (!FUNCTIONS.has(fn)) {
    return false
  }
  const { body } = fn
  const first =
    body?.kind === 'JS_FUNCTION_BODY'
      ? body.statements.find((item) => item.kind !== 'JS_EMPTY_STATEMENT')
      : body
  let expr = first
  if (first?.kind === 'JS_RETURN_STATEMENT') {
    expr = first.argument
  }
  if (first?.kind === 'JS_EXPRESSION_STATEMENT') {
    expr = first.expression
  }
  if (!v0 && first?.kind === 'JS_VARIABLE_STATEMENT') {
    expr = first.declaration?.declarators[0]?.initializer?.expression
  }
  if (!v0 && expr?.kind === 'JS_AWAIT_EXPRESSION') {
    expr = expr.argument
  }
  if (expr?.kind !== 'JS_CALL_EXPRESSION') {
    return false
  }
  return v0
    ? expr.callee?.text === 'handleV0RouteMiddleware'
    : MIDDLEWARE.test(expr.callee?.text ?? '')
}

export const requireRouteMiddleware = defineRule({
  query: ast('JS_MODULE'),
  run(root, { filePath }) {
    if (V0.test(filePath) || !filePath.endsWith('route.ts')) {
      return
    }
    let found = false
    function check(name: string, value: AnyJsAstNode | undefined) {
      if (
        value?.kind === 'JS_CALL_EXPRESSION' &&
        HANDLER_FACTORY.test(value.callee?.text ?? '')
      ) {
        found = true
      }
      if (!(HTTP.test(name) && FUNCTIONS.has(value))) {
        return
      }
      found = true
      if (!startsWithMiddleware(value, false)) {
        registerDiagnostic(
          value,
          'error',
          'Call handle*Middleware first in this route handler.'
        )
      }
    }
    for (const item of root.items) {
      if (
        item.kind === 'JS_EXPRESSION_STATEMENT' &&
        item.expression?.kind === 'JS_ASSIGNMENT_EXPRESSION' &&
        item.expression.left?.text.startsWith('exports.')
      ) {
        check(item.expression.left.text.slice(8), item.expression.right)
      }
      if (item.kind !== 'JS_EXPORT') {
        continue
      }
      const clause = item.exportClause
      if (clause?.kind === 'JS_FUNCTION_DECLARATION') {
        check(clause.id?.text ?? '', clause)
      }
      if (clause?.kind === 'JS_VARIABLE_DECLARATION_CLAUSE') {
        for (const entry of clause.declaration?.declarators ?? []) {
          check(entry.id?.text ?? '', entry.initializer?.expression)
        }
      }
    }
    if (!found) {
      registerDiagnostic(
        root,
        'error',
        'Export a route handler starting with handle*Middleware.'
      )
    }
  }
})

export const requireV0RouteHandleMiddleware = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node, { filePath }) {
    if (
      !(
        V0.test(filePath) &&
        filePath.endsWith('route.ts') &&
        node.callee?.text.endsWith('.handler')
      )
    ) {
      return
    }
    const fn = node.arguments?.args[0]
    if (FUNCTIONS.has(fn) && !startsWithMiddleware(fn, true)) {
      registerDiagnostic(
        fn,
        'error',
        'Call handleV0RouteMiddleware first in this handler.'
      )
    }
  }
})

export const requireV0StrictSchemas = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node, { filePath }) {
    if (
      !(
        V0.test(filePath) &&
        (SCHEMAS.test(filePath) || filePath.endsWith('route.ts'))
      )
    ) {
      return
    }
    if (
      node.callee?.text !== 'z.object' &&
      !node.callee?.text.endsWith('.extend')
    ) {
      return
    }
    for (const parent of node.ancestors()) {
      if (parent.kind === 'JS_STATIC_MEMBER_EXPRESSION') {
        if (
          parent.member?.text === 'strict' &&
          parent.parent?.kind === 'JS_CALL_EXPRESSION'
        ) {
          return
        }
      } else if (parent.kind !== 'JS_CALL_EXPRESSION') {
        break
      }
    }
    registerDiagnostic(
      node,
      'error',
      'Add .strict() to reject unknown v0 schema properties.'
    )
  }
})
