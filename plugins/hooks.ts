import {
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic
} from '@biomejs/runtime/plugin'

const TAG_SEPARATOR = /[.(]/u
const TEST_OR_STORY = /\.(?:test|spec|stories)\./u
const FUNCTIONS = nodeKinds('JS_FUNCTION_BODY', 'JS_ARROW_FUNCTION_EXPRESSION')
const IMPORTS = nodeKinds(
  'JS_NAMESPACE_IMPORT_SPECIFIER',
  'JS_DEFAULT_IMPORT_SPECIFIER'
)
const SOURCES = nodeKinds('JS_MODULE_SOURCE')

export const noDynamicStyledComponents = defineRule({
  query: ast('JS_TEMPLATE_EXPRESSION'),
  run(node, { filePath }) {
    if (!node.tag || TEST_OR_STORY.test(filePath)) {
      return
    }
    const parents = node.ancestors()
    if (!parents.some((parent) => FUNCTIONS.has(parent))) {
      return
    }
    const root = parents.at(-1)
    const [name] = node.tag.text.split(TAG_SEPARATOR)
    const imported = root?.descendants(IMPORTS).some((spec) => {
      const statement = spec
        .ancestors()
        .find((parent) => parent.kind === 'JS_IMPORT')
      return (
        spec.localName?.text === name &&
        statement?.descendants(SOURCES)[0]?.text.slice(1, -1) ===
          'styled-components'
      )
    })
    if (imported) {
      registerDiagnostic(
        node,
        'error',
        'Hoist styled components to module scope.'
      )
    }
  }
})
