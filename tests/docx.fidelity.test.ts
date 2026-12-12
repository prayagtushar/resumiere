import { expect, it } from 'vitest'
import { execFileSync } from 'node:child_process'
import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { resumeToDocx } from '../src/renderer/src/lib/docx'
import { samples } from '../src/shared/resume/samples'
import { cases } from './helpers/edgeCases'
import { clean, visible } from '../src/shared/resume/templates/common'
import { prettyUrl } from '../src/shared/resume/tex'
import type { ResumeData } from '../src/shared/resume/types'
const words = (s: string): string[] => (s.normalize('NFKC').toLowerCase().match(/[\p{L}\p{N}]+/gu) ?? []).filter((w) => w.length > 1)
const stripMd = (s: string): string => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
function fields(raw: ResumeData) {
  const d = clean(raw); const out: { where: string; text: string }[] = []; const b = d.basics
  for (const k of ['name', 'headline', 'email', 'phone', 'location'] as const) out.push({ where: k, text: b[k] })
  for (const l of b.links) out.push({ where: 'link', text: prettyUrl(l.url) })
  for (const s of visible(d.sections)) {
    out.push({ where: 'section title', text: s.title })
    if (s.kind === 'text') out.push({ where: s.title, text: stripMd(s.body) })
    if (s.kind === 'entries') for (const e of s.items) {
      for (const k of ['title', 'subtitle', 'date', 'location'] as const) out.push({ where: `${s.title}.${k}`, text: e[k] })
      if (e.urlLabel) out.push({ where: `${s.title}.urlLabel`, text: e.urlLabel })
      for (const x of e.bullets) out.push({ where: `${s.title}.bullet`, text: stripMd(x) })
    }
    if (s.kind === 'skills') for (const r of s.items) out.push({ where: `${s.title}.skill`, text: `${r.label} ${r.value}` })
    if (s.kind === 'list') for (const r of s.items) out.push({ where: `${s.title}.item`, text: stripMd(r.text) })
  }
  return out
}
// Every field of every sample and edge case reaches the Word file, as text or a link.
it('Word export keeps every field', async () => {
  const all = { ...Object.fromEntries(Object.entries(samples).map(([k, v]) => [`sample ${k}`, v])), ...cases }
  const out: string[] = []
  for (const [name, data] of Object.entries(all)) {
    const file = join(mkdtempSync(join(tmpdir(), 'dx-')), 'r.docx')
    writeFileSync(file, await resumeToDocx(data))
    const xml = execFileSync('unzip', ['-p', file, 'word/document.xml']).toString('utf8')
    const rels = execFileSync('unzip', ['-p', file, 'word/_rels/document.xml.rels']).toString('utf8')
    const text = (xml.replace(/<\/w:p>/g, '\n').replace(/<[^>]+>/g, ' ').replace(/&apos;/g, "'").replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&') + ' ' + rels).normalize('NFKC').toLowerCase()
    const have = new Set(words(text))
    for (const f of fields(data)) {
      const miss = words(f.text).filter((w) => !have.has(w) && w !== 'https')
      if (miss.length) out.push(`${name} | ${f.where}: missing ${miss.slice(0, 5).join(' ')}`)
    }
  }
  expect(out).toEqual([])
})
