#!/usr/bin/env node
import { existsSync, readdirSync } from 'node:fs'
import { dirname, extname, join, sep } from 'node:path'
import { parseArgs } from 'node:util'

const { values, positionals } = parseArgs({
  options: { frontend: { type: 'boolean' } },
  allowPositionals: true
})
const SKIP = new Set([
  'node_modules',
  '__tests__',
  '.git',
  '.expo',
  '.next',
  'coverage',
  'build',
  'dist'
])
const BACKEND =
  /^(?:enums|schema|types|constants|errors|index|env|config|route)\.ts$|^use|\.config\.ts$/u
const FRONTEND =
  /^(?:(?:index|types|constants|enums|style-props|config|schema)\.tsx?|(?:layout|page|loading|error|not-found|template|default)\.tsx)$/u
const EXPO_GLUE =
  /(?:^|[/\\])app[/\\](?:.*[/\\])?(?:_layout\.tsx|\+(?:html|not-found)\.tsx|\+middleware\.ts)$/u
const COMPANION = /\.(?:test|stories|d)\.tsx?$/u

function check(directory) {
  const current = sep + directory
  if (
    current.endsWith(sep + join('tests', 'fixtures')) ||
    (values.frontend && current.endsWith(sep + join('lib', 'services')))
  ) {
    return
  }
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const { name } = entry
    const path = join(directory, name)
    if (entry.isDirectory() && !SKIP.has(name)) {
      check(path)
    }
    if (
      !entry.isFile() ||
      COMPANION.test(name) ||
      name === 'jest.setup.ts' ||
      EXPO_GLUE.test(path)
    ) {
      continue
    }
    checkFile(name, path)
  }
}
function checkFile(name, path) {
  const extension = extname(name)
  const component = values.frontend && extension === '.tsx'
  if (!component && extension !== '.ts') {
    return
  }
  if ((values.frontend ? FRONTEND : BACKEND).test(name)) {
    return
  }
  const directory = dirname(path)
  for (const kind of component ? ['test', 'stories'] : ['test']) {
    const companion = `${name.slice(0, -extension.length)}.${kind}${extension}`
    if (
      kind === 'test' &&
      existsSync(join(directory, '__tests__', companion))
    ) {
      continue
    }
    const expected = join(directory, companion)
    if (!existsSync(expected)) {
      process.stderr.write(`${path} requires ${expected}\n`)
      process.exitCode = 1
    }
  }
}

for (const directory of positionals.length ? positionals : ['.']) {
  check(directory)
}
