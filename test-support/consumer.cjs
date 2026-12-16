'use strict'
const { execFileSync, spawnSync } = require('node:child_process')
const {
  readFileSync,
  mkdtempSync,
  mkdirSync,
  rmSync,
  writeFileSync,
  symlinkSync
} = require('node:fs')
const { join, resolve, dirname } = require('node:path')
const { beforeAll, afterAll } = require('@jest/globals')

let install
beforeAll(() => {
  install = mkdtempSync(resolve('.sandbox-'))
  const archive =
    process.env.GUARDRAILS_ARCHIVE ??
    join(
      install,
      execFileSync(
        'npm',
        [
          'pack',
          '--offline',
          '--silent',
          '--ignore-scripts',
          '--pack-destination',
          install
        ],
        { encoding: 'utf8' }
      ).trim()
    )
  const dest = join(install, 'node_modules/biome-guardrails')
  mkdirSync(dest, { recursive: true })
  symlinkSync(dest, join(install, 'node_modules/cedricfressin'), 'junction')
  execFileSync('tar', ['-xzf', archive, '-C', dest, '--strip-components=1'])
}, 30_000)
afterAll(() => {
  if (install) {
    rmSync(install, { recursive: true, force: true })
  }
})

function createProject(settings, files) {
  const cwd = mkdtempSync(join(install, 'project-'))
  for (const [name, source] of Object.entries({
    '.gitignore': 'node_modules/\n',
    'package.json': '{"name":"consumer","private":true}',
    'biome.json': JSON.stringify(settings),
    ...files
  })) {
    mkdirSync(dirname(join(cwd, name)), { recursive: true })
    writeFileSync(join(cwd, name), source)
  }
  return cwd
}

function lint(
  file,
  code,
  {
    extras = [],
    frameworks = [],
    config,
    files = {},
    pluginsOnly = false,
    write = false
  } = {}
) {
  const settings = config ?? {
    extends: [
      ...['core', ...frameworks].map((name) => `ultracite/biome/${name}`),
      'cedricfressin/biome/guardrails',
      ...extras.map((name) => `cedricfressin/${name}`)
    ]
  }
  const cwd = createProject(settings, { ...files, [file]: code })
  try {
    const result = spawnSync(
      resolve('node_modules/.bin/biome'),
      [
        'lint',
        ...(write ? ['--write'] : []),
        '--reporter=json',
        '--max-diagnostics=none',
        ...(pluginsOnly ? ['--only=plugin'] : []),
        file
      ],
      { cwd, encoding: 'utf8' }
    )
    if (!(result.stdout && [0, 1].includes(result.status))) {
      throw new Error(result.stderr + result.stdout)
    }
    const { diagnostics: items, summary } = JSON.parse(result.stdout)
    const failure = items.find(
      ({ category }) => category !== 'plugin' && !category?.startsWith('lint/')
    )
    if (
      failure ||
      summary.skipped ||
      summary.diagnosticsNotPrinted ||
      summary.changed + summary.unchanged !== 1 ||
      result.status !== Number(summary.errors > 0)
    ) {
      throw new Error(JSON.stringify({ failure, summary }))
    }
    return { items, code: write ? readFileSync(join(cwd, file), 'utf8') : code }
  } finally {
    rmSync(cwd, { recursive: true, force: true })
  }
}
function diagnostics(file, code, options) {
  return lint(file, code, options).items
}
function packedFile(name) {
  return join(install, 'node_modules/biome-guardrails', name)
}
module.exports = { createProject, diagnostics, lint, packedFile }
