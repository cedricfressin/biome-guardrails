'use strict'
const { test, expect } = require('@jest/globals')
const { spawnSync } = require('node:child_process')
const {
  mkdtempSync,
  mkdirSync,
  rmSync,
  symlinkSync,
  writeFileSync
} = require('node:fs')
const { join, resolve, dirname } = require('node:path')

function lint(file, code, presets = ['core'], frameworks = []) {
  const cwd = mkdtempSync(resolve('.sandbox-'))
  try {
    writeFileSync(join(cwd, '.gitignore'), 'node_modules/\n')
    mkdirSync(join(cwd, 'node_modules/@cedricfressin'), { recursive: true })
    symlinkSync(
      resolve('.'),
      join(cwd, 'node_modules/@cedricfressin/biome-guardrails'),
      'junction'
    )
    writeFileSync(
      join(cwd, 'biome.json'),
      JSON.stringify({
        extends: [
          ...['core', ...frameworks].map((name) => `ultracite/biome/${name}`),
          ...presets.map((name) => `@cedricfressin/biome-guardrails/${name}`)
        ]
      })
    )
    mkdirSync(dirname(join(cwd, file)), { recursive: true })
    writeFileSync(join(cwd, file), code)
    const result = spawnSync(
      resolve('node_modules/.bin/biome'),
      ['lint', '--reporter=json', '--max-diagnostics=none', file],
      { cwd, encoding: 'utf8' }
    )
    if (!result.stdout || result.status > 1) {
      throw new Error(result.stderr + result.stdout)
    }
    const { diagnostics, summary } = JSON.parse(result.stdout)
    const failure = diagnostics.find(
      ({ category }) => category !== 'plugin' && !category?.startsWith('lint/')
    )
    if (failure || summary.skipped > 0 || result.signal) {
      throw new Error(JSON.stringify({ failure, summary }))
    }
    return diagnostics
      .map(({ category, message }) => `${category} ${message}`)
      .join('\n')
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}

test('should enforce Cloudflare checks when layered over core', () => {
  const output = lint(
    'src/app.ts',
    'console.log(value == null); new Promise(resolve => resolve(1));'
  )
  expect(output).toContain('noConsole')
  expect(output).toContain('noDoubleEquals')
  expect(output).toContain('noPromiseExecutorReturn')
})

test('should require function declarations when exporting callbacks', () => {
  expect(lint('math.ts', 'export const sum = () => 1')).toContain(
    'function declaration'
  )
  expect(lint('math.ts', 'export function sum() {return 1}')).not.toContain(
    'function declaration'
  )
})

test.each([
  ['app.ts', 'logInfo("User " + id)', 'structured metadata'],
  [
    'app.ts',
    'if (failed) {logException(error);throw error}',
    'duplicate reporting'
  ],
  [
    'app.ts',
    'try { run() } catch(error) { logger.logError(error) }',
    'logException'
  ],
  ['app.ts', 'for (const key in source) { consume(key) }', 'Object.keys'],
  ['x.test.ts', "jest.mock('fs')", 'requireActual'],
  [
    'x.spec.ts',
    "jest.mock('fs', () => ({...jest.requireActual('fs')}))",
    'redundant mock'
  ],
  ['app.ts', "jest.unstable_mockModule('fs', fn)", 'jest.mock'],
  ['app.ts', "jest.doMock('fs', fn)", 'jest.mock'],
  ['app.ts', 'export const x = 1 as unknown as string', 'chained assertions'],
  ['app.ts', 'task.catch((e: any) => warn(e))', 'unknown'],
  ['src/app.ts', 'export function read(x: any){return x!}', 'noExplicitAny']
])('should report violations when %s contains %s', (file, code, message) => {
  expect(lint(file, code)).toContain(message)
})

test.each([
  [
    'x.test.ts',
    "jest.mock('fs', () => ({...jest.requireActual('fs'), read: fn}))",
    'requireActual'
  ],
  ['app.ts', 'if (ok) {logException(e)} else {throw e}', 'duplicate reporting'],
  ['app.ts', 'logInfo("User", {id})', 'structured metadata'],
  [
    '__tests__/x.ts',
    'export function read(x: any){return x!}',
    'noExplicitAny'
  ],
  [
    'x.spec.mts',
    'export function read(x?: string){return x!}',
    'noNonNullAssertion'
  ],
  ['cli.config.ts', 'export default {}', 'noDefaultExport']
])('should allow exceptions when %s contains %s', (file, code, message) => {
  expect(lint(file, code)).not.toContain(message)
})

test.each([
  ['src/a.ts', "export type Kind = 'a' | 'b'", 'string union'],
  ['src/a.ts', 'export interface Item {}', 'types.ts'],
  ['src/a.ts', 'export enum Mode {On}', 'enums.ts'],
  ['src/a.ts', 'export const LIMIT = 1', 'constants.ts'],
  ['src/a.ts', 'export class ApiError extends Error {}', 'errors.ts'],
  ['src/constants.ts', 'import {x} from "./db"', 'Invalid import'],
  ['src/enums.ts', 'import {x} from "lib"', 'Invalid import'],
  ['src/types.ts', 'export function read() {}', 'Only'],
  ['src/errors.ts', 'export class Example {}', 'Only'],
  ['src/__tests__/a.test.ts', 'test("a",fn)', 'colocate'],
  ['src/a.test.ts', 'export {}', 'test block'],
  ['src/a.ts', 'function mockUser() {}', 'test-utils'],
  ['src/a.ts', 'export const x = () => 0', 'function declaration']
])('should enforce organization when %s contains %s', (file, code, message) => {
  expect(lint(file, code, ['core', 'organization'])).toContain(message)
})

test.each([
  ['src/enums.ts', 'export enum Mode {On = "on"}', 'noEnum'],
  ['src/schema.ts', 'export type Payload = {id:string}', 'types.ts'],
  ['src/types.ts', "export type Kind = 'a' | 42", 'string union'],
  ['src/a.ts', 'export const db = connect()', 'constants.ts'],
  ['src/route.ts', 'export const runtime = "edge"', 'constants.ts']
])(
  'should preserve organizational exceptions when %s contains %s',
  (file, code, message) => {
    expect(lint(file, code, ['core', 'organization'])).not.toContain(message)
  }
)

test.each([['react'], ['react-native'], ['react', 'react-native']])(
  'should keep core and run hooks once when loading %s',
  (...platforms) => {
    const output = lint(
      'src/use-clock.ts',
      'export const useClock = () => {useMountEffect(tick)}',
      ['core', ...platforms],
      platforms
    )
    expect(output).toContain('function declaration')
    expect(output.match(/inside a custom hook/gu)).toHaveLength(1)
  }
)
test.each([
  [
    'react',
    'Card.tsx',
    'export function Card(){return <p>Hi</p>}',
    'typography'
  ],
  [
    'react',
    'Card.tsx',
    'import css from "styled-components"; function Card(){const X=css.div`color:red;`;return <X/>}',
    'module scope'
  ],
  [
    'react-native',
    'Card.tsx',
    'export function Card(){return <View>Hello</View>}',
    'noReactNativeRawText'
  ],
  [
    'frontend',
    'Card.tsx',
    'function Card(){React.useMemo(fn,[])}',
    'React Compiler'
  ],
  [
    'frontend',
    'Card.tsx',
    'export function Badge(){return <a href="/">Hi</a>}',
    'Badge.tsx'
  ],
  [
    'frontend',
    'Card.tsx',
    'export function Card(){return <a href="/">Hi</a>}',
    'router'
  ],
  ['frontend', 'Card.tsx', 'const card = <Card style={theme}/>', 'style'],
  [
    'components',
    'Card.tsx',
    'export function Card(){return <Text/>}',
    '.view.tsx'
  ]
])('should apply %s when %s contains %s', (preset, file, code, message) => {
  expect(
    lint(
      file,
      code,
      ['core', preset],
      [preset === 'react-native' ? preset : 'react']
    )
  ).toContain(message)
})
test.each([
  [
    'react-native',
    'Card.tsx',
    'export function Card(){return <p>Hi</p>}',
    'typography'
  ],
  ['react', 'Card.test.tsx', 'const view = <p>Hi</p>', 'typography'],
  [
    'react',
    'Card.tsx',
    'const view = <div><Text>Hi</Text></div>',
    'typography'
  ],
  [
    'frontend',
    'Card.tsx',
    'const view = <a target="_blank" href="/">Hi</a>',
    'router'
  ],
  [
    'components',
    'Card.view.tsx',
    'export function CardView(){return <Text/>}',
    '.view.tsx'
  ]
])(
  'should skip %s restrictions when %s contains %s',
  (preset, file, code, message) => {
    expect(
      lint(
        file,
        code,
        ['core', preset],
        [preset === 'react-native' ? preset : 'react']
      )
    ).not.toContain(message)
  }
)

test.each([
  ['backend', 'client.test.ts', "jest.mock('./client')", 'absolute'],
  ['backend', 'client.ts', "import { x } from './lib'", 'absolute'],
  ['backend', 'client.ts', "throw new Error('failed')", 'MetaError'],
  [
    'routes',
    'app/api/route.ts',
    'export function GET(){return read()}',
    'handle*Middleware'
  ],
  [
    'routes',
    'app/api/v0/route.ts',
    'api.handler(() => run())',
    'handleV0RouteMiddleware'
  ],
  [
    'routes',
    'app/api/v0/schemas/user.ts',
    'const User = z.object({})',
    '.strict()'
  ]
])(
  'should enforce %s rules when %s contains %s',
  (preset, file, code, message) => {
    expect(lint(file, code, ['core', preset])).toContain(message)
  }
)
test.each([
  [
    'app/api/route.ts',
    'export async function GET(){const x = await handleAuthMiddleware();return x}'
  ],
  ['app/api/route.ts', 'export const POST = createHandler()'],
  ['app/api/v0/route.ts', 'api.handler(() => handleV0RouteMiddleware())'],
  [
    'app/api/v0/schemas/user.ts',
    'const User = z.object({}).extend({}).strict()'
  ],
  ['app/api/v1/schemas/user.ts', 'const User = z.object({})']
])('should accept routes when %s contains %s', (file, code) => {
  expect(lint(file, code, ['routes'])).not.toContain('plugin ')
})

test.each([
  ['react-native', 'src/app/(tabs)/_layout.tsx'],
  ['react-native', 'app/index.tsx'],
  ['react', 'src/app/users/page.tsx'],
  ['react', 'src/pages/home.tsx']
])(
  'should allow framework default exports when using %s in %s',
  (preset, file) => {
    expect(
      lint(
        file,
        'export default function Home(){return null}',
        ['core', preset],
        [preset]
      )
    ).not.toContain('noDefaultExport')
  }
)
test.each([
  ['const foo = Reflect.get(x, key)', 'typed property'],
  ['function read(): Promise<unknown> {return input}', 'domain type'],
  ['type Hidden = unknown', 'hides unknown'],
  ['const x = {...(ok ? {foo:1} : {})}', 'spread null'],
  ['const x = [1,2].filter(fn).map(parse)', 'array passes'],
  ['function call(handler: any) {handler()}', 'unsafe call'],
  [
    'function read(x: any){const name: string = x;return name}',
    'unsafe assignment'
  ],
  [
    'function target(x:string){} function send(x: any){target(x)}',
    'unsafe argument'
  ],
  [
    'class A {run(){return this}} const a = new A(); const method = a.run',
    'unbound method'
  ]
])('should reject unsafe patterns when linting %s', (code, message) => {
  expect(lint('app.ts', code)).toContain(message)
})

test.each([
  ['app.ts', 'const x = value! == other', 'confusing non-null'],
  ['app.ts', 'type Data = Record<string, unknown>', 'dictionary'],
  ['app.ts', 'const tmp: unknown = 42; const n = tmp as number', 'widening'],
  ['app.ts', 'async function save() {} save()', 'noFloatingPromises'],
  ['app.ts', 'const a = eval("x")', 'noGlobalEval'],
  [
    'app.ts',
    'import { type User, read } from "./db"; export function f():User{return read()}',
    'useImportType'
  ],
  ['app.ts', 'const data = 1; export default data', 'noDefaultExport'],
  // biome-ignore lint/suspicious/noTemplateCurlyInString: the fixture must preserve the interpolation for Biome.
  ['app.ts', 'logInfo(`Hi ${user}`)', 'structured metadata']
])(
  'should catch boundary violations when %s contains %s',
  (file, code, message) => {
    expect(lint(file, code)).toContain(message)
  }
)

test.each([
  [
    'app.ts',
    'function read(x: any){const name: unknown = x;return name}',
    'unsafe assignment'
  ],
  [
    'app.test.ts',
    'function read(x: any){const name: string = x;return name}',
    'unsafe assignment'
  ],
  ['app.js', 'task.catch(e=>warn(e))', 'rejection reason'],
  ['app.ts', 'task.catch((e:unknown)=>warn(e))', 'rejection reason'],
  ['app.ts', 'const Reflect = other; Reflect.get(x,key)', 'typed property'],
  [
    'app.ts',
    'class A {run(){return this}} const a=new A();a.run()',
    'unbound method'
  ],
  ['app.ts', 'const fn = (x:string)=> x; fn("foo")', 'unsafe call'],
  ['app.ts', 'function foo(x: any){function f(x:()=>void){x()}}', 'unsafe call']
])(
  'should avoid false positives when %s contains %s',
  (file, code, message) => {
    expect(lint(file, code)).not.toContain(message)
  }
)

test('should preserve test exceptions when all platform presets are active', () => {
  const output = lint(
    'src/clock.test.ts',
    'test("clock", () => {const a: any = f();console.log(a!)})',
    ['core', 'organization', 'react', 'react-native'],
    ['react', 'react-native']
  )
  expect(output).not.toContain('noConsole')
  expect(output).not.toContain('noExplicitAny')
  expect(output).not.toContain('noNonNullAssertion')
  expect(output).not.toContain('test block')
})
test('should accept a clean module when using all common plugins', () => {
  expect(
    lint(
      'src/add.ts',
      'export function add(a: number, b: number) { return a + b }',
      ['core', 'react', 'react-native', 'organization'],
      ['react', 'react-native']
    )
  ).toBe('')
})
