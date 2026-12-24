import { gzipSync } from 'node:zlib'
import { readFile, readdir } from 'node:fs/promises'
import { resolve } from 'node:path'
import { build } from 'esbuild'

// gzip budgets in bytes. CorePlugin is the services-only entry; Plugin is the full-registration entry.
const fixtures = {
  Button: {
    budget: 25 * 1024,
    contents: "import McButton from './dist/components/McButton.js'; console.log(McButton)",
  },
  Icon: { budget: 25 * 1024, contents: "import McIcon from './dist/components/McIcon.js'; console.log(McIcon)" },
  Container: {
    budget: 25 * 1024,
    contents: "import McContainer from './dist/components/McContainer.js'; console.log(McContainer)",
  },
  CorePlugin: {
    budget: 8 * 1024,
    // Services only: no component implementation may be pulled in.
    forbidden: ['mc-button', 'mc-data-table', 'mc-dialog'],
    contents: "import { createMcUI } from './dist/core.js'; console.log(createMcUI)",
  },
  CorePluginWithButton: {
    budget: 16 * 1024,
    forbidden: ['mc-data-table', 'mc-dialog'],
    contents:
      "import { createMcUI } from './dist/core.js'; import McButton from './dist/components/McButton.js'; console.log(createMcUI({ components: { McButton } }))",
  },
  Plugin: { budget: 64 * 1024, contents: "import { createMcUI } from './dist/index.js'; console.log(createMcUI)" },
}

const forbiddenAssets = ['drawer_open.ogg', 'data:audio/', 'Minecraft-Ten.otf', 'xbox-a.svg', 'mc-x-achievements']

for (const [name, { budget, contents, forbidden = [] }] of Object.entries(fixtures)) {
  const result = await build({
    absWorkingDir: process.cwd(),
    stdin: { contents, resolveDir: process.cwd(), sourcefile: `${name}.ts` },
    bundle: true,
    external: ['vue'],
    format: 'esm',
    minify: true,
    treeShaking: true,
    write: false,
    outdir: 'out',
  })
  const source = result.outputFiles.find((file) => file.path.endsWith('.js'))?.text ?? ''
  const gzipBytes = gzipSync(source).byteLength
  if (gzipBytes > budget) {
    throw new Error(`${name} fixture is ${gzipBytes} bytes gzip; budget is ${budget}`)
  }
  for (const marker of forbidden) {
    if (source.includes(marker)) throw new Error(`${name} fixture unexpectedly contains component code: ${marker}`)
  }
  for (const marker of forbiddenAssets) {
    if (source.includes(marker))
      throw new Error(`${name} fixture unexpectedly contains optional asset marker: ${marker}`)
  }
  process.stdout.write(`${name}: ${gzipBytes} bytes gzip (budget ${budget})\n`)
}

const utilityCss = await readFile('dist/styles/utilities.css')
const tokenCss = await readFile('dist/styles/tokens.css')
const componentCoreCss = await readFile('dist/styles/component-core.css')
const sharedCss = await Promise.all(
  (await readdir('dist/styles/shared'))
    .filter((file) => file.endsWith('.css'))
    .map((file) => readFile(resolve('dist/styles/shared', file))),
)
const componentCss = await Promise.all(
  (await readdir('dist/components', { withFileTypes: true }))
    .filter((entry) => entry.isDirectory() && /^Mc[A-Z]/.test(entry.name))
    .map((entry) => readFile(resolve('dist/components', entry.name, 'component.css'))),
)
const utilityGzipBytes = gzipSync(utilityCss).byteLength
const automaticComponentCss = Buffer.concat([
  tokenCss,
  Buffer.from(componentCoreCss.toString().replace(/^@import ['"]\.\/tokens\.css['"];?\s*/m, '')),
  ...sharedCss,
  ...componentCss,
])
const automaticComponentGzipBytes = gzipSync(automaticComponentCss).byteLength
const completeCssGzipBytes = gzipSync(
  Buffer.concat([
    automaticComponentCss,
    Buffer.from(utilityCss.toString().replace(/^@import ['"]\.\/tokens\.css['"];?\s*/m, '')),
  ]),
).byteLength
if (utilityGzipBytes > 60 * 1024) throw new Error(`utilities.css exceeds the 60 KB gzip budget`)
if (automaticComponentGzipBytes > 30 * 1024) throw new Error(`automatic component CSS exceeds the 30 KB gzip budget`)
if (completeCssGzipBytes > 60 * 1024) throw new Error(`the complete optional CSS exceeds the 60 KB gzip budget`)
process.stdout.write(`utilities.css: ${utilityGzipBytes} bytes gzip\n`)
process.stdout.write(`automatic component CSS: ${automaticComponentGzipBytes} bytes gzip\n`)
process.stdout.write(`complete optional CSS (components + Utilities): ${completeCssGzipBytes} bytes gzip\n`)
