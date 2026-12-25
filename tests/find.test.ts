import { describe, expect, it } from 'vitest'
import { findIn, replaceAll } from '../src/shared/resume/find'
import { sampleFor } from '../src/shared/resume/samples'

const found = (text: string, query: string): string[] => findIn(text, query).map(([a, b]) => text.slice(a, b))

describe('find', () => {
  it('passes over case, accents, curly quotes and long dashes', () => {
    expect(found('Résumé review: the resume of a RESUME.', 'resume')).toEqual(['Résumé', 'resume', 'RESUME'])
    expect(found('Dean’s List, 2019 – 2021', "dean's")).toEqual(['Dean’s'])
    expect(found('Dean’s List, 2019 – 2021', '2019 - 2021')).toEqual(['2019 – 2021'])
  })
  it('keeps its place after emoji and letters that grow in lower case', () => {
    expect(found('🚀 İstanbul team lead', 'team')).toEqual(['team'])
    expect(found('ﬁrst Straße, first', 'first')).toEqual(['first'])
  })
  it('finds nothing for nothing, and never the same letters twice', () => {
    expect(findIn('anything', '')).toEqual([])
    expect(findIn('anything', '  ')).toEqual([])
    expect(found('aaaa', 'aa')).toHaveLength(2)
  })
})

describe('replace all', () => {
  const data = {
    basics: { name: 'Robin Hale', headline: 'javascript developer', email: '', phone: '', location: '', links: [{ id: 'javascript', label: '', url: 'https://x.test/javascript' }] },
    sections: [
      { id: 's1', kind: 'entries' as const, title: 'JavaScript work', items: [{ id: 'e1', title: 'Dev', subtitle: '', date: '', location: '', url: '', urlLabel: '', bullets: ['Taught Javascript, wrote JavaScript'], aside: ['Old javascript bullet'] }] },
      { id: 's2', kind: 'skills' as const, title: 'Skills', items: [{ id: 'k1', label: 'Web', value: 'javascript, CSS' }] }
    ]
  }
  it('writes the words the same way everywhere the form shows them', () => {
    const { value, count } = replaceAll(data, 'javascript', 'JavaScript')
    const entry = value.sections[0].items[0] as { bullets: string[]; aside: string[] }
    expect(value.basics.headline).toBe('JavaScript developer')
    expect(entry.bullets).toEqual(['Taught JavaScript, wrote JavaScript'])
    expect((value.sections[1].items[0] as { value: string }).value).toBe('JavaScript, CSS')
    // What already read that way isn't counted.
    expect(count).toBe(4)
  })
  it('leaves an entry that is not in the resume as it is, and changes a section that is not', () => {
    const [work, skills] = data.sections
    const hidden = { ...data, sections: [{ ...work, items: [{ ...work.items[0], hidden: true }] }, { ...skills, hidden: true }] }
    const { value, count } = replaceAll(hidden, 'javascript', 'JS')
    expect(value.sections[0].items).toEqual(hidden.sections[0].items)
    expect((value.sections[1].items[0] as { value: string }).value).toBe('JS, CSS')
    expect(count).toBe(4)
  })
  it('leaves names of things and set-aside bullets alone', () => {
    const { value } = replaceAll(data, 'javascript', 'X')
    expect(value.basics.links[0].id).toBe('javascript')
    expect((value.sections[0].items[0] as { aside: string[] }).aside).toEqual(['Old javascript bullet'])
    expect(value.sections.map((s) => s.kind)).toEqual(['entries', 'skills'])
    expect(replaceAll(data, 'entries', 'X').count).toBe(0)
  })
  it('changes nothing when the words are not there', () => {
    const sample = sampleFor('classic')
    expect(replaceAll(sample, 'zzzz', 'y')).toEqual({ value: sample, count: 0 })
  })
})
