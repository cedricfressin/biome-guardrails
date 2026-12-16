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
    'src/a.ts',
    'export interface Item {}',
    'Move this export to types.ts',
    'organization'
  ],
  [
    'src/a.ts',
    'export enum Mode {On}',
    'Move this export to enums.ts',
    'organization'
  ],
  [
    'src/a.ts',
    'export class ApiError extends Error {}',
    'Move this export to errors.ts',
    'organization'
  ],
  [
    'src/constants.ts',
    'import {x} from "./db"',
    'Invalid import for constants.ts',
    'organization'
  ],
  [
    'src/enums.ts',
    'import {x} from "lib"',
    'Invalid import for enums.ts',
    'organization'
  ],
  [
    'src/types.ts',
    'export function read() {}',
    'Only declarations belonging to types.ts',
    'organization'
  ],
  [
    'src/errors.ts',
    'export class Example {}',
    'Only declarations belonging to errors.ts',
    'organization'
  ],
  ['src/test/a.test.ts', 'test("a",fn)', 'colocate', 'organization'],
  [
    'app/api/route.ts',
    'export const POST=()=>read()',
    'Call handle*Middleware',
    'routes'
  ],
  ['Card.tsx', 'const card=<Button as="a"/>', 'router link', 'frontend'],
  [
    'Card.tsx',
    'const card=<Card className="active"/>',
    'instead of className',
    'frontend'
  ],
  ['Card.tsx', 'type E=React.MouseEvent', 'event type directly', 'frontend'],
  ['Card.tsx', 'fetch(url)', 'API client', 'frontend'],
  ['Card.tsx', 'useLayoutEffect(fn)', 'dedicated hook', 'frontend'],
  [
    'a.test.ts',
    'jest.unmock(require.resolve("fs"))',
    'absolute module path',
    'backend'
  ]
])(
  'should explain the violation when %s contains %s',
  (file, code, message, ...extras) => {
    const items = diagnostics(file, code, {
      pluginsOnly: true,
      extras
    })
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
  ['app.test.ts', 'function f(x:any){const name:string=x}'],
  ['app.spec.ts', 'function g(x:string){}function f(x:any){g(x)}'],
  [
    'app.integration.ts',
    'class A{f(){return this}}const a=new A(); const m=a.f'
  ],
  ['app.js', 'task.catch(e=>warn(e))'],
  ['app.ts', 'class A{f(){return this}}const a=new A();a.f()'],
  ['src/schema.ts', 'export type Payload={id:string}', 'organization'],
  ['src/route.ts', 'export const runtime="edge"', 'organization'],
  ['src/enums.ts', 'export enum Mode {On="on"}', 'organization'],
  ['src/test-utils/mocks.ts', 'function mockUser(){}', 'organization'],
  [
    'src/types.ts',
    'import type {X} from "./other"; export type T=X',
    'organization'
  ],
  ['src/errors.ts', 'export class ApiError extends Error {}', 'organization'],
  ['src/constants.ts', 'export const LIMIT=1', 'organization'],
  ['Card.test.tsx', 'const view=<p>Hi</p>', 'frontend'],
  ['Card.stories.tsx', 'const view=<p>Hi</p>', 'frontend'],
  ['Card.tsx', 'const view=<div><Text>Hi</Text></div>', 'frontend'],
  ['Card.tsx', 'const view=<a target="_blank" href="/">Hi</a>', 'frontend'],
  ['Card.view.tsx', 'export function CardView(){return <Text/>}', 'components'],
  [
    'app/api/route.ts',
    'export async function GET(){const x = await handleAuthMiddleware();return x}',
    'routes'
  ],
  ['app/api/route.ts', 'export const POST=createHandler()', 'routes'],
  [
    'app/api/v0/schemas/user.ts',
    'const User=z.object({}).extend({}).strict()',
    'routes'
  ],
  ['app/api/v1/schemas/user.ts', 'const User=z.object({})', 'routes']
])(
  'should allow the exception when %s contains %s',
  (file, code, ...extras) => {
    expect(diagnostics(file, code, { pluginsOnly: true, extras })).toEqual([])
  }
)

test.each([
  ['src/app/(tabs)/_layout.tsx'],
  ['app/index.tsx'],
  ['src/app/users/page.tsx'],
  ['src/pages/home.tsx'],
  ['App.tsx'],
  ['cli.config.ts'],
  ['src/mocks/a.ts'],
  ['Card.stories.tsx']
])('should allow the default export when loading %s', (file) => {
  const items = diagnostics(file, 'export default function Home(){return null}')
  expect(items.map((item) => item.category)).not.toContain(
    'lint/style/noDefaultExport'
  )
})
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
  ['src/enums.ts', 'export enum Mode {On="on"}', 'style/noEnum'],
  [
    'src/main.js',
    'function f(s){return JSON.parse(s)}',
    'nursery/noUnsafeReturn'
  ]
])('should apply overrides when %s contains %s', (file, code, rule) => {
  const items = diagnostics(file, code, {
    extras: ['organization'],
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
