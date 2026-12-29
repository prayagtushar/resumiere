import { describe, expect, it } from 'vitest'
import { mkdtempSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { runTectonic, type TectonicPaths } from './helpers/tectonic'
import { renderers, renderResume } from '../src/shared/resume/templates'
import { newLetter, renderLetter } from '../src/shared/resume/letter'
import { samples } from '../src/shared/resume/samples'
import type { Entry, ResumeData } from '../src/shared/resume/types'
import { cases } from './helpers/edgeCases'
import { BUNDLED_FONTS } from '../src/shared/resume/fonts'
import { analyzeAtsText } from '../src/shared/resume/ats'
import { pdfItemsText } from '../src/shared/resume/importer'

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
  // Every script and emoji must render: through the macOS fallback font or the
  // bundled emoji font when the template font lacks the glyph.
  for (const m of log.matchAll(/Missing character: There is no .*?\(U\+([0-9A-F]+)\)/g)) add(`missing glyph U+${m[1]}`)
  for (const d of r.diagnostics) if (d.severity === 'error') add(`error: ${d.message}`)
  // ATS warnings fire only on real problems. The one expected here is true:
  // a 55-character email cannot fit on one line of the sidebar's narrow column.
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const pdf = await getDocument({ data: r.pdf }).promise
  let text = ''
  for (let i = 1; i <= pdf.numPages; i++) text += pdfItemsText((await (await pdf.getPage(i)).getTextContent()).items) + '\n'
  const expected = template === 'sidebar' && name === 'very long values' ? 'Your email is split across two lines' : null
  for (const c of analyzeAtsText(text).checks) if (c.level === 'warning' && c.title !== expected) add(`ATS warning: ${c.title}`)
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
        const letter = { ...newLetter('For the C# Developer job at Acme & Co 株式会社, 100% & more_or_less #1 {x} ~ ^ \\ $5\n[Another line]\n*and one more\n\n- [A gap]'), to: 'Ms. Ωmega\n[Company]\n[Street address]' }
        const doc = { format: 'resume-builder', version: 1, template, font: null, data, letter } as const
        // A recipient in a script the resume does not use still needs the fallback font.
        const source = renderLetter(doc)
        const r = await runTectonic(paths, { source, workDir: mkdtempSync(join(tmpdir(), `letter-${template}-`)) })
        expect(r.status, JSON.stringify(r.status === 'error' ? r.diagnostics : '')).toBe('ok')
      }
    }, 120_000)
  }
})

/** Section headings or entry titles left alone at the foot of a page, with their content on the next. */
async function strandedHeadings(pdf: Uint8Array, sections: string[], entries: string[]): Promise<string[]> {
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const doc = await getDocument({ data: pdf }).promise
  const norm = (t: string): string => t.trim().toUpperCase()
  const heads = new Set(sections.map(norm))
  const titles = new Set([...heads, ...entries.map(norm)])
  const pages: { str: string; x: number; y: number }[][] = []
  for (let p = 1; p <= doc.numPages; p++)
    pages.push(
      ((await (await doc.getPage(p)).getTextContent()).items as { str: string; transform: number[] }[])
        .filter((i) => i.str.trim())
        .map((i) => ({ str: i.str.trim(), x: i.transform[4], y: i.transform[5] }))
    )
  const out: string[] = []
  pages.slice(0, -1).forEach((items, p) => {
    for (const h of items.filter((i) => titles.has(norm(i.str)))) {
      const column = (i: { x: number }): boolean => Math.abs(i.x - h.x) < 150
      // Anything set below it, in the same column, counts as its content.
      if (items.some((i) => i !== h && i.y < h.y - 2 && column(i))) continue
      // A complete one-line entry may end a page; a stranded one continues on the next.
      const next = pages[p + 1].filter(column).sort((a, b) => b.y - a.y || a.x - b.x)[0]
      if (heads.has(norm(h.str)) || (next && !titles.has(norm(next.str)))) out.push(`"${h.str}" ends page ${p + 1}`)
    }
  })
  return out
}

describe('no section heading or entry title is stranded at the foot of a page', () => {
  for (const template of Object.keys(renderers)) {
    it(template, async () => {
      const problems = await Promise.all(
        Object.entries(samples).map(async ([name, data]) => {
          const source = renderResume({ format: 'resume-builder', version: 1, template, font: null, page: { paper: 'letter', fit: 0 }, data })
          const r = await runTectonic(paths, { source, workDir: mkdtempSync(join(tmpdir(), `strand-${template}-`)) })
          if (r.status !== 'ok') return [`${name}: does not compile`]
          const entries = data.sections.flatMap((s) => (s.kind === 'entries' ? s.items.map((e) => e.title) : []))
          return (await strandedHeadings(r.pdf, data.sections.map((s) => s.title), entries)).map((m) => `${name}: ${m}`)
        })
      )
      expect(problems.flat()).toEqual([])
    }, 180_000)
  }
})

