import {
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic
} from '@biomejs/runtime/plugin'

const COMPONENT = /^[A-Z]/u
const ALLOWED_FILE =
  /\.(?:page|module|layout|view|provider|test|spec|stories)\.tsx$/u

const FUNCTIONS = nodeKinds(
  'JS_ARROW_FUNCTION_EXPRESSION',
  'JS_FUNCTION_EXPRESSION'
)
const MESSAGE =
  'Use a .page.tsx, .module.tsx, .layout.tsx, .view.tsx or .provider.tsx file for public components.'

export const restrictTsxComponents = defineRule({
  query: ast('JS_EXPORT'),
  run(node, { filePath }) {
    if (ALLOWED_FILE.test(filePath)) {
      return
    }
    const clause = node.exportClause
    if (clause?.kind === 'JS_VARIABLE_DECLARATION_CLAUSE') {
      for (const item of clause.declaration?.declarators ?? []) {
        if (
          FUNCTIONS.has(item.initializer?.expression) &&
          COMPONENT.test(item.id?.text ?? '')
        ) {
          registerDiagnostic(item, 'error', MESSAGE)
        }
      }
      return
    }
    const declaration =
      clause?.kind === 'JS_EXPORT_DEFAULT_DECLARATION_CLAUSE'
        ? clause.declaration
        : clause
    if (
      (declaration?.kind === 'JS_FUNCTION_DECLARATION' ||
        declaration?.kind === 'JS_FUNCTION_EXPORT_DEFAULT_DECLARATION') &&
      COMPONENT.test(declaration.id?.text ?? '')
    ) {
      registerDiagnostic(node, 'error', MESSAGE)
    }
    if (
      clause?.kind === 'JS_EXPORT_DEFAULT_EXPRESSION_CLAUSE' &&
      clause.expression?.kind === 'JS_IDENTIFIER_EXPRESSION' &&
      COMPONENT.test(clause.expression.text)
    ) {
      registerDiagnostic(node, 'error', MESSAGE)
    }
  }
})
