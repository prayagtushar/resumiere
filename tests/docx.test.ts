import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resumeToDocx } from '../src/renderer/src/lib/docx'
import { samples } from '../src/shared/resume/samples'
import { parseResumeText } from '../src/shared/resume/importer'
import type { PageSetup } from '../src/shared/resume/types'
import { cases } from './helpers/edgeCases'

function docxText(bytes: Uint8Array): { xml: string; text: string } {
  const file = join(mkdtempSync(join(tmpdir(), 'docx-')), 'r.docx')
  writeFileSync(file, bytes)
  const xml = execFileSync('unzip', ['-p', file, 'word/document.xml']).toString('utf8')
  const text = xml.replace(/<w:tab\/>/g, '\t').replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, '')
    .replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
  return { xml, text }
}

describe('Word export', () => {
  for (const id of Object.keys(samples)) {
    it(`${id}: contains the whole resume as real Word paragraphs`, async () => {
      const data = samples[id]
      const { xml, text } = docxText(await resumeToDocx(data))
      expect(text).toContain(data.basics.name)
      for (const s of data.sections) {
        expect(text).toContain(s.title.toUpperCase())
        if (s.kind === 'entries')
          for (const e of s.items) {
            expect(text).toContain(e.title)
            for (const b of e.bullets) expect(text).toContain(b.replace(/\*\*|\*|\[([^\]]+)\]\([^)]+\)/g, '$1').slice(0, 25))
          }
      }
      expect(text).not.toMatch(/\*\*/)
      expect(xml).toContain('<w:numPr>')
    })
  }

  it('makes **bold** and links real formatting', async () => {
    const data = structuredClone(samples.classic)
    data.sections = [{ id: 'x', kind: 'text', title: 'Summary', body: 'Led **forty** people, see [site](https://example.com)' }]
    const { xml } = docxText(await resumeToDocx(data))
    expect(xml).toMatch(/<w:b\/>[\s\S]*?forty/)
    expect(xml).toContain('<w:hyperlink')
  })

  it('keeps every field of a linked entry and leaves blanks out', async () => {
    const { text, xml } = docxText(await resumeToDocx(cases['every field filled']))
    for (const t of ['Porto', '2019 – 2024', 'northwind site', 'Braga', '2016 – 2019', 'contoso.example.com', 'Online', '2023', '2021']) expect(text).toContain(t)
    // Links and the email can be clicked in Word.
    expect(xml.match(/<w:hyperlink/g)?.length).toBeGreaterThanOrEqual(6)
    const sparse = docxText(await resumeToDocx(cases['sparse and blank fields'])).text
    expect(sparse).not.toMatch(/^: /m)
    expect(sparse).toContain('No label')
    expect(sparse).not.toContain('ONLY BLANK ITEMS')
    expect(sparse).not.toContain('EMPTY ENTRIES')
  })
})

/** Another part of the file, such as its properties or where its links go. */
function part(bytes: Uint8Array, name: string): string {
  const file = join(mkdtempSync(join(tmpdir(), 'docx-')), 'r.docx')
  writeFileSync(file, bytes)
  return execFileSync('unzip', ['-p', file, name]).toString('utf8')
}

