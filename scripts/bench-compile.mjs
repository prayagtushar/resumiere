import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, cpSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const root = resolve(import.meta.dirname, '..')
const tectonic = join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin')
const env = { ...process.env, TECTONIC_CACHE_DIR: join(root, 'resources/tex-cache') }
const templates = JSON.parse(readFileSync(join(root, 'resources/templates/index.json'), 'utf8')).map((t) => t.id)
const runs = Number(process.argv[2] ?? 5)

const variants = {
  app: ['--only-cached', '--keep-intermediates', '--untrusted', '--chatter', 'minimal'],
  'fresh-each-time': ['--only-cached', '--untrusted', '--chatter', 'minimal']
}

const median = (xs) => xs.sort((a, b) => a - b)[Math.floor(xs.length / 2)]
console.log(`template      ${Object.keys(variants).map((v) => v.padStart(16)).join('')}`)
for (const t of templates) {
  const cells = []
  for (const [name, flags] of Object.entries(variants)) {
    const dir = mkdtempSync(join(tmpdir(), `bench-${name}-`))
    cpSync(join(root, 'resources/templates', t, 'main.tex'), join(dir, 'main.tex'))
    const times = []
    for (let i = 0; i < runs + 1; i++) {
      const t0 = performance.now()
      execFileSync(tectonic, [...flags, 'main.tex'], { cwd: dir, env, stdio: 'pipe' })
      if (i > 0) times.push(performance.now() - t0)
    }
    rmSync(dir, { recursive: true, force: true })
    cells.push(`${median(times).toFixed(0)} ms`.padStart(16))
  }
  console.log(`${t.padEnd(14)}${cells.join('')}`)
}
