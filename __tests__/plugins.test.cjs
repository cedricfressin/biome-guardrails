'use strict'
const { test, expect } = require('@jest/globals')
const { readdirSync, readFileSync } = require('node:fs')
const { diagnostics } = require('../test-support/consumer.cjs')

const cases = {
  noExportedFunctionExpressions: [
    'export const f=()=>0',
    'export function f(){return 0}'
  ],
  noUnstableMockModule: [
    'jest.unstable_mockModule("lib",fn)',
    'jest.mock("lib",fn)'
  ],
  jestMockRequireActual: [
    'jest.mock("lib")',
    'jest.mock("lib",()=>({...jest.requireActual("lib"),f:fn}))',
    'x.test.ts'
  ],
  structuredLogging: ['logInfo("id "+id)', 'logInfo("id",{id})'],
  noLogExceptionWithThrow: [
    'if(ok){logException(e);throw e}',
    'if(ok){logException(e)}else{throw e}'
  ],
  restrictedSyntax: [
    'for(const x in obj)go(x)',
    'for(const x of Object.keys(obj))go(x)'
  ],
  noChainedTypeAssertions: [
    'const x=y as unknown as string',
    'const x=y as string'
  ],
  useUnknownInCatchCallbackVariable: [
    'task.catch((e:any)=>log(e))',
    'task.catch((e:unknown)=>log(e))'
  ],
  noUnsafeCall: [
    'function f(handler:any){handler()}',
    'function f(handler:()=>void){handler()}'
  ],
  noUnsafeAssignment: [
    'function f(x:any){const y:string=x}',
    'function f(x:any){const y:unknown=x}'
  ],
  noUnsafeArgument: [
    'function g(x:string){} function f(x:any){g(x)}',
    'function g(x:unknown){} function f(x:any){g(x)}'
  ],
  unboundMethod: [
    'class A{f(){return this}}const a=new A();const x=a.f',
    'class A{f(){return this}}const a=new A();const x=a.f.bind(a)'
  ],
  noDynamicReflect: [
    'Reflect.get(x,key)',
    'const Reflect=custom; Reflect.get(x,key)'
  ],
  noUnknownContracts: ['type Result=unknown', 'type Result=string'],
  noConditionalEmptyObjectSpread: [
    'const x={...(ok?{x:1}:{})}',
    'const x={...(ok?{x:1}:null)}'
  ],
  noArrayFilterMap: [
    '[1,2].filter(fn).map(parse)',
    '[1,2].values().filter(fn).map(parse)'
  ],
  noConfusingNonNullAssertion: ['x! == y', '(x!) == y'],
  noUnsafeDictionaryType: [
    'type A=Record<string,any>',
    'type A=Record<string,unknown>'
  ],
  noWidenThenAssert: [
    'const x:unknown=42;const y=x as number',
    'const x=42;const y=x as number'
  ],
  noUseEffectInHooks: [
    'function useClock(){useMountEffect(fn)}',
    'function userProfile(){useMountEffect(fn)}',
    'index.ts',
    'frontend'
  ],
  noDynamicStyledComponents: [
    'import css from "styled-components"; function Card(){const Box=css.div`color:red;`}',
    'import css from "styled-components";const Box=css.div`color:red;`'
  ],
  noPlainHtmlTextElements: [
    'const el=<p>Hello</p>',
    'const el=<View><Text>Hello</Text></View>',
    'Card.tsx',
    'frontend'
  ],
  noExportedStringUnionTypes: [
    'export type A="a"|"b"',
    'export type A="a"|42',
    'types.ts',
    'organization'
  ],
  fileOrganization: [
    'export const LIMIT=1',
    'export const db=connect()',
    'db.ts',
    'organization'
  ],
  testFileLocation: ['export {}', 'test("a",fn)', 'a.test.ts', 'organization'],
  testUtilsOrganization: [
    'function mockUser(){}',
    'function createUser(){}',
    'a.ts',
    'organization'
  ],
  jestMockAbsolutePaths: [
    'jest.unmock("./lib")',
    'jest.unmock("lib")',
    'a.test.ts',
    'backend'
  ],
  absoluteImports: ['import "./lib"', 'import "lib"', 'a.ts', 'backend'],
  useMetaError: [
    'throw new Error("bad")',
    'throw new MetaError("bad")',
    'a.ts',
    'backend'
  ],
  filenameMatchExport: [
    'export function Badge(){return <Card/>}',
    'export function Card(){return <Text/>}',
    'Card.tsx',
    'frontend'
  ],
  frontendCalls: ['React.useMemo(fn,[])', 'compute()', 'Card.tsx', 'frontend'],
  frontendElements: [
    'const el=<Card style={theme}/>',
    'const el=<Card variant="large"/>',
    'Card.tsx',
    'frontend'
  ],
  frontendNavigation: [
    'window.location.assign(url)',
    'router.navigate(url)',
    'Card.tsx',
    'frontend'
  ],
  restrictTsxComponents: [
    'export function Card(){return <Text/>}',
    'function Card(){return <Text/>}',
    'Card.tsx',
    'components'
  ],
  requireRouteMiddleware: [
    'export function GET(){return read()}',
    'export function GET(){return handleRouteMiddleware()}',
    'app/api/route.ts',
    'routes'
  ],
  requireV0RouteHandleMiddleware: [
    'api.handler(()=>read())',
    'api.handler(()=>handleV0RouteMiddleware())',
    'app/api/v0/route.ts',
    'routes'
  ],
  requireV0StrictSchemas: [
    'const User=z.object({})',
    'const User=z.object({}).strict()',
    'app/api/v0/schemas/user.ts',
    'routes'
  ]
}

const RULE = /export const (?<name>\w+) = defineRule\(/gu
test('should require a behavior pair for every exported plugin rule', () => {
  const exported = readdirSync('plugins').flatMap((file) =>
    Array.from(
      readFileSync(`plugins/${file}`, 'utf8').matchAll(RULE),
      (match) => match.groups.name
    )
  )
  expect(Object.keys(cases).sort()).toEqual(exported.sort())
})
test.each(Object.entries(cases))(
  'should report only %s and respect its named suppression when violated',
  (name, [bad, good, file = 'app.ts', extra]) => {
    const options = { pluginsOnly: true, extras: extra ? [extra] : [] }
    const run = (source) => diagnostics(file, source, options)
    expect(run(bad)).toEqual([
      expect.objectContaining({ category: 'plugin', severity: 'error' })
    ])
    expect(
      run(
        `// biome-ignore-all lint/plugin/${name}: verify rule identity\n${bad}`
      )
    ).toEqual([])
    expect(run(good)).toEqual([])
  }
)
