#!/usr/bin/env node
import { existsSync, readdirSync } from 'node:fs'
import { extname, join } from 'node:path'
import { parseArgs } from 'node:util'

const { values, positionals } = parseArgs({
  options: { frontend: { type: 'boolean' } },
  allowPositionals: true
})
const SKIP = new Set([
  'node_modules',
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
const COMPANION = /\.(?:test|stories|d)\.tsx?$/u

function check(directory) {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const { name } = entry
    const path = join(directory, name)
    if (entry.isDirectory() && !SKIP.has(name)) {
      check(path)
    }
    if (!entry.isFile() || COMPANION.test(name)) {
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
  for (const kind of component ? ['test', 'stories'] : ['test']) {
    const expected = `${path.slice(0, -extension.length)}.${kind}${extension}`
    if (!existsSync(expected)) {
      process.stderr.write(`${path} requires ${expected}\n`)
      process.exitCode = 1
    }
  }
}

for (const directory of positionals.length ? positionals : ['.']) {
  check(directory)
}
