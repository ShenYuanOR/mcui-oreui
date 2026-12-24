import { execFileSync } from 'node:child_process'
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs'
import { readFile } from 'node:fs/promises'
import { dirname, posix, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const rootDir = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const packageJson = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))
const packageLock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'))
const changelog = await readFile(new URL('../CHANGELOG.md', import.meta.url), 'utf8')
const npmCommand = process.platform === 'win32' ? process.execPath : 'npm'
const npmPrefix =
  process.platform === 'win32'
    ? [process.env.npm_execpath ?? resolve(dirname(process.execPath), 'node_modules/npm/bin/npm-cli.js')]
    : []
const skipRegistry = process.argv.includes('--skip-registry')
const packDirArg = process.argv.find((arg) => arg.startsWith('--pack-dir='))
const packDir = resolve(rootDir, packDirArg ? packDirArg.slice('--pack-dir='.length) : 'release')
const runNpm = (args, options) => execFileSync(npmCommand, [...npmPrefix, ...args], options)

if (packageLock.version !== packageJson.version || packageLock.packages?.['']?.version !== packageJson.version) {
  throw new Error('package.json and package-lock.json versions are not synchronized')
}
const releaseVersion = packageJson.version.split('-')[0]
if (!changelog.includes(`## [${releaseVersion}]`)) {
  throw new Error(`CHANGELOG.md has no release section for ${releaseVersion}`)
}
if (packageJson.style || packageJson.exports?.['.']?.style) {
  throw new Error('Package metadata must not imply automatic full CSS loading')
}

if (!skipRegistry) {
  try {
    runNpm(['view', `${packageJson.name}@${packageJson.version}`, 'version'], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'pipe'],
    })
    throw new Error(`${packageJson.name}@${packageJson.version} already exists on npm`)
  } catch (error) {
    if (error instanceof Error && error.message.includes('already exists')) throw error
    const stderr = String(error?.stderr ?? '')
    if (!/E404|is not in this registry/i.test(stderr)) throw error
  }
}

const distPackage = JSON.parse(await readFile(resolve(rootDir, 'dist/package.json'), 'utf8'))
if (distPackage.version !== packageJson.version) {
  throw new Error('dist/package.json version does not match package.json; rebuild before packing')
}

mkdirSync(packDir, { recursive: true })
for (const entry of readdirSync(packDir)) {
  if (entry.endsWith('.tgz') || entry === 'tarball-path.txt') rmSync(resolve(packDir, entry), { force: true })
}

const pack = JSON.parse(runNpm(['pack', '--pack-destination', packDir, '--json'], { encoding: 'utf8' }))[0]
if (pack.size >= 800 * 1024) throw new Error(`npm tarball is ${pack.size} bytes; budget is below 800 KB`)
if (pack.unpackedSize >= 2 * 1024 * 1024) {
  throw new Error(`npm unpacked size is ${pack.unpackedSize} bytes; budget is below 2 MB`)
}
const forbidden = /(^|\/)(?:AGENTS\.md|CLAUDE\.md|SESSION_STATE(?:\.md|\.json)?|\.codex|\.env(?:\.|$))/i
const packedPaths = new Set(pack.files.map((file) => file.path))
for (const file of pack.files) {
  if (forbidden.test(file.path)) throw new Error(`Private file found in npm pack: ${file.path}`)
}
if (!packedPaths.has('dist/package.json')) throw new Error('npm pack is missing dist/package.json')
if (!packedPaths.has('package.json')) throw new Error('npm pack is missing root package.json')

for (const file of pack.files) {
  if (!/\.(?:js|mjs|cjs|d\.ts|css)$/.test(file.path)) continue
  const contents = await readFile(resolve(rootDir, file.path), 'utf8')
  for (const match of contents.matchAll(/sourceMappingURL=([^\s*"']+)/g)) {
    const target = match[1]
    if (target.startsWith('data:')) continue
    const resolvedTarget = posix.normalize(posix.join(posix.dirname(file.path), target))
    if (!packedPaths.has(resolvedTarget)) {
      throw new Error(`Source map reference ${target} in ${file.path} is not included in npm pack`)
    }
  }
}

const tarballPath = resolve(packDir, pack.filename)
writeFileSync(resolve(packDir, 'tarball-path.txt'), `${tarballPath}\n`, 'utf8')
process.stdout.write(
  `Release contract passed: ${tarballPath} (${pack.size} bytes packed, ${pack.unpackedSize} bytes unpacked).\n`,
)
