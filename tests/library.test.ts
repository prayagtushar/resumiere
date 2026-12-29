import { describe, expect, it } from 'vitest'
import { addFromLibrary, bulletLibrary, entryLibrary, itemLibrary } from '../src/shared/resume/library'
import { fileText, parseResume, resumeLosses } from '../src/shared/resume/parse'
import { sampleFor } from '../src/shared/resume/samples'
import type { Entry, ResumeDoc, Section } from '../src/shared/resume/types'

const doc = (entries: [string, string, string[], string[]?][]): ResumeDoc => ({
  format: 'resume-builder', version: 1, template: 'classic', font: null,
  data: { basics: { name: '', headline: '', email: '', phone: '', location: '', links: [] }, sections: [{ id: 's', kind: 'entries', title: 'Experience', items: entries.map(([title, subtitle, bullets, aside], i) => ({ id: `e${i}`, title, subtitle, date: '', location: '', url: '', urlLabel: '', bullets, ...(aside ? { aside } : {}) })) }] }
})

describe('bulletLibrary', () => {
  const here = { title: 'Engineer', subtitle: 'Acme', bullets: ['Cut latency 40%.'], aside: ['Set aside here'] }
  it('puts the same job first, merges repeats and skips what is already here', () => {
    const got = bulletLibrary(
      [
        { name: 'A', doc: doc([['Intern', 'Initech', ['Automated setup']], ['Engineer', 'ACME ', ['cut **latency** 40%', 'Led 4 people'], ['Set aside here', 'Wrote the runbook']]]) },
        { name: 'B', doc: doc([['Engineer', 'Acme', ['Led 4 people.', '', 'ab']]]) }
      ],
      here,
      doc([]).data.basics
    )
    expect(got.map((b) => [b.text, b.same, b.files])).toEqual([
      ['Led 4 people', true, ['A', 'B']],
      ['Wrote the runbook', true, ['A']],
      ['Automated setup', false, ['A']]
    ])
    expect(got[2].from).toBe('Intern, Initech')
  })
  it('goes by job title when there is no company', () => {
    const got = bulletLibrary([{ name: 'A', doc: doc([['QueueLens', '', ['1.2k stars']]]) }], { title: 'queuelens', subtitle: '', bullets: [] }, doc([]).data.basics)
    expect(got[0].same).toBe(true)
  })
})

describe('the bullets of somebody else in the same folder', () => {
  it('are not offered, not even from the same job', () => {
    const named = (name: string, email = ''): ResumeDoc => ((d) => ({ ...d, data: { ...d.data, basics: { ...d.data.basics, name, email } } }))(doc([['Engineer', 'Acme', [`Written by ${name || 'nobody'}`]]]))
    const files = ['Tom Raman', 'Priya K. Raman, RN', ''].map((name) => ({ name: name || 'New', doc: named(name) }))
    const from = (name: string, email = ''): string[] => bulletLibrary([...files, { name: 'Other name', doc: named('P. Nair', 'p@mail.example') }], { title: 'Engineer', subtitle: 'Acme', bullets: [] }, named(name, email).data.basics).map((b) => b.text)
    expect(from('Priya Raman')).toEqual(['Written by Priya K. Raman, RN', 'Written by nobody'])
    expect(from('Priya Raman', 'P@mail.example')).toContain('Written by P. Nair')
  })
})

