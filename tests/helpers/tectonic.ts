import { spawn } from 'node:child_process'
import { mkdir, readFile, symlink, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { parseDiagnostics } from './diagnostics'
import { plainHyphens } from './plainHyphens'
import type { CompileResult } from '../../src/shared/ipc'

export interface TectonicPaths {
  binary: string
  cacheDir: string
}

export interface RunOptions {
  source: string
  workDir: string
  signal?: AbortSignal
  synctex?: boolean
}

export async function runTectonic(paths: TectonicPaths, opts: RunOptions): Promise<CompileResult> {
  const started = performance.now()
  await mkdir(opts.workDir, { recursive: true })
  await writeFile(join(opts.workDir, 'main.tex'), opts.source, 'utf8')
  // As compile.rs does: the emoji font is linked in from beside the TeX cache.
  await symlink(join(paths.cacheDir, 'fonts/NotoEmoji.ttf'), join(opts.workDir, 'NotoEmoji.ttf')).catch(() => undefined)

  return new Promise((resolve) => {
    const child = spawn(
      paths.binary,
      ['--only-cached', ...(opts.synctex ? ['--synctex'] : []), '--chatter', 'minimal', '--outdir', opts.workDir, 'main.tex'],
      {
        cwd: opts.workDir,
        env: { ...process.env, TECTONIC_CACHE_DIR: paths.cacheDir },
        signal: opts.signal
      }
    )
    let stderr = ''
    child.stderr.on('data', (d) => (stderr += d))
    child.stdout.on('data', (d) => (stderr += d))

    child.on('error', (err) => {
      if (err.name === 'AbortError') return resolve({ status: 'cancelled' })
      resolve({
        status: 'error',
        durationMs: performance.now() - started,
        diagnostics: [{ severity: 'error', file: null, line: null, message: err.message }]
      })
    })

    child.on('close', async (code) => {
      if (opts.signal?.aborted) return resolve({ status: 'cancelled' })
      const diagnostics = parseDiagnostics(stderr)
      const durationMs = performance.now() - started
      if (code !== 0) return resolve({ status: 'error', durationMs, diagnostics })
      try {
        const pdf = await readFile(join(opts.workDir, 'main.pdf'))
        resolve({ status: 'ok', durationMs, diagnostics, pdf: plainHyphens(new Uint8Array(pdf)) })
      } catch (err) {
        resolve({
          status: 'error',
          durationMs,
          diagnostics: [{ severity: 'error', file: null, line: null, message: String(err) }]
        })
      }
    })
  })
}
