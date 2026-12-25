import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { runTectonic } from './helpers/tectonic'
import { renderers, renderResume, withTemplate } from '../src/shared/resume/templates'
import { samples } from '../src/shared/resume/samples'
import { importDrift, parseResumeText, pdfItemsText, pdfLinks, pdfResumeText, type PdfLink } from '../src/shared/resume/importer'
import { analyzeAtsText } from '../src/shared/resume/ats'
import type { Entry, ResumeData, ResumeDoc } from '../src/shared/resume/types'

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

/** Everything here wraps in one template or another: side headings, dates in a narrow column, long titles
 *  beside a date, a title with commas of its own, and skills that run over their line. */
const entry = (title: string, subtitle: string, date: string, location: string, ...bullets: string[]): Entry => ({ id: title, title, subtitle, date, location, url: '', urlLabel: '', bullets })
const wrapping: ResumeData = {
  basics: { name: 'Josephine Abernathy', headline: '', email: 'jo.abernathy@example.com', phone: '(555) 010-0199', location: 'Boise, ID', links: [] },
  sections: [
    {
      id: 'a',
      kind: 'entries',
      title: 'Operations Experience',
      items: [
        entry('Strategy Intern, Mergers & Acquisitions', 'Fernhill Partners', 'September 2024 – Present', 'Boise, ID', 'Built the model that priced four plant purchases and cut the review from three weeks to six days', 'Wrote the weekly summary for the board'),
        entry('Plant Scheduler', 'Alder & Finch Packaging', 'June 2021 – August 2023', 'Nampa, ID', 'Planned 14 lines across two shifts')
      ]
    },
    { id: 'b', kind: 'entries', title: 'Leadership/Involvement', items: [entry('Treasurer', 'Society of Women Engineers', 'January 2023 – Present', '', 'Kept a budget of $40,000 for 200 members')] },
    { id: 'c', kind: 'entries', title: 'Education', items: [entry('Master of Science, Industrial Engineering and Operations Research', 'Larkspur Institute of Technology, Graduate School', 'Expected May 2027', 'Boise, ID', 'GPA: 3.8')] },
    {
      id: 'd',
      kind: 'skills',
      title: 'Skills',
      items: [
        { id: 'e', label: 'Software', value: 'SolidWorks, AutoCAD, FlexSim, Arena, Minitab, Power BI, Excel, Access, SAP S/4HANA, Smartsheet, Visio, MATLAB and Oracle Primavera P6' },
        { id: 'f', label: 'Programming Languages', value: 'Python, SQL, VBA' },
        { id: 'g', label: 'Languages', value: 'Spanish (fluent), French (basic)' }
      ]
    }
  ]
}

describe('importing a resume whose lines wrap', () => {
  const same = (t: string): string => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')
  const outline = (d: ResumeData): string[] =>
    d.sections
      .map((s) => [`# ${same(s.title)}`, ...(s.kind === 'entries' ? s.items.map((e) => [e.title, e.subtitle, e.date, e.location, ...e.bullets].map(same).join(' | ')) : s.kind === 'skills' ? s.items.map((r) => `${same(r.label)}: ${same(r.value)}`) : [])].join('\n'))
      .sort()
  for (const id of Object.keys(renderers)) {
    it(id, async () => {
      const doc = withTemplate({ format: 'resume-builder', version: 1, template: id, font: null, data: wrapping }, id)
      const r = await runTectonic(paths, { source: renderResume(doc), workDir: mkdtempSync(join(tmpdir(), `rb-wrap-${id}-`)) })
      const parsed = parseResumeText((await pdfText((r as { pdf: Uint8Array }).pdf)).text)
      expect(parsed.basics).toMatchObject({ name: expect.stringMatching(/^josephine abernathy$/i), email: 'jo.abernathy@example.com', phone: '(555) 010-0199' })
      expect(outline(parsed)).toEqual(outline(wrapping))
    }, 30000)
  }
})
