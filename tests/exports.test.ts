import { describe, expect, it } from 'vitest'
import { fromJsonResume, toJsonResume, toMarkdown, toPlainText, unmark } from '../src/shared/resume/exports'
import { samples, sampleFor } from '../src/shared/resume/samples'
import { cases as edgeCases } from './helpers/edgeCases'
import type { ResumeData } from '../src/shared/resume/types'

/** Every word a reader would miss if it were gone. */
const facts = (d: ResumeData): string[] => [
  d.basics.name, d.basics.email, d.basics.phone,
  ...d.sections.flatMap((s) => (s.kind === 'text' ? [s.body] : s.kind === 'entries' ? s.items.flatMap((e) => [e.title, e.subtitle, ...e.bullets]) : s.kind === 'skills' ? s.items.flatMap((r) => [r.label, r.value]) : s.items.map((l) => l.text)))
].map(unmark).map((t) => t.trim()).filter(Boolean)

const flat = (t: string): string => t.replace(/\s+/g, ' ')

describe.each(Object.keys(samples))('%s sample', (k) => {
  const d = sampleFor(k)
  it('keeps every fact as plain text, with no marks left', () => {
    const out = toPlainText(d)
    for (const f of facts(d)) expect(flat(out)).toContain(flat(f))
    expect(out).not.toMatch(/\*\*|undefined|\]\(/)
    expect(out).not.toMatch(/\n{3}/)
  })
  it('keeps every fact as Markdown', () => {
    const out = unmark(toMarkdown(d))
    for (const f of facts(d)) expect(flat(out)).toContain(flat(f))
  })
  it('comes back from JSON Resume with every fact', () => {
    const back = fromJsonResume(JSON.stringify(toJsonResume(d)))!
    const got = flat(facts(back).join(' \n ')).toLowerCase()
    for (const f of facts(d).filter((x) => !x.includes(','))) expect(got).toContain(flat(f).toLowerCase())
  })
})

describe('odd input', () => {
  it('never prints undefined or throws', () => {
    for (const c of Object.values(edgeCases) as unknown[]) {
      const d = ((c as { data?: ResumeData }).data ?? c) as ResumeData
      if (!d?.basics) continue
      for (const out of [toPlainText(d), toMarkdown(d), JSON.stringify(toJsonResume(d))]) expect(out).not.toMatch(/undefined|NaN/)
    }
  })
  it('reads dates both ways', () => {
    const json = toJsonResume({ basics: { name: 'A', headline: '', email: '', phone: '', location: '', links: [] }, sections: [{ id: 'a', kind: 'entries', title: 'Work', items: [{ id: 'b', title: 'T', subtitle: 'C', date: 'Jan 2020 – Present', location: '', url: '', urlLabel: '', bullets: [] }] }] })
    expect((json.work as { startDate: string; endDate?: string }[])[0]).toMatchObject({ startDate: '2020-01' })
    expect((json.work as object[])[0]).not.toHaveProperty('endDate')
    const back = fromJsonResume(JSON.stringify(json))!
    expect(back.sections[0].kind === 'entries' && back.sections[0].items[0].date).toBe('Jan 2020 – Present')
  })
  it('refuses what is not a JSON Resume', () => {
    for (const t of ['', '[]', '{"a":1}', 'nope', 'null']) expect(fromJsonResume(t)).toBeNull()
  })
})
