import {
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic
} from '@biomejs/runtime/plugin'

const TEST_OR_STORY = /\.(?:test|spec|stories)\./u

const TAGS = new Set(
  'div span p h1 h2 h3 h4 h5 h6 section article aside header footer main nav strong em b i u s small mark del ins sub sup blockquote cite q code pre kbd samp var time address abbr dfn label legend caption th td li dt dd figcaption summary'.split(
    ' '
  )
)
const TEXT = nodeKinds(
  'JS_TEMPLATE_EXPRESSION',
  'JS_CONDITIONAL_EXPRESSION',
  'JS_STATIC_MEMBER_EXPRESSION',
  'JS_COMPUTED_MEMBER_EXPRESSION'
)

export const noPlainHtmlTextElements = defineRule({
  query: ast('JSX_ELEMENT'),
  run(node, { filePath }) {
    const name = node.openingElement?.name
    if (!(name && TAGS.has(name.text)) || TEST_OR_STORY.test(filePath)) {
      return
    }
    const hasText = node.elements.some((child) => {
      if (child.kind === 'JSX_TEXT') {
        return child.text.trim().length > 0
      }
      if (child.kind !== 'JSX_EXPRESSION_CHILD') {
        return false
      }
      const value = child.expression
      if (value?.kind === 'JS_STRING_LITERAL_EXPRESSION') {
        return value.text.slice(1, -1).trim().length > 0
      }
      if (value?.kind === 'JS_IDENTIFIER_EXPRESSION') {
        return value.text !== 'undefined'
      }
      return (
        TEXT.has(value) ||
        (value?.kind === 'JS_BINARY_EXPRESSION' && value.operatorToken === '+')
      )
    })
    if (hasText) {
      registerDiagnostic(
        name,
        'error',
        'Wrap text in a typography component such as Text or Header.'
      )
    }
  }
})
