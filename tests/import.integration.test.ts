import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { runTectonic } from './helpers/tectonic'
import { renderResume } from '../src/shared/resume/templates'
import { samples } from '../src/shared/resume/samples'
import { parseResumeText } from '../src/shared/resume/importer'
import type { ResumeDoc } from '../src/shared/resume/types'

const root = resolve(__dirname, '..')
const paths = { binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'), cacheDir: join(root, 'resources/tex-cache') }

async function pdfText(pdf: Uint8Array): Promise<string> {
  const doc = await getDocument({ data: pdf }).promise
  let out = ''
  for (let i = 1; i <= doc.numPages; i++) {
    const items = (await (await doc.getPage(i)).getTextContent()).items as { str?: string; hasEOL?: boolean }[]
    out += items.map((t) => (t.str ?? '') + (t.hasEOL ? '\n' : '')).join('') + '\n'
  }
  return out
}

const bulletCount = (d: ResumeDoc['data']): number =>
  d.sections.reduce((n, s) => n + (s.kind === 'entries' ? s.items.reduce((m, e) => m + e.bullets.filter(Boolean).length, 0) : 0), 0)

describe('importing a PDF resume', () => {
  for (const id of ['classic', 'compact', 'executive', 'modern']) {
    it(`recovers the ${id} sample`, async () => {
      const data = samples[id]
      const doc: ResumeDoc = { format: 'resume-builder', version: 1, template: id, font: null, data }
      const r = await runTectonic(paths, { source: renderResume(doc), workDir: mkdtempSync(join(tmpdir(), `rb-import-${id}-`)) })
      expect(r.status).toBe('ok')
      const parsed = parseResumeText(await pdfText((r as { pdf: Uint8Array }).pdf))
      expect(parsed.basics.name.toLowerCase()).toBe(data.basics.name.toLowerCase())
      expect(parsed.basics.email).toBe(data.basics.email)
      const titles = parsed.sections.map((s) => s.title.toLowerCase())
      expect(titles.some((t) => t.includes('experience'))).toBe(true)
      expect(titles.some((t) => t.includes('education'))).toBe(true)
      const exp = parsed.sections.find((s) => /experience/i.test(s.title))!
      const origExp = data.sections.find((s) => /experience/i.test(s.title))!
      expect(exp.kind === 'entries' && origExp.kind === 'entries' && exp.items.length).toBe(origExp.kind === 'entries' ? origExp.items.length : -1)
      expect(bulletCount(parsed)).toBeGreaterThanOrEqual(Math.floor(bulletCount(data) * 0.8))
    }, 30000)
  }
})
