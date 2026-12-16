'use strict'
const { test, expect } = require('@jest/globals')
const { spawnSync } = require('node:child_process')
const { readFileSync } = require('node:fs')
const { join, resolve } = require('node:path')
const { createProject } = require('../test-support/consumer.cjs')

function run(cwd, ...args) {
  const result = spawnSync(resolve('node_modules/.bin/ultracite'), args, {
    cwd,
    encoding: 'utf8'
  })
  return { status: result.status, output: result.stdout + result.stderr }
}

const config = {
  extends: [
    'ultracite/biome/core',
    'ultracite/biome/react',
    'ultracite/biome/react-native',
    '@cedricfressin/biome/guardrails'
  ]
}

test('should apply native and custom fixes when running ultracite fix twice', () => {
  const cwd = createProject(config, {
    'match.ts':
      'export type Status = "ok"|"ok"|"error"\nexport function matches(value: Status|null){return value! === "ok"}'
  })
  const path = join(cwd, 'match.ts')
  expect(run(cwd, 'fix').status).toBe(0)
  const fixed = readFileSync(path, 'utf8')
  expect(fixed).toContain('"ok" | "error"')
  expect(fixed).toContain('return value === "ok"')
  expect(run(cwd, 'fix').status).toBe(0)
  expect(readFileSync(path, 'utf8')).toBe(fixed)
  expect(run(cwd, 'check').status).toBe(0)
}, 30_000)

test('should leave unfixable code visible when other issues can be fixed', () => {
  const cwd = createProject(config, {
    'read.ts': 'export const read = (value:string|null) => value! === "ok"'
  })
  const { status, output } = run(cwd, 'fix', 'read.ts')
  expect(status).toBe(1)
  expect(output).toContain('Use a function declaration for exported functions')
  expect(readFileSync(join(cwd, 'read.ts'), 'utf8')).toContain(
    'export const read = (value: string | null) => value === "ok"'
  )
}, 30_000)

test('should convert an interface only when unsafe fixes are requested', () => {
  const cwd = createProject(config, {
    'card.ts': 'export interface CardProps {title:string}'
  })
  const file = join(cwd, 'card.ts')
  expect(run(cwd, 'fix', 'card.ts').status).toBe(1)
  expect(readFileSync(file, 'utf8')).toContain('interface CardProps')
  expect(run(cwd, 'fix', '--unsafe', 'card.ts').status).toBe(0)
  expect(readFileSync(file, 'utf8')).toContain('type CardProps =')
}, 30_000)