describe('Word export, opened by someone else', () => {
  it('has links that work, typed the way the form suggests', async () => {
    const data = structuredClone(samples.classic)
    data.basics.links = ['linkedin.com/in/you', 'https://a.example/50% off', 'javascript:alert(1)', 'not an address'].map((url, i) => ({ id: String(i), label: '', url }))
    data.basics.email = 'sam@example.com'
    const rels = part(await resumeToDocx(data), 'word/_rels/document.xml.rels')
    expect(rels).toContain('Target="https://linkedin.com/in/you"')
    expect(rels).toContain('Target="mailto:sam@example.com"')
    expect(rels).toContain('Target="https://a.example/50%25%20off"')
    expect(rels).not.toMatch(/javascript|Target="linkedin/)
  })

  it('names the person, never this app or computer, and a font every computer has', async () => {
    const bytes = await resumeToDocx(samples.classic)
    const props = part(bytes, 'docProps/core.xml')
    expect(props).toContain(`<dc:creator>${samples.classic.basics.name}</dc:creator>`)
    expect(props).toContain(`<cp:lastModifiedBy>${samples.classic.basics.name}</cp:lastModifiedBy>`)
    expect(props).toContain(`<dc:title>${samples.classic.basics.name} – Resume</dc:title>`)
    expect(part(bytes, 'word/styles.xml')).toMatch(/w:ascii="Arial"[\s\S]*w:val="en-US"/)
    expect(part(await resumeToDocx(samples.classic, { paper: 'a4', fit: 0 }), 'word/styles.xml')).toContain('w:val="en-GB"')
  })

  it('stays a file Word will open, whatever was pasted in', async () => {
    const data = structuredClone(samples.classic)
    const junk = '\u0000\u0007\u000b\ufffe\uffff\ud83d'
    data.basics.name = `Sam ${junk}Rivera`
    data.basics.headline = `Cook${junk}`
    const bytes = await resumeToDocx(data)
    for (const name of ['word/document.xml', 'docProps/core.xml']) expect(part(bytes, name)).not.toMatch(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]|&#x?0;/)
    expect(docxText(bytes).text).toContain('Sam Rivera')
  })

  it('sets text closer when the PDF is one page, and not when it is two', async () => {
    const margin = async (pages?: number): Promise<number> => Number(docxText(await resumeToDocx(samples.compact, undefined, pages)).xml.match(/w:pgMar[^>]*w:top="(\d+)"/)![1])
    expect(await margin(1)).toBeLessThan(720)
    expect(await margin(2)).toBe(720)
    expect(await margin()).toBe(720)
  })

  it('takes the text size and the space of the PDF along', async () => {
    const look = async (page?: PageSetup, pages?: number): Promise<number[]> => {
      const bytes = await resumeToDocx(samples.classic, page, pages)
      return [part(bytes, 'word/styles.xml').match(/w:sz w:val="(\d+)"/)![1], docxText(bytes).xml.match(/w:pgMar[^>]*w:top="(\d+)"/)![1]].map(Number)
    }
    expect(await look()).toEqual([21, 720])
    expect(await look({ paper: 'letter', fit: -1, size: 'large' })).toEqual([23, 972])
    expect(await look({ paper: 'letter', fit: 3, size: 'small' })).toEqual([18, 396])
    // Closer again where that much space would take a page more than the PDF has.
    const [size, margin] = await look({ paper: 'letter', fit: -1, size: 'large' }, 1)
    expect(size).toBeGreaterThanOrEqual(21)
    expect(margin).toBeLessThan(972)
  })

  it('numbers the pages after the first when the PDF does', async () => {
    const bytes = await resumeToDocx(samples.classic, { paper: 'letter', fit: 0, numbers: true })
    const { xml } = docxText(bytes)
    expect(xml).toContain('<w:titlePg/>')
    const feet = ['word/footer1.xml', 'word/footer2.xml'].map((name) => part(bytes, name))
    expect(feet.filter((x) => /Jane Doe · /.test(x) && /PAGE/.test(x))).toHaveLength(1)
    expect(docxText(await resumeToDocx(samples.classic)).xml).not.toContain('w:footerReference')
  })

  it('keeps a date whole beside a long title', async () => {
    const data = structuredClone(samples.classic)
    data.sections = [
      {
        id: 'x',
        kind: 'entries',
        title: 'Experience',
        items: [{ id: 'e', title: 'Assistant Director of Undergraduate Admissions and International Student Recruitment', subtitle: 'Larkspur State University', date: 'September 2019 – December 2023', location: 'Reno, NV', url: '', urlLabel: '', bullets: ['Read 900 applications a year'] }]
      }
    ]
    // On a line of its own, still against the right margin.
    expect(docxText(await resumeToDocx(data)).xml).toMatch(/Recruitment<\/w:t>[\s\S]{0,120}<w:br\/><w:tab\/>[\s\S]{0,120}September 2019/)
  })
})

/** The text src-tauri/src/importer.rs (docx_text) hands the parser: one line per
 *  paragraph, tabs kept, list paragraphs marked with a bullet. */
function importedText(xml: string): string {
  const un = (t: string): string => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&')
  return [...xml.matchAll(/<w:p[ >][\s\S]*?<\/w:p>|<w:p\/>/g)]
    .map(([p]) => {
      const props = p.includes('</w:pPr>') ? p.split('</w:pPr>')[0] : ''
      const mark = /<w:numPr>|w:val="List(Bullet|Paragraph)/.test(props) ? '• ' : ''
      return mark + [...p.matchAll(/<w:t(?: [^>]*)?>([\s\S]*?)<\/w:t>|<w:tab\/>|<w:br\/>/g)].map((r) => (r[1] !== undefined ? un(r[1]) : r[0].includes('tab') ? '\t' : '\n')).join('').trimEnd()
    })
    .join('\n')
}

describe('a Word export imports back', () => {
  const bullets = (d: { sections: { kind: string; items?: unknown[] }[] }): number =>
    d.sections.reduce((n, s) => n + (s.kind === 'entries' ? (s.items as { bullets: string[] }[]).reduce((m, e) => m + e.bullets.filter(Boolean).length, 0) : 0), 0)
  for (const id of Object.keys(samples)) {
    it(id, async () => {
      const data = samples[id]
      const parsed = parseResumeText(importedText(docxText(await resumeToDocx(data)).xml), false)
      expect(parsed.basics.name).toBe(data.basics.name)
      expect(parsed.sections.length).toBe(data.sections.length)
      expect(bullets(parsed)).toBeGreaterThanOrEqual(Math.floor(bullets(data) * 0.8))
    })
  }
})

describe('the Word page', () => {
  const xml = async (paper?: 'letter' | 'a4'): Promise<string> => docxText(await resumeToDocx(samples.classic, paper && { paper, fit: 0 })).xml
  it('uses the paper of the resume, with dates at its right margin', async () => {
    for (const [paper, width] of [[undefined, 12240], ['letter', 12240], ['a4', 11906]] as const) {
      const x = await xml(paper)
      expect(x).toContain(`<w:pgSz w:w="${width}"`)
      expect(new Set([...x.matchAll(/<w:tab w:val="right" w:pos="(\d+)"/g)].map((m) => Number(m[1])))).toEqual(new Set([width - 2 * 864]))
    }
  })
  it('has real headings and no empty lines', async () => {
    const x = await xml()
    expect(x.match(/<w:pStyle w:val="Heading1"\/>/g)).toHaveLength(samples.classic.sections.length)
    expect([...x.matchAll(/<w:p>([^]*?)<\/w:p>/g)].filter((m) => !m[1].includes('<w:t'))).toEqual([])
  })
})

it('Word has stars where they were typed, and bold and italic where they were meant', async () => {
  const body = 'Got A*, A* and B at 5* schools, ***twice***, see [**my** site](https://a.example)'
  const { xml, text } = docxText(await resumeToDocx({ basics: { name: 'Ana', headline: '', email: '', phone: '', location: '', links: [] }, sections: [{ id: 's', kind: 'text', title: 'Summary', body }] }))
  expect(text).toContain('Got A*, A* and B at 5* schools, twice, see my site')
  const run = (word: string): string => [...xml.matchAll(/<w:r>.*?<\/w:r>/gs)].map((m) => m[0]).find((r) => r.includes(`>${word}<`))!
  expect(run('twice')).toMatch(/<w:b\/>.*<w:i\/>/s)
  expect(run('my')).toMatch(/Hyperlink.*<w:b\/>|<w:b\/>.*Hyperlink/s)
})
