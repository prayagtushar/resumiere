import { describe, expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resumeToDocx } from '../src/renderer/src/lib/docx'
import { samples } from '../src/shared/resume/samples'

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
})
