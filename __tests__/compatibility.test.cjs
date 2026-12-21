'use strict'
const { test, expect } = require('@jest/globals')
const { diagnostics } = require('../test-support/consumer.cjs')

const universal = {
  frameworks: ['react', 'react-native'],
  extras: ['expo'],
  files: {
    'package.json': JSON.stringify({
      name: 'consumer',
      dependencies: {
        react: '19.0.0',
        'react-native': '0.80.0',
        'expo-router': '6.0.0',
        '@testing-library/react-native': '13.3.0',
        msw: '2.0.0'
      }
    })
  }
}

test.each([
  ['src/profile.ts', 'export type Profile = {id:string}'],
  [
    'src/input.ts',
    'export function read(input:Record<string,unknown>){return typeof input.id==="string"?input.id:null}'
  ],
  [
    'src/parse.ts',
    'export function decode(s:string): unknown {return JSON.parse(s)}'
  ],
  [
    'src/fetch.ts',
    'export async function read(response:Response):Promise<unknown>{return await response.json()}'
  ],
  [
    'src/card.tsx',
    'import {type PropsWithChildren,useState} from "react";import {View} from "react-native"; type CardProps={title:string};export function Card({children,title}:PropsWithChildren<CardProps>){const [open,setOpen]=useState(false);return <View accessibilityLabel={title} onTouchEnd={()=>setOpen(!open)}>{open ? children : null}</View>}'
  ]
])(
  'should accept typed boundaries and named props when linting %s',
  (file, code) => {
    expect(diagnostics(file, code, universal)).toEqual([])
  }
)

test.each([
  [
    'src/use-events.ts',
    'import {useEffect} from "react";export function useEvents(listener:EventListener){useEffect(()=>{window.addEventListener("load",listener);return ()=>window.removeEventListener("load",listener)},[listener])}'
  ],
  [
    'src/use-focus.ts',
    'import {useFocusEffect} from "expo-router";export function useFocus(listener:()=>void){useFocusEffect(listener)}'
  ],
  [
    'src/app/(tabs)/home.tsx',
    'export { HomeScreen as default } from "~/features/home"'
  ],
  ['src/features/home/index.tsx', 'export { HomeScreen } from "./home-screen"'],
  ['src/app/users+api.ts', 'export function GET(){return new Response()}'],
  [
    'src/app/+middleware.ts',
    'export default function middleware(){return null}'
  ],
  [
    'src/card.native.tsx',
    'import {View} from "react-native";export function Card(){return <View className="p-4" style={{opacity:0.5}}/>}'
  ],
  [
    'src/label.tsx',
    'type LabelProps = {title:string};export function Label({title}:LabelProps){return <label htmlFor="field">{title}</label>}'
  ],
  ['src/platform.ts', 'export const isIos = process.env.EXPO_OS === "ios"'],
  [
    'src/profile.tsx',
    'import {use, type Context} from "react";type ProfileProps = {visible: boolean,ctx:Context<string>};export function Profile({visible,ctx}:ProfileProps){if(!visible){return null}return <span>{use(ctx)}</span>}'
  ]
])('should allow framework conventions when linting %s', (file, code) => {
  expect(diagnostics(file, code, universal)).toEqual([])
})

test.each([
  [
    'src/__tests__/price.test.ts',
    'test.each([1,2])("should return a price when given %i", (price)=>{expect(price).toBeGreaterThan(0)})'
  ],
  [
    'src/jest.setup.ts',
    'jest.mock("expo-router",()=>require("expo-router/testing-library"));beforeAll(()=>jest.clearAllMocks());afterEach(()=>jest.restoreAllMocks())'
  ],
  [
    'src/__tests__/jest.setup.ts',
    'jest.mock("react-native-worklets/plugin",()=>({}))'
  ],
  [
    'src/__tests__/card.test.tsx',
    'import {screen,userEvent} from "@testing-library/react-native";test("should enable when pressed",async()=>{const user=userEvent.setup();await user.press(screen.getByRole("button"));expect(await screen.findByText("done")).toBeVisible()})'
  ]
])(
  'should support Jest globals and native module mocks when linting %s',
  (file, code) => {
    expect(diagnostics(file, code, universal)).toEqual([])
  }
)

test('should still report undeclared test globals when linting application code', () => {
  expect(
    diagnostics('src/app.ts', 'jest.clearAllMocks()', universal).map(
      (item) => item.category
    )
  ).toContain('lint/correctness/noUndeclaredVariables')
})
test.each([
  [
    'src/__tests__/sum.test.ts',
    'test.each([1,2])("should add when given %i", (value)=>{expect(value+1).toBeGreaterThan(value)})'
  ],
  [
    'src/plan/plan.ts',
    'export type Plan="free"|"pro";export const PLANS:Plan[]=["free","pro"];export const DEFAULT_PLAN:Plan="free";export function isPaid(plan:Plan){return plan!==DEFAULT_PLAN}'
  ],
  [
    'src/app/(tabs)/_layout.tsx',
    'import { Tabs } from "expo-router";export const unstable_settings={initialRouteName:"index"};export default function TabsLayout(){return <Tabs/>}'
  ]
])('should keep one file per concept when linting %s', (file, code) => {
  expect(diagnostics(file, code, universal)).toEqual([])
})

test.each([
  [
    'src/options.ts',
    'export const options={enabled:false} as const satisfies Record<string,boolean>'
  ],
  [
    'src/user.ts',
    'export type Result={type:"success";value:string}|{type:"loading"}; export function getValue(result:Result){if(result.type==="success"){return result.value}return null}'
  ],
  [
    'src/settings.ts',
    'export function read(input:unknown){if(typeof input==="string"){return input}return null}'
  ],
  [
    'src/__tests__/flags.test.ts',
    'test("should report when debugging",()=>{expect(typeof __DEV__).toBe("boolean")})'
  ],
  [
    'src/__tests__/msw.test.ts',
    'import {server} from "~/tests/msw/server";import {http,HttpResponse} from "msw";afterEach(()=>server.resetHandlers());test("should load when online",()=>{server.use(http.get("/items",()=>HttpResponse.json([])));expect(server).toBeDefined()})'
  ],
  [
    'src/app/_layout.tsx',
    'import { Stack } from "expo-router";export default function RootLayout(){return <Stack/>}'
  ]
])(
  'should preserve valid TypeScript and runtime conventions when linting %s',
  (file, code) => {
    expect(diagnostics(file, code, universal)).toEqual([])
  }
)

test.each([
  ['src/feature.ts', 'export {Home} from "./home"', 'performance/noBarrelFile'],
  [
    'src/feature.tsx',
    'export default function Home(){return null}',
    'style/noDefaultExport'
  ],
  ['src/FooBar.ts', 'export const value = 42', 'style/useFilenamingConvention'],
  [
    'src/app/session.ts',
    'const session=require("./user");export const current=session.user',
    'style/noCommonJs'
  ],
  [
    'src/hooks.ts',
    'import {useEffect} from "react";export function useClock(tick:()=>void){useEffect(()=>tick(),[])}',
    'correctness/useExhaustiveDependencies'
  ],
  [
    'src/__tests__/item.test.ts',
    'test.only("should run when selected",()=>expect(1).toBe(1))',
    'suspicious/noFocusedTests'
  ]
])('should retain %s safeguards when checking %s', (file, code, rule) => {
  expect(
    diagnostics(file, code, universal).map((item) => item.category)
  ).toContain(`lint/${rule}`)
})
