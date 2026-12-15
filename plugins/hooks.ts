import {
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic
} from '@biomejs/runtime/plugin'

const TAG_SEPARATOR = /[.(]/u
const TEST_OR_STORY = /\.(?:test|spec|stories)\./u
const EFFECT = /^(?:React\.)?\w*effect$/iu
const TEST_FILE = /\.(?:test|spec)\./u

const HOOKS = nodeKinds(
  'JS_VARIABLE_DECLARATOR',
  'JS_FUNCTION_DECLARATION',
  'JS_FUNCTION_EXPRESSION',
  'JS_FUNCTION_EXPORT_DEFAULT_DECLARATION'
)
const FUNCTIONS = nodeKinds('JS_FUNCTION_BODY', 'JS_ARROW_FUNCTION_EXPRESSION')
const IMPORTS = nodeKinds(
  'JS_NAMESPACE_IMPORT_SPECIFIER',
  'JS_DEFAULT_IMPORT_SPECIFIER'
)
const SOURCES = nodeKinds('JS_MODULE_SOURCE')

export const noUseEffectInHooks = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node, { filePath }) {
    if (TEST_FILE.test(filePath) || !EFFECT.test(node.callee?.text ?? '')) {
      return
    }
    if (
      node
        .ancestors()
        .some(
          (parent) => HOOKS.has(parent) && parent.id?.text.startsWith('use')
        )
    ) {
      registerDiagnostic(
        node,
        'error',
        'Avoid effects inside a custom hook. Move the effect to its caller.'
      )
    }
  }
})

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
