import { execFileSync } from 'node:child_process'

const privatePattern = /(^|\/)(?:AGENTS\.md|CLAUDE\.md|SESSION_STATE\.(?:md|json)|\.codex(?:\/|$))/i
const ignoredSamples = ['CLAUDE.md', 'AGENTS.md', 'SESSION_STATE.md', 'SESSION_STATE.json', '.codex/logs/example.log']

let tracked = ''
try {
  tracked = execFileSync('git', ['ls-files', '-z'], { encoding: 'utf8' })
} catch {
  console.error('Unable to read tracked files with git ls-files; run this check from the repository checkout.')
  process.exit(1)
}

const offenders = tracked
  .split('\0')
  .filter(Boolean)
  .filter((file) => privatePattern.test(file))

if (offenders.length > 0) {
  console.error('Private operational files must not be tracked in Git:')
  for (const file of offenders) console.error(`  - ${file}`)
  console.error('Untrack them with git rm --cached <path> and keep them covered by .gitignore.')
  process.exit(1)
}

for (const sample of ignoredSamples) {
  try {
    execFileSync('git', ['check-ignore', '--no-index', '-q', sample], { stdio: 'ignore' })
  } catch {
    console.error(`.gitignore does not cover private file path: ${sample}`)
    process.exit(1)
  }
}

process.stdout.write('Private-file guard passed: no private operational files are tracked.\n')
