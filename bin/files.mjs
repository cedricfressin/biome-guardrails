#!/usr/bin/env node
import { existsSync, readdirSync } from 'node:fs'
import { dirname, extname, join, sep } from 'node:path'
import { parseArgs } from 'node:util'

const { positionals } = parseArgs({ allowPositionals: true })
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
const SOURCE_EXEMPT =
  /^(?:enums|schema|types|constants|errors|index|env|config|route)\.ts$|^use|\.config\.ts$/u
const EXPO_GLUE =
  /(?:^|[/\\])app[/\\](?:.*[/\\])?(?:_layout\.tsx|\+(?:html|not-found)\.tsx|\+middleware\.ts)$/u
const COMPANION = /\.(?:test|stories|d)\.tsx?$/u

function check(directory) {
  const current = sep + directory
  if (current.endsWith(sep + join('tests', 'fixtures'))) {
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
  if (extname(name) !== '.ts' || SOURCE_EXEMPT.test(name)) {
    return
  }
  const directory = dirname(path)
  const companion = `${name.slice(0, -3)}.test.ts`
  const expected = join(directory, companion)
  if (
    !(
      existsSync(expected) ||
      existsSync(join(directory, '__tests__', companion))
    )
  ) {
    process.stderr.write(`${path} requires ${expected}\n`)
    process.exitCode = 1
  }
}

for (const directory of positionals.length ? positionals : ['.']) {
  check(directory)
}
