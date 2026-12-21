'use strict'
const { test, expect } = require('@jest/globals')
const { diagnostics } = require('../test-support/consumer.cjs')

test.each([
  ['main.ts', 'export default () => 1', 'function declaration'],
  ['main.ts', 'if(ok){logException(e);throw e}', 'duplicate reporting'],
  [
    'main.ts',
    'try{read()}catch(error){logger.logError(error)}',
    'Use logException'
  ],
  ['main.ts', 'label: for (;;) break label', 'statement label'],
  [
    'a.spec.ts',
    "jest.mock('fs', () => ({...jest.requireActual('fs')}))",
    'redundant mock'
  ],
  ['app.ts', "jest.doMock('fs', fn)", 'Use jest.mock'],
  ['app.ts', 'task.then(ok, e=>warn(e))', 'rejection reason as unknown'],
  ['app.ts', 'Reflect.apply(fn,obj,args)', 'typed property access'],
  ['app.ts', 'type Payload = string | unknown', 'alias hides unknown'],
  // biome-ignore lint/suspicious/noTemplateCurlyInString: the fixture must preserve the interpolation for Biome.
  ['app.ts', 'logInfo(`Hi ${user}`)', 'structured metadata'],
  [
    'src/constants.ts',
    'import {x} from "./db"',
    'Invalid import for constants.ts'
  ],
  [
    'src/types.ts',
    'export function read() {}',
    'Only declarations belonging to types.ts'
  ],
  [
    'src/errors.ts',
    'export class Example {}',
    'Only declarations belonging to errors.ts'
  ],
  ['src/test/a.test.ts', 'test("a",fn)', 'colocate'],
  ['src/user.ts', 'export function mockUser(){}', 'Move mocks']
])(
  'should explain the violation when %s contains %s',
  (file, code, message) => {
    const items = diagnostics(file, code, { pluginsOnly: true })
    expect(items).toContainEqual(
      expect.objectContaining({
        category: 'plugin',
        severity: 'error',
        message: expect.stringContaining(message)
      })
    )
  }
)

test.each([
  ['app.ts', 'function foo(x:any){function f(x:()=>void){x()}}'],
  ['app.test.ts', 'function f(x:any){const name:string=x};test("a",()=>f(1))'],
  ['app.spec.ts', 'function g(x:string){}function f(x:any){g(x)}'],
  [
    'app.integration.ts',
    'class A{f(){return this}}const a=new A(); const m=a.f'
  ],
  ['app.js', 'task.catch(e=>warn(e))'],
  ['app.ts', 'class A{f(){return this}}const a=new A();a.f()'],
  ['src/route.ts', 'export const runtime="edge"'],
  [
    'src/plan.ts',
    'export type Plan="free"|"pro";export const PLANS=["free","pro"]'
  ],
  ['src/sign-in.ts', 'export class SignInError extends Error {}'],
  ['src/test-utils/mocks.ts', 'function mockUser(){}'],
  ['tests/fixtures/user.ts', 'export function mockUser(){}'],
  ['jest.setup.ts', 'function mockUser(){}'],
  ['tools/jest/src/clock.ts', 'export function mockClock(){}'],
  ['src/types.ts', 'import type {X} from "./other"; export type T=X'],
  ['src/errors.ts', 'export class ApiError extends Error {}'],
  ['src/constants.ts', 'export const LIMIT=1']
])('should allow the exception when %s contains %s', (file, code) => {
  expect(diagnostics(file, code, { pluginsOnly: true })).toEqual([])
})

test.each([['cli.config.ts'], ['src/mocks/a.ts'], ['Card.stories.tsx']])(
  'should allow the default export when loading %s',
  (file) => {
    const items = diagnostics(
      file,
      'export default function Home(){return null}'
    )
    expect(items.map((item) => item.category)).not.toContain(
      'lint/style/noDefaultExport'
    )
  }
)
test.each([
  ['__tests__/x.ts', 'let v:any', 'suspicious/noExplicitAny'],
  ['x.spec.mts', 'read(x!)', 'style/noNonNullAssertion'],
  ['x.integration.ts', 'throw "bad"', 'style/useThrowOnlyError'],
  [
    'x.e2e.ts',
    'declare const x:any;read(x.id)',
    'nursery/noUnsafeMemberAccess'
  ],
  ['x.test.js', 'console.log(1)', 'suspicious/noConsole'],
  ['test-utils/f.ts', 'let x:any', 'suspicious/noExplicitAny'],
  ['src/index.ts', 'export {f} from "./mod"', 'performance/noBarrelFile'],
  [
    'src/main.js',
    'function f(s){return JSON.parse(s)}',
    'nursery/noUnsafeReturn'
  ]
])('should apply overrides when %s contains %s', (file, code, rule) => {
  const items = diagnostics(file, code, {
    frameworks: ['react', 'react-native']
  })
  expect(items.map((item) => item.category)).not.toContain(`lint/${rule}`)
})
test('should keep native text checks when layering the package on Ultracite', () => {
  const items = diagnostics(
    'Card.tsx',
    'export function Card(){return <View>Hello</View>}',
    { frameworks: ['react-native'] }
  )
  expect(items.map((item) => item.category)).toContain(
    'lint/correctness/noReactNativeRawText'
  )
})
