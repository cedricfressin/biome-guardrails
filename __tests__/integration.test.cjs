'use strict'
const { test, expect } = require('@jest/globals')
const { diagnostics, lint } = require('../test-support/consumer.cjs')

test.each(
  [[], ['react'], ['react-native'], ['react', 'react-native']].map(
    (frameworks) => ({ frameworks })
  )
)(
  'should load the same package once when Ultracite includes $frameworks',
  ({ frameworks }) => {
    const options = { frameworks }
    const result = diagnostics(
      'use-clock.ts',
      'export const useClock = () => {logInfo("tick " + timestamp)}',
      options
    )
    expect(
      result
        .filter((item) => item.category === 'plugin')
        .map((item) => item.message)
    ).toEqual(
      expect.arrayContaining([
        expect.stringContaining('function declaration'),
        expect.stringContaining('structured metadata')
      ])
    )
    expect(result.filter((item) => item.category === 'plugin')).toHaveLength(2)
    expect(
      diagnostics(
        'add.ts',
        'export function add(a:number,b:number){return a+b}',
        options
      )
    ).toEqual([])
  }
)

const { readFileSync, existsSync } = require('node:fs')
const { packedFile } = require('../test-support/consumer.cjs')
const { join, dirname } = require('node:path')
const README_CONFIG = /```jsonc\n(?<json>[^\x60]+)```/u
const LOCAL_LINK = /\]\((?<path>(?!https?:)[^)]+)\)/gu
test('should load the documented example from the npm archive', () => {
  const readme = readFileSync(packedFile('README.md'), 'utf8')
  const config = JSON.parse(README_CONFIG.exec(readme).groups.json)
  expect(config.extends).toEqual([
    'ultracite/biome/core',
    'ultracite/biome/react',
    'ultracite/biome/react-native',
    '@cedricfressin/biome/guardrails',
    '@cedricfressin/biome/expo'
  ])
  expect(readme).toContain('bun add -D @cedricfressin/biome')
  expect(readme).not.toContain('cedricfressin@npm:')
  const result = diagnostics(
    'math.ts',
    'export const sum = (a:number,b:number) => a+b',
    { config }
  )
  expect(result).toContainEqual(
    expect.objectContaining({
      category: 'plugin',
      message: expect.stringContaining('function declaration')
    })
  )
})
test('should resolve documentation and entry points when installed from npm', () => {
  const manifest = JSON.parse(readFileSync(packedFile('package.json'), 'utf8'))
  expect(manifest.name).toBe('@cedricfressin/biome')
  expect(manifest.exports['./guardrails']).toBe('./presets/guardrails.json')
  expect(manifest.publishConfig.access).toBe('public')
  expect(manifest.author).toContain('hello@cedricfressin.com')
  for (const entry of [
    ...Object.values(manifest.exports),
    ...Object.values(manifest.bin)
  ]) {
    expect(existsSync(packedFile(entry))).toBe(true)
  }
  for (const file of ['README.md', 'docs/coverage.md']) {
    const text = readFileSync(packedFile(file), 'utf8')
    expect(text).not.toContain('@cedricfressin/biome-guardrails')
    for (const match of text.matchAll(LOCAL_LINK)) {
      expect(
        existsSync(packedFile(join(dirname(file), match.groups.path)))
      ).toBe(true)
    }
  }
})

test('should also load the preset when extending the scoped package root', () => {
  const config = { extends: ['ultracite/biome/core', '@cedricfressin/biome'] }
  const result = diagnostics(
    'math.ts',
    'export const sum = (a:number,b:number) => a+b',
    { config }
  )
  expect(result).toContainEqual(
    expect.objectContaining({
      category: 'plugin',
      message: expect.stringContaining('function declaration')
    })
  )
})

test('should fix a native import and preserve the custom diagnostic when applying safe fixes', () => {
  const { code, items } = lint(
    'read.ts',
    'import { Result, result } from "./lib";export const read = (input:Result) => input.id + result.id',
    {
      write: true,
      files: {
        'lib.ts': 'export type Result={id:number};export const result={id:1}'
      }
    }
  )
  expect(code).toContain('type Result')
  expect(code).toContain(
    'export const read = (input:Result) => input.id + result.id'
  )
  expect(items.map((item) => item.category)).not.toContain(
    'lint/style/useImportType'
  )
  expect(items).toContainEqual(
    expect.objectContaining({
      category: 'plugin',
      message: expect.stringContaining('function declaration')
    })
  )
})

test.each([
  ['value! == target', 'value == target'],
  ['values[id]! === target', 'values[id] === target'],
  ['value! /* keep */ === target', 'value /* keep */ === target'],
  ['value /* keep */! === target', 'value /* keep */! === target'],
  ['value !== target', 'value !== target'],
  ['value!.id === target', 'value!.id === target'],
  ['value! > target', 'value! > target']
])(
  'should preserve comments and operators when fixing %s',
  (input, expected) => {
    const { code } = lint('sample.ts', input, {
      write: true,
      pluginsOnly: true
    })
    expect(code).toBe(expected)
  }
)