describe('whole jobs from other resumes', () => {
  const job = (id: string, title: string, subtitle: string, bullets: string[] = ['Did it'], more: Partial<Entry> = {}): Entry => ({ id, title, subtitle, date: '2024', location: '', url: '', urlLabel: '', bullets, ...more })
  const mine = (sections: Section[], name = 'Priya Raman'): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: { basics: { name, headline: '', email: '', phone: '', location: '', links: [] }, sections } })
  const jobs = (items: Entry[], title = 'Experience', id = 's'): Section => ({ id, kind: 'entries', title, items })
  const [now, charge, staff] = [job('n', 'Nurse Manager', 'Cedar Clinic', ['Run a unit of 40', 'Hired 12']), job('c', 'Charge Nurse', 'Harbor Health'), job('d', 'Staff Nurse', 'Riverside Clinic')]
  it('are the ones this resume doesn’t have, however they are written', () => {
    const here = mine([jobs([charge, { ...staff, id: 'other', title: 'staff nurse ' }])])
    const files = [{ name: 'Main', doc: mine([jobs([now, { ...charge, title: 'Charge Nurse, ICU' }, staff], 'Work history')]) }]
    expect(entryLibrary(files, 'Experience', here).map((f) => f.entry.title)).toEqual(['Nurse Manager'])
    // Hidden here is still here.
    expect(entryLibrary(files, 'Experience', mine([jobs([{ ...now, hidden: true }, charge, staff])]))).toEqual([])
  })
  it('come with the most that was written about them, from any resume of the same person', () => {
    const here = mine([jobs([charge])])
    const files = [
      { name: 'Short', doc: mine([jobs([{ ...now, id: 'x', bullets: ['Run a unit of 40'] }])]) },
      { name: 'Main', doc: mine([jobs([now, charge, staff])]) },
      { name: 'Tom', doc: mine([jobs([job('t', 'Plumber', 'Raman & Sons')])], 'Tom Raman') }
    ]
    const found = entryLibrary(files, 'Experience', here)
    expect(found.map((f) => [f.entry.title, f.files, f.entry.bullets.length])).toEqual([['Nurse Manager', ['Short', 'Main'], 2], ['Staff Nurse', ['Main'], 1]])
  })
  it('go with sections of their kind', () => {
    const files = [{ name: 'Main', doc: mine([jobs([now]), jobs([job('b', 'BSc Nursing', 'Leeds')], 'Education', 'e'), jobs([job('v', 'Driver', 'Food bank')], 'Community', 'v')]) }]
    const titles = (t: string) => entryLibrary(files, t, mine([])).map((f) => f.entry.title)
    expect(titles('Employment')).toEqual(['Nurse Manager'])
    expect(titles('Education and training')).toEqual(['BSc Nursing'])
    expect(titles('Community')).toEqual(['Driver'])
    expect(titles('Awards')).toEqual([])
  })
  it('are put where they stand in the other one', () => {
    const files = [{ name: 'Main', doc: mine([jobs([now, charge, staff])]) }]
    const d = mine([jobs([charge])])
    const [first, last] = entryLibrary(files, 'Experience', d)
    addFromLibrary(d, 0, last)
    addFromLibrary(d, 0, first)
    expect((d.data.sections[0] as { items: Entry[] }).items.map((e) => e.title)).toEqual(['Nurse Manager', 'Charge Nurse', 'Staff Nurse'])
    expect((d.data.sections[0] as { items: Entry[] }).items[0]).toEqual(now)
  })
  it('take the place of an empty one, and are shown even if they were hidden there', () => {
    const d = mine([jobs([job('blank', '', '', [''], { date: '' })])])
    const [found] = entryLibrary([{ name: 'Main', doc: mine([jobs([{ ...now, hidden: true, aside: ['Later'] }])]) }], 'Experience', d)
    addFromLibrary(d, 0, found)
    expect((d.data.sections[0] as { items: Entry[] }).items).toEqual([{ ...now, aside: ['Later'] }])
  })
})

describe('single lines from other resumes', () => {
  const list = (title: string, texts: string[]): Section => ({ id: title, kind: 'list', title, items: texts.map((text, i) => ({ id: `${title}${i}`, text })) })
  const mine = (sections: Section[]): ResumeDoc => ({ ...doc([]), data: { basics: { name: 'Priya Raman', headline: '', email: '', phone: '', location: '', links: [] }, sections } })
  it('are those from the same section first, without the ones already here', () => {
    const files = [
      { name: 'Main', doc: mine([list('Awards', ['Nurse of the year 2025']), list('Licenses & Certifications', ['RN License', 'BLS (2026)', 'ACLS'])]) },
      { name: 'Old', doc: mine([list('Certifications', ['bls (2026).', ' '])]) }
    ]
    expect(itemLibrary(files, 'Certifications', mine([list('Certifications', ['RN license'])])).map((i) => [i.text, i.from, i.files, i.same])).toEqual([
      ['BLS (2026)', 'Licenses & Certifications', ['Main', 'Old'], true],
      ['ACLS', 'Licenses & Certifications', ['Main'], true],
      ['Nurse of the year 2025', 'Awards', ['Main'], false]
    ])
  })
})

describe('file version', () => {
  const plain: ResumeDoc = { format: 'resume-builder', version: 1, template: 'classic', font: null, data: sampleFor('classic') }
  it('stays 1 for a resume older versions of the app read whole', () => {
    expect(JSON.parse(fileText(plain)).version).toBe(1)
  })
  it('is 2 once something is hidden or set aside, so older versions refuse to overwrite it', () => {
    for (const change of [(d: ResumeDoc) => void (d.data.sections[0].hidden = true), (d: ResumeDoc) => d.data.sections.forEach((s) => s.kind === 'entries' && (s.items[0].aside = ['x'])), (d: ResumeDoc) => d.data.sections.forEach((s) => s.kind === 'entries' && (s.items[0].hidden = true))]) {
      const d = structuredClone(plain)
      change(d)
      const text = fileText(d)
      expect(JSON.parse(text).version).toBe(2)
      expect(parseResume(text, ['classic'])).toEqual(d)
      expect(resumeLosses(text, ['classic'])).toEqual([])
    }
    expect(resumeLosses(JSON.stringify({ ...plain, version: 3 }), ['classic'])[0]).toMatch(/newer version/)
  })
})
