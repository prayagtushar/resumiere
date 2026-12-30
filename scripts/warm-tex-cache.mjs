import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, rmSync, existsSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { tmpdir } from 'node:os'
import { sizeOf, thin, whole } from './thin-tex-cache.mjs'

const root = resolve(import.meta.dirname, '..')
const tectonic = join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin')
const cache = join(root, 'resources/tex-cache')
const templatesDir = join(root, 'resources/templates')
const env = { ...process.env, TECTONIC_CACHE_DIR: cache }

const templates = readdirSync(templatesDir).filter((t) => existsSync(join(templatesDir, t, 'main.tex')))
const out = mkdtempSync(join(tmpdir(), 'tex-warm-'))
whole(cache)
try {
  for (const t of templates) {
    process.stdout.write(`warming ${t}... `)
    try {
    execFileSync(tectonic, ['--outdir', out, 'main.tex'], { cwd: join(templatesDir, t), env, stdio: 'pipe' })
    execFileSync(tectonic, ['-C', '--outdir', out, 'main.tex'], { cwd: join(templatesDir, t), env, stdio: 'pipe' })
      console.log('ok (offline verified)')
    } catch (err) {
      console.log('FAILED')
      console.error(String(err.stderr ?? err.message))
      process.exitCode = 1
    }
  }
  const sizes = [
    ...['10pt', '11pt', '12pt'].map((o) => ['article', o]),
    ...['8pt', '9pt', '10pt', '11pt', '12pt', '14pt'].map((o) => ['extarticle', o])
  ]
  for (const [cls, opt] of sizes) {
    const src = `\\documentclass[${opt}]{${cls}}\\begin{document}a\\end{document}\n`
    writeFileSync(join(out, 'size.tex'), src)
    execFileSync(tectonic, ['--outdir', out, 'size.tex'], { cwd: out, env, stdio: 'pipe' })
    execFileSync(tectonic, ['-C', '--outdir', out, 'size.tex'], { cwd: out, env, stdio: 'pipe' })
  }
  console.log('font size options ok (offline verified)')

  for (const size of ['10pt', '11pt', '12pt']) {
    const src = `\\documentclass[${size}]{article}\\begin{document}\\title{T}\\author{A}\\maketitle\\section{A}\\subsection{B}\\subsubsection{C}\\textbf{b} \\textit{i} \\textsl{s} \\texttt{t} \\textsc{s} \\textsf{f} \\textbf{\\textit{x}} {\\small a}{\\large a}{\\Large a}{\\LARGE a}{\\huge a} $x^2+\\sum_i \\int f$\\footnote{f}\\end{document}\n`
    writeFileSync(join(out, 'plain.tex'), src)
    execFileSync(tectonic, ['--outdir', out, 'plain.tex'], { cwd: out, env, stdio: 'pipe' })
    execFileSync(tectonic, ['-C', '--outdir', out, 'plain.tex'], { cwd: out, env, stdio: 'pipe' })
  }
  console.log('default-font documents ok (offline verified)')

  thin(cache)
  for (const t of templates) execFileSync(tectonic, ['-C', '--outdir', out, 'main.tex'], { cwd: join(templatesDir, t), env, stdio: 'pipe' })
  console.log(`thinned out to ${(sizeOf(cache) / 1e6).toFixed(0)} MB, templates ok (offline verified)`)
} finally {
  rmSync(out, { recursive: true, force: true })
}
