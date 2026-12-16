import type { JsExport } from '@biomejs/runtime/plugin'
import {
  ast,
  defineRule,
  nodeKinds,
  registerDiagnostic
} from '@biomejs/runtime/plugin'

const LOCATION = /^window\.location\.(?:assign|replace|href)$/u
const EVENT_TYPE = /^React\.\w*Event$/u
const EFFECT_HOOK = /^(?:React\.)?use(?:Layout)?Effect$/u
const MEMO_HOOK = /^(?:React\.)?use(?:Memo|Callback)$/u
const COMPONENT = /^[A-Z]/u
const SEPARATOR = /[/\\]/u

const FUNCTIONS = nodeKinds(
  'JS_ARROW_FUNCTION_EXPRESSION',
  'JS_FUNCTION_EXPRESSION'
)
const SKIP =
  /^(?:utils|constants|types|index)\.[jt]sx?$|\.(?:test|spec|stories)\./u
const SUFFIX = /(?:Page|Module|Layout|View|Provider)$/u

function exportName(item: JsExport) {
  const clause = item.exportClause
  if (clause?.kind === 'JS_FUNCTION_DECLARATION') {
    return clause.id?.text
  }
  if (clause?.kind === 'JS_EXPORT_DEFAULT_DECLARATION_CLAUSE') {
    return clause.declaration?.id?.text
  }
  if (
    clause?.kind === 'JS_EXPORT_DEFAULT_EXPRESSION_CLAUSE' &&
    clause.expression?.kind === 'JS_IDENTIFIER_EXPRESSION'
  ) {
    return clause.expression.text
  }
  if (clause?.kind === 'JS_VARIABLE_DECLARATION_CLAUSE') {
    const first = clause.declaration?.declarators[0]
    if (FUNCTIONS.has(first?.initializer?.expression)) {
      return first?.id?.text
    }
  }
}

export const filenameMatchExport = defineRule({
  query: ast('JS_MODULE'),
  run(root, { filePath }) {
    const file = filePath.split(SEPARATOR).pop() ?? ''
    if (SKIP.test(file)) {
      return
    }
    const items = root.items
      .filter((item) => item.kind === 'JS_EXPORT')
      .flatMap((item) => {
        const name = exportName(item)
        return name ? [{ item, name }] : []
      })
    const components = items.filter(({ name }) => COMPONENT.test(name))
    const selected = components.length ? components : items
    if (selected.length !== 1) {
      return
    }
    const [{ item: exported, name: symbol }] = selected
    const expected =
      symbol.replace(SUFFIX, (part) => `.${part.toLowerCase()}`) +
      file.slice(file.lastIndexOf('.'))
    if (file !== expected) {
      registerDiagnostic(
        exported,
        'error',
        `Rename this file to ${expected} to match its export.`
      )
    }
  }
})

const EFFECT = /^(?:React\.)?use[A-Z0-9]\w*Effect$/u
const HOOK_NAME = /^use[A-Z0-9]/u
const TEST_FILE = /\.(?:test|spec)\./u

const HOOKS = nodeKinds(
  'JS_VARIABLE_DECLARATOR',
  'JS_FUNCTION_DECLARATION',
  'JS_FUNCTION_EXPRESSION',
  'JS_FUNCTION_EXPORT_DEFAULT_DECLARATION'
)
export const noUseEffectInHooks = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node, { filePath }) {
    const name = node.callee?.text ?? ''
    if (
      TEST_FILE.test(filePath) ||
      EFFECT_HOOK.test(name) ||
      !EFFECT.test(name)
    ) {
      return
    }
    if (
      node
        .ancestors()
        .some(
          (parent) => HOOKS.has(parent) && HOOK_NAME.test(parent.id?.text ?? '')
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

export const frontendCalls = defineRule({
  query: ast('JS_CALL_EXPRESSION'),
  run(node) {
    const name = node.callee?.text ?? ''
    if (MEMO_HOOK.test(name)) {
      registerDiagnostic(
        node,
        'error',
        'Let React Compiler handle memoization.'
      )
    }
    if (EFFECT_HOOK.test(name)) {
      registerDiagnostic(
        node,
        'error',
        'Use a dedicated hook or derive the value during render.'
      )
    }
    if (name === 'fetch') {
      registerDiagnostic(
        node,
        'error',
        'Use the project API client instead of fetch.'
      )
    }
  }
})

export const frontendNavigation = defineRule({
  query: ast(
    'JS_STATIC_MEMBER_EXPRESSION',
    'JS_ASSIGNMENT_EXPRESSION',
    'TS_REFERENCE_TYPE'
  ),
  run(node) {
    if (node.kind === 'TS_REFERENCE_TYPE') {
      if (EVENT_TYPE.test(node.name?.text ?? '')) {
        registerDiagnostic(
          node,
          'error',
          'Import the event type directly from react.'
        )
      }
    } else if (
      node.kind === 'JS_ASSIGNMENT_EXPRESSION'
        ? node.left?.text === 'window.location'
        : LOCATION.test(node.text)
    ) {
      registerDiagnostic(node, 'error', 'Navigate with the application router.')
    }
  }
})

export const frontendElements = defineRule({
  query: ast('JSX_OPENING_ELEMENT', 'JSX_SELF_CLOSING_ELEMENT'),
  run(node) {
    let link = node.name?.text === 'a'
    let blank = false
    for (const attr of node.attributes) {
      if (attr.kind !== 'JSX_ATTRIBUTE') {
        continue
      }
      const name = attr.name?.text
      const value = attr.initializer?.value?.text.slice(1, -1)
      if (name === 'as' && value === 'a') {
        link = true
      }
      if (name === 'target' && value === '_blank') {
        blank = true
      }
      if (name === 'style' || name === 'className') {
        registerDiagnostic(
          attr,
          'error',
          `Use design system props instead of ${name}.`
        )
      }
    }
    if (link && !blank) {
      registerDiagnostic(
        node,
        'error',
        'Use a router link or open an external link with target="_blank".'
      )
    }
  }
})
