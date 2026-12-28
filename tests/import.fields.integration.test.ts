import { expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs'
import { runTectonic } from './helpers/tectonic'
import { renderers, renderResume } from '../src/shared/resume/templates'
import { parseResumeText, pdfLinks, pdfResumeText, type PdfLink } from '../src/shared/resume/importer'
import { samples } from '../src/shared/resume/samples'
import { filledIn } from '../src/shared/resume/ats'
import { cases } from './helpers/edgeCases'
const root = resolve(__dirname, '..')
const paths = { binary: join(root, 'src-tauri/binaries/tectonic-aarch64-apple-darwin'), cacheDir: join(root, 'resources/tex-cache') }
/**
 * Each entry's title, company, dates and place come back when a PDF made by any
 * template is imported. Inline layouts (Compact, Academic: "Title, Company" on one
 * line) stay ambiguous when a title holds commas, so the bar is a share, not all.
 */
it('importing a PDF from every template keeps entry fields apart', async () => {
  process.env.HOME = mkdtempSync(join(tmpdir(), 'h-'))
  let ok = 0, total = 0
  /** What ATS view would say a job site fails to fill in. */
  const gaps: string[] = []
  const out: string[] = []
  for (const id of Object.keys(renderers)) for (const [name, data] of [['every', cases['every field filled']], ...Object.entries(samples)] as const) {
    const r = await runTectonic(paths, { source: renderResume({ format: 'resume-builder', version: 1, template: id, font: null, data }), workDir: mkdtempSync(join(tmpdir(), 'i-')) })
    if (r.status !== 'ok') continue
    const doc = await getDocument({ data: r.pdf }).promise
    let text = ''
    const pages: unknown[][] = []
  const links: PdfLink[][] = []
    for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i)
    pages.push((await page.getTextContent()).items)
    links.push(pdfLinks(await page.getAnnotations()))
  }
    text = pdfResumeText(pages, links)
    const p = parseResumeText(text)
    if (name !== 'every') gaps.push(...filledIn(p, data).filter((f) => !f.ok).map((f) => `${id} | ${name} | ${f.label}: ${f.lines.map((l) => [l.main, l.sub, l.miss].filter(Boolean).join(' / ')).join(' ## ')}`))
    const flat = (t: string): string => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim()
    const got = p.sections.flatMap((s) => (s.kind === 'entries' ? s.items : []))
    for (const sec of data.sections) if (sec.kind === 'entries') for (const e of sec.items) {
      const keys = ['title', 'subtitle', 'date', 'location'] as const
      const agree = (g: (typeof got)[number]): number => keys.reduce((n, k) => n + (e[k].trim() && flat(g[k]) === flat(e[k]) ? 2 : e[k].trim() && flat(g[k]).includes(flat(e[k])) ? 1 : 0), 0)
      const match = [...got].sort((a, b) => agree(b) - agree(a))[0]
      for (const k of ['title', 'subtitle', 'date', 'location'] as const) {
        if (!e[k].trim()) continue
        total++
        if (match && flat(match[k]) === flat(e[k])) ok++
        else out.push(`${id} | ${name} | ${k} | want ${JSON.stringify(e[k])} got ${JSON.stringify(match?.[k] ?? 'NO ENTRY')}`)
      }
    }
  }
  expect(ok / total, out.slice(0, 20).join('\n')).toBeGreaterThan(0.9)
  expect(gaps).toEqual([])
}, 300000)
