import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resumeToDocx } from '../src/renderer/src/lib/docx'
import { samples } from '../src/shared/resume/samples'
import { parseResumeText } from '../src/shared/resume/importer'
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
