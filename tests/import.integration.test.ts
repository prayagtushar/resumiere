import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { runTectonic } from './helpers/tectonic'
import { renderResume } from '../src/shared/resume/templates'
import { samples } from '../src/shared/resume/samples'
import { importDrift, parseResumeText, pdfItemsText, pdfLinks, pdfResumeText, type PdfLink } from '../src/shared/resume/importer'
import { analyzeAtsText } from '../src/shared/resume/ats'
import type { ResumeDoc } from '../src/shared/resume/types'

const root = resolve(__dirname, '..')
const paths = { binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'), cacheDir: join(root, 'resources/tex-cache') }

/** `raw` is what a parser reads; `text` is what import works from. */
async function pdfText(pdf: Uint8Array): Promise<{ raw: string; text: string }> {
  const doc = await getDocument({ data: pdf }).promise
  const pages: unknown[][] = []
  const links: PdfLink[][] = []
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    pages.push((await page.getTextContent()).items)
    links.push(pdfLinks(await page.getAnnotations()))
  }
  return { raw: pages.map(pdfItemsText).join('\n') + '\n', text: pdfResumeText(pages, links) }
}

const bulletCount = (d: ResumeDoc['data']): number =>
  d.sections.reduce((n, s) => n + (s.kind === 'entries' ? s.items.reduce((m, e) => m + e.bullets.filter(Boolean).length, 0) : 0), 0)

describe('importing a PDF resume', () => {
  for (const id of Object.keys(samples)) {
    it(`recovers the ${id} sample`, async () => {
      const data = samples[id]
      const doc: ResumeDoc = { format: 'resume-builder', version: 1, template: id, font: null, data }
      const r = await runTectonic(paths, { source: renderResume(doc), workDir: mkdtempSync(join(tmpdir(), `rb-import-${id}-`)) })
      expect(r.status).toBe('ok')
      const { raw, text } = await pdfText((r as { pdf: Uint8Array }).pdf)
      // The PDF reads cleanly for applicant tracking systems: no warnings on a good resume.
      expect(analyzeAtsText(raw).checks.map((c) => `${c.level}: ${c.title}`)).toEqual([])
      const parsed = parseResumeText(text)
      // A faithful parse passes the drift check that guards AI cleanup.
      const drift = importDrift(text, parsed)
      expect(drift.ok, JSON.stringify(drift).slice(0, 300)).toBe(true)
      expect(parsed.basics.name.toLowerCase()).toBe(data.basics.name.toLowerCase())
      expect(parsed.basics.email).toBe(data.basics.email)
      // Every section comes back (Sidebar reads its side column first, so order may differ).
      expect(parsed.sections.length).toBe(data.sections.length)
      const exp = parsed.sections.find((s) => s.kind === 'entries' && /experience|appointments/i.test(s.title))
      const origExp = data.sections.find((s) => /experience|appointments/i.test(s.title))
      if (exp?.kind === 'entries' && origExp?.kind === 'entries') expect(exp.items.length).toBe(origExp.items.length)
      expect(bulletCount(parsed)).toBeGreaterThanOrEqual(Math.floor(bulletCount(data) * 0.8))
    }, 30000)
  }
})
