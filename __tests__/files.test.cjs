'use strict'
const { test, expect } = require('@jest/globals')
const { packedFile } = require('../test-support/consumer.cjs')
const { spawnSync } = require('node:child_process')
const { mkdtempSync, mkdirSync, rmSync, writeFileSync } = require('node:fs')
const { join, resolve, dirname } = require('node:path')

function check(files, ...args) {
  const cwd = mkdtempSync(resolve('.sandbox-'))
  try {
    for (const file of files) {
      mkdirSync(dirname(join(cwd, file)), { recursive: true })
      writeFileSync(join(cwd, file), '')
    }
    return spawnSync(process.execPath, [packedFile('bin/files.mjs'), ...args], {
      cwd,
      encoding: 'utf8'
    })
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
test('should require sibling tests when checking TypeScript sources', () => {
  const result = check([
    'src/sum.ts',
    'types.ts',
    'useAuth.ts',
    'node_modules/a/skip.ts',
    'src/Card.tsx'
  ])
  expect(result.stderr.trim()).toBe('src/sum.ts requires src/sum.test.ts')
  expect(result.status).toBe(1)
})
test('should require stories and tests when checking frontend sources', () => {
  const result = check(['Card.tsx', 'useClock.ts', 'layout.tsx'], '--frontend')
  expect(result.status).toBe(1)
  expect(result.stderr).toContain('Card.test.tsx')
  expect(result.stderr).toContain('Card.stories.tsx')
  expect(result.stderr).toContain('useClock.test.ts')
  expect(result.stderr).not.toContain('layout')
})
test('should succeed when all companions exist inside the requested directory', () => {
  const result = check(
    [
      'other.ts',
      'src/Card.tsx',
      'src/Card.test.tsx',
      'src/Card.stories.tsx',
      'src/types.ts'
    ],
    '--frontend',
    'src'
  )
  expect(result.stderr).toBe('')
  expect(result.status).toBe(0)
})

test.each([
  [['src/sum.ts', 'src/__tests__/sum.test.ts', 'src/__tests__/fixtures.ts']],
  [
    [
      'src/card.tsx',
      'src/__tests__/card.test.tsx',
      'src/card.stories.tsx',
      'src/app/_layout.tsx',
      'src/app/+not-found.tsx',
      'src/app/+html.tsx',
      'src/app/+middleware.ts',
      'src/jest.setup.ts',
      'src/tests/fixtures/user.ts',
      'src/lib/services/auth.ts'
    ],
    '--frontend'
  ]
])('should accept tests in __tests__ when checking %j', (files, ...args) => {
  const result = check(files, ...args)
  expect(result.stderr).toBe('')
  expect(result.status).toBe(0)
})
