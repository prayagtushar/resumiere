import { describe, expect, it } from 'vitest'
import { mkdtempSync, readFileSync, existsSync } from 'node:fs'
import { inflateSync } from 'node:zlib'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { letterOutline, newLetter, renderLetter } from '../src/shared/resume/letter'
import { sampleFor } from '../src/shared/resume/samples'
import type { ResumeDoc } from '../src/shared/resume/types'
import { runTectonic, type TectonicPaths } from './helpers/tectonic'

const root = resolve(__dirname, '..')
const templatesDir = join(root, 'resources/templates')
const paths: TectonicPaths = {
  binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'),
  cacheDir: join(root, 'resources/tex-cache')
}
const templates: { id: string }[] = JSON.parse(readFileSync(join(templatesDir, 'index.json'), 'utf8'))

function pageCount(pdf: Uint8Array): number {
  const buf = Buffer.from(pdf)
  const counts: number[] = []
  const scan = (s: string): void => {
    for (const m of s.matchAll(/\/Type\s*\/Pages\b[^>]*?\/Count\s+(\d+)|\/Count\s+(\d+)[^>]*?\/Type\s*\/Pages\b/g))
      counts.push(Number(m[1] ?? m[2]))
  }
  scan(buf.toString('latin1'))
  const re = /stream\r?\n/g
  let m: RegExpExecArray | null
  while ((m = re.exec(buf.toString('latin1')))) {
    const start = m.index + m[0].length
    const end = buf.indexOf('endstream', start)
    try {
      scan(inflateSync(buf.subarray(start, end)).toString('latin1'))
    } catch {
    }
  }
  return Math.max(...counts)
}

process.env.HOME = mkdtempSync(join(tmpdir(), 'home-'))

describe('bundled templates', () => {
  it('every listed template has a main.tex and a thumbnail', () => {
    for (const { id } of templates) {
      expect(existsSync(join(templatesDir, id, 'main.tex')), `${id}/main.tex`).toBe(true)
      expect(existsSync(join(templatesDir, id, 'thumb.png')), `${id}/thumb.png`).toBe(true)
    }
  })

  for (const { id } of templates) {
    it(`${id} compiles offline to exactly one page`, async () => {
      const source = readFileSync(join(templatesDir, id, 'main.tex'), 'utf8')
      const r = await runTectonic(paths, { source, workDir: mkdtempSync(join(tmpdir(), `t-${id}-`)) })
      expect(r.status, JSON.stringify(r.status === 'cancelled' ? r : r.diagnostics)).toBe('ok')
      if (r.status === 'ok') expect(pageCount(r.pdf)).toBe(1)
    })
    it(`${id} makes a one-page cover letter`, async () => {
      const doc: ResumeDoc = { format: 'resume-builder', version: 1, template: id, font: null, data: sampleFor(id), letter: { ...newLetter(`${letterOutline()}\n\n- One & two\n- **Three** 🎉`), to: 'Ana Ruiz\nAcme' } }
      const r = await runTectonic(paths, { source: renderLetter(doc), workDir: mkdtempSync(join(tmpdir(), `l-${id}-`)) })
      expect(r.status, JSON.stringify(r.status === 'cancelled' ? r : r.diagnostics)).toBe('ok')
      if (r.status === 'ok') expect(pageCount(r.pdf)).toBe(1)
    })
  }
})
