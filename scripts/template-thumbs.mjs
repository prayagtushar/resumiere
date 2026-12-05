import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'

const root = resolve(import.meta.dirname, '..')
const tectonic = join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin')
const templatesDir = join(root, 'resources/templates')
const env = { ...process.env, TECTONIC_CACHE_DIR: join(root, 'resources/tex-cache') }
const templates = JSON.parse(readFileSync(join(templatesDir, 'index.json'), 'utf8'))

const out = mkdtempSync(join(tmpdir(), 'tex-thumbs-'))
try {
  for (const { id } of templates) {
    const dir = join(templatesDir, id)
    execFileSync(tectonic, ['-C', '--outdir', out, 'main.tex'], { cwd: dir, env, stdio: 'pipe' })
    const pdf = join(out, `${id}.pdf`)
    renameSync(join(out, 'main.pdf'), pdf)
    execFileSync('qlmanage', ['-t', '-s', '520', '-o', out, pdf], { stdio: 'pipe' })
    renameSync(`${pdf}.png`, join(dir, 'thumb.png'))
    console.log(`thumb ${id}`)
  }
} finally {
  rmSync(out, { recursive: true, force: true })
}
