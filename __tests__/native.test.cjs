'use strict'
const { test, expect } = require('@jest/globals')
const { diagnostics } = require('../test-support/consumer.cjs')
const base = require('../presets/guardrails.json')
const frontend = require('../presets/frontend.json')

const cases = {
  noUndeclaredDependencies: ['import "unlisted-package"', 'import "node:path"'],
  noUnusedImports: [
    'import {x} from "./lib"',
    'import {x} from "./lib"; read(x)'
  ],
  noUnusedVariables: ['const x = 1', 'const x = 1; read(x)'],
  noArrayDelete: [
    'declare const xs:number[];delete xs[0]',
    'const xs=[1];xs.splice(0,1)'
  ],
  noChainedComparison: ['if(a<b<c)go()', 'if(a<b && b<c)go()'],
  noConstantComparisons: ['if(x<=4 && x>5)go()', 'if(x<=4 && x>2)go()'],
  noDoubleComparison: ['x===y || x<y', 'x<=y'],
  noDuplicateTypeConstituents: [
    'type A=string|number|string',
    'type A=string|number'
  ],
  noFloatingPromises: [
    'async function f(){} f()',
    'async function f(){} await f()'
  ],
  noImpliedEval: ['setTimeout("go()",10)', 'setTimeout(go,10)'],
  noMissingThrow: [
    'if(!ok){new Error("oops")}',
    'if(!ok){throw new Error("oops")}'
  ],
  noMisusedPromises: [
    'const p=Promise.resolve(1);if(p)go()',
    'const p=Promise.resolve(1);if(await p)go()'
  ],
  noMisusedSpread: [
    'declare const txt:string;const xs=[...txt]',
    'const txt=[1];const xs=[...txt]'
  ],
  noNumberArgumentOutOfRange: ['value.toString(1)', 'value.toString(2)'],
  noObjectLiteralComparison: ['if(x==={})go()', 'if(x===obj)go()'],
  noPromiseExecutorReturn: [
    'new Promise(resolve=>resolve(1))',
    'new Promise(resolve=>{resolve(1)})'
  ],
  noReturnInFinally: [
    'Promise.resolve(1).finally(()=>{return 2})',
    'Promise.resolve(1).finally(()=>{clean()})'
  ],
  noSelfImport: ['import "./sample.tsx"', 'import "./lib"'],
  noTripleSlashReference: [
    '/// <reference path="./sample.d.ts" />',
    'import type {X} from "./lib"'
  ],
  noUninvokedArrayCallback: [
    'new Array(3).map(fn)',
    'Array.from({length:3},fn)'
  ],
  noUnsafeMemberAccess: [
    'declare const x:any;read(x.id)',
    'declare const x:{id:number};read(x.id)'
  ],
  noUnsafeReturn: [
    'function f(s:string){return JSON.parse(s)}',
    'function f(s:string):unknown{return JSON.parse(s)}'
  ],
  noUnsafeTypeAssertion: [
    'declare const x: unknown; const y=x as number',
    'const x=1;const y:number=x'
  ],
  noUnsafeUnaryMinus: [
    'declare const x:string;read(-x)',
    'declare const x:number;read(-x)'
  ],
  noUselessAssignment: ['let x=1;x=2;go(x)', 'let x=1;go(x);x=2;go(x)'],
  noUselessBind: [
    'const f=function(){go()}.bind(obj)',
    'const f=function(){this.go()}.bind(obj)'
  ],
  noUselessParameterPropertyAssignment: [
    'class A{constructor(public x:string){this.x=x}}',
    'class A{constructor(public x:string){}}'
  ],
  noUselessTypeAssertion: [
    'const x=3;const y=x!',
    'declare const x:number|undefined;const y=x!'
  ],
  useAwaitThenable: ['await "value"', 'await Promise.resolve("value")'],
  useExhaustiveSwitchCases: [
    'declare const day:"a"|"b";switch(day){case "a":break}',
    'declare const day:"a"|"b";switch(day){case "a":break;default:break}'
  ],
  usePromiseRejectErrors: [
    'Promise.reject("bad")',
    'Promise.reject(new Error("bad"))'
  ],
  useSetHas: [
    'const xs=["a","b"];function f(x){return xs.includes(x)}',
    'const xs=new Set(["a","b"]);function f(x){return xs.has(x)}'
  ],
  useValidCharacterComparison: ['txt.charAt(4)==="ab"', 'txt.charAt(4)==="a"'],
  noInvalidFetchOptions: [
    'fetch("/",{body:"x"})',
    'fetch("/",{method:"POST",body:"x"})'
  ],
  noMagicArrayFlatDepth: ['xs.flat(2)', 'xs.flat()'],
  noUselessSpread: ['const xs=[x,...[y,z]]', 'const xs=[x,y,z]'],
  useSetSize: ['const n=[...new Set(xs)].length', 'const n=new Set(xs).size'],
  useCatchErrorName: [
    'try{go()}catch(err){log(err)}',
    'try{go()}catch(error){log(error)}'
  ],
  noInvalidRemoveEventListener: [
    'window.removeEventListener("click",fn.bind(window))',
    'window.removeEventListener("click",fn)'
  ],
  noBarrelFile: ['export {x} from "./lib"', 'export type {X} from "./lib"'],
  noReExportAll: ['export * from "./lib"', 'export {x} from "./lib"'],
  noAccumulatingSpread: [
    'xs.reduce((a,x)=>[...a,x],[])',
    'xs.reduce((a,x)=>a+x,0)'
  ],
  noGlobalEval: ['eval("run()")', 'run()'],
  noCommonJs: [
    'const path=require("node:path")',
    'import path from "node:path"'
  ],
  noDefaultExport: ['export default function f(){}', 'export function f(){}'],
  noNonNullAssertion: ['read(value!)', 'read(value)'],
  noParameterAssign: ['function f(x){x=1}', 'function f(x){return x+1}'],
  useConsistentTypeDefinitions: [
    'interface Item {id:string}',
    'type Item = {id:string}'
  ],
  useImportType: [
    'import {X,x} from "./lib";const y:X=x',
    'import {type X,x} from "./lib";const y:X=x'
  ],
  useThrowOnlyError: ['throw "bad"', 'throw new Error("bad")'],
  useErrorCause: [
    'try{go()}catch(error){throw new Error("bad")}',
    'try{go()}catch(error){throw new Error("bad",{cause:error})}'
  ],
  noConsole: ['console.log(1)', 'log(1)'],
  noDoubleEquals: ['value == null', 'value === null'],
  noExplicitAny: ['let x:any', 'let x:unknown'],
  noImportCycles: [
    'import {other} from "./cycle";export const value=other',
    'import {x} from "./lib";export const value=x'
  ],
  noFocusedTests: ['test.only("a",fn)', 'test("a",fn)'],
  useArraySortCompare: [
    'const xs:number[]=[];xs.sort()',
    'const xs:number[]=[];xs.sort((a,b)=>a-b)'
  ],
  noReactDirectStateMutation: [
    'class A extends React.Component{f(){this.state.x=1}}',
    'class A extends React.Component{f(){this.setState({x:1})}}'
  ],
  useReactCompiler: [
    'import {useState} from "react";function Card(p){if(p.ok){useState(0)}return <div/>}',
    'import {useState} from "react";function Card(){useState(0);return <div/>}'
  ],
  noDangerouslySetInnerHtml: [
    'const el=<div dangerouslySetInnerHTML={data}/>',
    'const el=<div/>'
  ],
  noDangerouslySetInnerHtmlWithChildren: [
    'const el=<div dangerouslySetInnerHTML={data}>x</div>',
    'const el=<div dangerouslySetInnerHTML={data}/>'
  ],
  useHookAtTopLevel: [
    'function Card(p){if(p.ok){useEffect(fn)}}',
    'function Card(){useEffect(fn)}'
  ],
  useExhaustiveDependencies: [
    'import {useEffect} from "react";function Card({x}){useEffect(()=>log(x),[])}',
    'import {useEffect} from "react";function Card({x}){useEffect(()=>log(x),[x])}'
  ],
  useJsxKeyInIterable: ['const xs=[<Card/>]', 'const xs=[<Card key="a"/>]'],
  noNestedComponentDefinitions: [
    'function App(){function Card(){return <div/>}return <Card/>}',
    'function Card(){return <div/>}function App(){return <Card/>}'
  ],
  noArrayIndexKey: [
    'xs.map((x,index)=><Card key={index}/>)',
    'xs.map(x=><Card key={x.id}/>)'
  ],
  useAwaitInsteadOfThen: [
    'function run(){return p.then(go)}',
    'async function run(){return go(await p)}'
  ]
}

const rules = [base, frontend].flatMap((preset) =>
  Object.entries(preset.linter.rules).flatMap(([group, entries]) =>
    Object.keys(entries).map((rule) => ({
      rule,
      group,
      extras: preset === base ? [] : ['frontend']
    }))
  )
)
test('should require a positive and negative example when adding a native rule', () => {
  expect(Object.keys(cases).sort()).toEqual(
    rules.map(({ rule }) => rule).sort()
  )
})
test.each(rules)(
  'should report $group/$rule only when violated',
  ({ group, rule, extras }) => {
    const [bad, good] = cases[rule]
    const options = {
      extras,
      files: {
        'lib.ts': 'export const x=1;export type X=number',
        'cycle.ts':
          'import {value} from "./sample.tsx";export const other=value'
      }
    }
    const category = `lint/${group}/${rule}`
    const findings = (code) =>
      diagnostics('sample.tsx', code, options).filter(
        (item) => item.category === category
      )
    expect(findings(bad)).toContainEqual(
      expect.objectContaining({ severity: 'error' })
    )
    expect(findings(good)).toEqual([])
  }
)
