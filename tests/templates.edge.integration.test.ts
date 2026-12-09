import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runTectonic, type TectonicPaths } from './helpers/tectonic'
import { renderers, renderResume } from '../src/shared/resume/templates'
import { renderCoverLetter } from '../src/shared/resume/coverLetter'
import { samples } from '../src/shared/resume/samples'
import type { ResumeData } from '../src/shared/resume/types'
import { cases } from './helpers/edgeCases'

const root = resolve(__dirname, '..')
const paths: TectonicPaths = {
  binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'),
  cacheDir: join(root, 'resources/tex-cache')
}
process.env.HOME = mkdtempSync(join(tmpdir(), 'home-'))

interface Problem {
  template: string
  case: string
  issue: string
}

async function check(template: string, name: string, data: ResumeData): Promise<Problem[]> {
  const workDir = mkdtempSync(join(tmpdir(), `edge-${template}-`))
  const source = renderResume({ format: 'resume-builder', version: 1, template, font: null, page: { paper: 'letter', fit: 0 }, data })
  const r = await runTectonic(paths, { source, workDir })
  const problems: Problem[] = []
  const add = (issue: string): void => void problems.push({ template, case: name, issue })
  if (r.status !== 'ok') {
    add(`does not compile: ${r.status === 'error' ? r.diagnostics.map((d) => d.message).join(' | ').slice(0, 300) : r.status}`)
    return problems
  }
  const log = r.diagnostics.map((d) => d.message).join('\n')
  for (const m of log.matchAll(/Overfull \\hbox \(([\d.]+)pt too wide\)/g)) if (Number(m[1]) > 6) add(`overflows its column by ${m[1]}pt`)
  // Emoji has no glyph in any text font; everything else must render.
  // Every script must render (via the macOS fallback font when the template font
  // lacks it). Only emoji cannot: the PDF engine has no font for them, and the app
  // explains that to the user.
  for (const m of log.matchAll(/Missing character: There is no .*?\(U\+([0-9A-F]+)\)/g))
    if (parseInt(m[1], 16) < 0x1f000) add(`missing glyph U+${m[1]}`)
  for (const d of r.diagnostics) if (d.severity === 'error') add(`error: ${d.message}`)
  return problems
}

describe('templates survive messy data', () => {
  for (const template of Object.keys(renderers)) {
    it(template, async () => {
      const problems = (await Promise.all(Object.entries(cases).map(([name, data]) => check(template, name, data)))).flat()
      expect(problems.map((p) => `${p.case}: ${p.issue}`)).toEqual([])
    }, 180_000)
  }
})

describe('cover letters compile in every template', () => {
  for (const template of Object.keys(renderers)) {
    it(template, async () => {
      for (const data of [samples[template], cases['special characters everywhere'], cases.empty]) {
        const doc = { format: 'resume-builder', version: 1, template, font: null, data } as const
        // A recipient in a script the resume does not use still needs the fallback font.
        const source = renderCoverLetter(doc, { company: 'Acme & Co 株式会社', role: 'C# Developer', to: 'Ms. Ωmega' })
        const r = await runTectonic(paths, { source, workDir: mkdtempSync(join(tmpdir(), `letter-${template}-`)) })
        expect(r.status, JSON.stringify(r.status === 'error' ? r.diagnostics : '')).toBe('ok')
      }
    }, 120_000)
  }
})