describe('every bundled font works in every template', () => {
  for (const template of Object.keys(renderers)) {
    it(template, async () => {
      const data = structuredClone(samples[template])
      data.basics.location = 'São Paulo · Zürich · Ångström – “50%” €'
      const problems = await Promise.all(
        BUNDLED_FONTS.map(async (f) => {
          const source = renderResume({ format: 'resume-builder', version: 1, template, font: { family: f.family, source: 'bundled', files: f.files }, page: { paper: 'a4', fit: 0 }, data })
          const r = await runTectonic(paths, { source, workDir: mkdtempSync(join(tmpdir(), `font-${template}-`)) })
          if (r.status !== 'ok') return [`${f.family}: does not compile`]
          const log = r.diagnostics.map((d) => d.message).join('\n')
          return [
            ...[...log.matchAll(/Missing character: There is no .*?\(U\+([0-9A-F]+)\)/g)].map((m) => `${f.family}: missing U+${m[1]}`),
            ...[...log.matchAll(/Overfull \\hbox \(([\d.]+)pt too wide\)/g)].filter((m) => Number(m[1]) > 6).map((m) => `${f.family}: overflows by ${m[1]}pt`)
          ]
        })
      )
      expect(problems.flat()).toEqual([])
    }, 300_000)
  }
})

/** What stands on each line of the first page: the words, and from where to where. */
async function linesIn(template: string, data: ResumeData): Promise<{ text: string; from: number; to: number }[][]> {
  const r = await runTectonic(paths, { source: renderResume({ format: 'resume-builder', version: 1, template, font: null, data }), workDir: mkdtempSync(join(tmpdir(), `lines-${template}-`)) })
  if (r.status !== 'ok') throw new Error(JSON.stringify(r))
  const { getDocument } = await import('pdfjs-dist/legacy/build/pdf.mjs')
  const page = await (await getDocument({ data: r.pdf }).promise).getPage(1)
  // As other readers get it: pdf.js would mend what isn't plain letters.
  const { items } = await page.getTextContent({ disableNormalization: true })
  const rows = new Map<number, { text: string; from: number; to: number }[]>()
  for (const i of items) {
    if (!('str' in i) || !i.str.trim()) continue
    const y = Math.round(i.transform[5])
    rows.set(y, [...(rows.get(y) ?? []), { text: i.str, from: i.transform[4], to: i.transform[4] + i.width }])
  }
  return [...rows].sort((a, b) => b[0] - a[0]).map(([, row]) => row.sort((a, b) => a.from - b.from))
}

describe('the PDF says what the form says', () => {
  const entry = (over: Partial<Entry>): Entry => ({ id: Math.random().toString(36), title: '', subtitle: '', date: '', location: '', url: '', urlLabel: '', bullets: [], ...over })
  const data: ResumeData = {
    basics: { name: 'Dana Whitfield', headline: 'Office Manager', email: 'dana@mail.example', phone: '', location: 'Reno, NV', links: [] },
    sections: [
      { id: 'a', kind: 'text', title: 'Availability', body: 'Nights and weekends\nOwn car\nForklift license until 2029' },
      { id: 'p', kind: 'entries', title: 'Projects', items: [entry({ title: 'Tidemark', subtitle: 'React, Node.js', date: '2022', url: 'https://tide.example', bullets: ['Built it'] }), entry({ title: 'Harborlight', subtitle: 'React, Node.js', date: '2021', bullets: ['Built that'] })] },
      { id: 'w', kind: 'entries', title: 'Experience', items: [entry({ title: 'Engineer', subtitle: 'Alder & Finch', date: 'Mar 2020 – Present', bullets: ['Led a team of 4', 'Environment: Java, Spring', 'Result: 40% fewer errors'] })] },
      { id: 's', kind: 'skills', title: 'Skills', items: [{ id: '1', label: 'Tools:', value: 'Git' }, { id: '2', label: 'Languages/Frameworks', value: 'TypeScript' }, { id: '3', label: 'Telecommunications', value: 'VoIP' }] }
    ]
  }
  it.each(Object.keys(renderers))('%s', async (template) => {
    const lines = await linesIn(template, data)
    const text = lines.map((l) => l.map((x) => x.text).join(' '))
    const at = (words: string): number => text.findIndex((t) => t.includes(words))
    // Sidebar and Two Column have other things beside them.
    for (const l of ['Nights and weekends', 'Own car', 'Forklift license until 2029']) expect([l, lines.some((row) => row.some((x) => x.text.trim() === l)) || text.includes(l)]).toEqual([l, true])
    expect(text.join('\n')).toContain('Office Manager')
    expect(text.join('\n')).not.toMatch(/Tools: ?:/)
    // Nothing on top of anything else.
    for (const row of lines) for (const [i, x] of row.entries()) expect([template, x.text, i ? x.from - row[i - 1].to > -1 : true]).toEqual([template, x.text, true])
    // What a project is made with stays beside its name, and the bullets in their order.
    expect(text.filter((t) => t.includes('React, Node.js'))).toHaveLength(2)
    expect(at('Led a team')).toBeLessThan(at('Environment'))
    expect(at('Environment')).toBeLessThan(at('Result'))
    // A date is on the line of its title.
    expect(text[at('Tidemark')]).toMatch(/2022|tide\.example/)
    if (template === 'timeline') expect(text[at('Tidemark')]).toContain('2022')
  }, 60_000)
})
