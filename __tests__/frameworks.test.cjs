'use strict'
const { test, expect } = require('@jest/globals')
const { diagnostics } = require('../test-support/consumer.cjs')

const layers = {
  expo: ['react', 'react-native'],
  next: ['react', 'next'],
  astro: ['react', 'astro']
}
const categories = (layer, file, code, extras = []) =>
  diagnostics(file, code, { frameworks: layers[layer], extras }).map(
    (item) => item.category
  )

test.each([
  [
    'expo',
    'src/app/(tabs)/_layout.tsx',
    'export default function Layout(){return null}',
    'style/noDefaultExport'
  ],
  [
    'expo',
    'src/app/+middleware.ts',
    'export default function middleware(){return null}',
    'style/noDefaultExport'
  ],
  [
    'expo',
    'App.tsx',
    'export default function App(){return null}',
    'style/noDefaultExport'
  ],
  [
    'expo',
    'src/app/users+api.ts',
    'export function GET(){return new Response()}',
    'style/useFilenamingConvention'
  ],
  [
    'expo',
    'metro.config.js',
    'const { getDefaultConfig } = require("expo/metro-config");module.exports=getDefaultConfig(__dirname)',
    'style/noCommonJs'
  ],
  [
    'expo',
    'src/field.tsx',
    'import { NativeTabs } from "expo-router/unstable-native-tabs";export function Tab(){return <NativeTabs.Trigger.Label>Home</NativeTabs.Trigger.Label>}',
    'a11y/noLabelWithoutControl'
  ],
  [
    'next',
    'src/app/users/page.tsx',
    'export default function Page(){return null}',
    'style/noDefaultExport'
  ],
  [
    'next',
    'src/pages/home.tsx',
    'export default function Home(){return null}',
    'style/noDefaultExport'
  ],
  [
    'next',
    'src/pages/api/users.ts',
    'export default function handler(req: Request){return req.url}',
    'style/noDefaultExport'
  ],
  [
    'next',
    'src/middleware.ts',
    'export default function middleware(){return null}',
    'style/noDefaultExport'
  ],
  [
    'astro',
    'src/pages/index.astro',
    '---\nconst languages = ["fr"]\n---\n<head>{languages.map((language) => <link href="/" hreflang={language} rel="alternate" />)}</head>',
    'suspicious/noUnknownAttribute'
  ]
])(
  'should allow %s conventions only with its layer when linting %s',
  (layer, file, code, rule) => {
    expect(categories(layer, file, code)).toContain(`lint/${rule}`)
    expect(categories(layer, file, code, [layer])).not.toContain(`lint/${rule}`)
  }
)
