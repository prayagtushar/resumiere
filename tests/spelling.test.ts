import { describe, expect, it } from 'vitest'
import { ignoreList, meant, respell, spellTargets, typosIn, type SpellTarget } from '../src/shared/resume/spelling'
import { samples } from '../src/shared/resume/samples'

const doc = { format: 'resume-builder' as const, version: 1 as const, template: 'minimal', font: null, data: samples.minimal }

describe('spelling', () => {
  it('ignores tech terms and the resume’s own names', () => {
    const list = ignoreList(doc, ['Ledgerly'])
    for (const w of ['Kubernetes', 'PostgreSQL', 'Flink', 'Iceberg', 'Lindqvist', 'Bluepeak', 'Harborline', 'Ledgerly', 'js']) expect(list).toContain(w)
  })
  it('knows words of every trade that macOS takes for others', () => {
    const list = ignoreList(doc)
    for (const w of ['banksman', 'partie', 'telehandler', 'sonographer', 'upskilled', 'challan', 'sarees', 'weldments']) expect(list).toContain(w)
  })
  it('treats mid-sentence capitals as names but still checks the first word of a sentence', () => {
    const body = 'Managment of data. Advisor: Prof. A. Okafor, with Wei and Nakamura. Wrote Tidewater.'
    const list = ignoreList({ ...doc, data: { ...doc.data, sections: [{ id: 'x', kind: 'text', title: 'Profile', body }] } })
    for (const w of ['Okafor', 'Wei', 'Nakamura', 'Tidewater']) expect(list).toContain(w)
    for (const w of ['Managment', 'Advisor']) expect(list).not.toContain(w)
  })
  it('collects prose without markdown or URLs', () => {
    const t = spellTargets({ ...doc, data: { ...doc.data, sections: [{ id: 'x', kind: 'text', title: 'Profile', body: 'Built **fast** [tools](https://x.io) at https://example.org' }] } })
    expect(t.map((x) => x.text)).toEqual(['Data Platform Engineer', 'Profile', 'Built fast tools at '])
  })
  it('leaves addresses alone, written any way', () => {
    const text = (body: string): string => spellTargets({ ...doc, data: { ...doc.data, sections: [{ id: 'x', kind: 'text', title: 'Profile', body }] } }).at(-1)!.text
    expect(text('Ask ana.ruiz@example.com or see anaruiz.dev/work and my_file_name now.')).toBe('Ask  or see  and  now.')
    expect(text('Led the team.Then left. Used Node.js and ran it.')).toBe('Led the team.Then left. Used Node.js and ran it.')
  })
})

describe('what a typo should have been', () => {
  it('trusts macOS, except with the endings of verbs', () => {
    expect(meant('Recieved', 'Received')).toBe('Received')
    expect(meant('keeped', 'keeper')).toBe('kept')
    expect(meant('Selled', null)).toBe('Sold')
    expect(meant('cutted', 'cuttlebone')).toBe('cut')
    expect(meant('managging', 'manger')).toBeNull()
    expect(meant('frobnitz', null)).toBeNull()
  })
  it('knows job titles and headings', () => {
    for (const [typo, right] of [['Superviser', 'Supervisor'], ['Registerd', 'Registered'], ['Enginer', 'Engineer'], ['Cordinator', 'Coordinator'], ['Specialst', 'Specialist']]) expect(meant(typo, null, 'job')).toBe(right)
    expect(meant('Educaton', null, 'heading')).toBe('Education')
    // An educator is just as close.
    expect(meant('Educaton', null, 'job')).toBeNull()
  })
  const here = (title: string, headline = ''): SpellTarget[] =>
    spellTargets({ ...doc, data: { basics: { ...doc.data.basics, headline }, sections: [{ id: 's', kind: 'entries', title: 'Experience', items: [{ id: 'e', title, subtitle: 'Fernway', date: '', location: '', url: '', urlLabel: '', bullets: ['Kept **teh** books'] }] }] } })
  it('says where it is, and leaves names in titles alone', () => {
    const targets = here('Barista, Clovermill', 'Shift Superviser')
    expect(targets.map((t) => [t.at, t.title])).toEqual([['basics.headline', 'job'], ['s.title', 'heading'], ['e.title', 'job'], ['e.bullet.0', undefined]])
    const found = [
      { text: 0, start: 6, len: 10, word: 'Superviser', fix: null },
      { text: 2, start: 9, len: 10, word: 'Clovermill', fix: null },
      { text: 3, start: 5, len: 3, word: 'teh', fix: 'the' }
    ]
    expect(typosIn(found, targets).map((t) => [t.word, t.fix, t.target.at])).toEqual([['Superviser', 'Supervisor', 'basics.headline'], ['teh', 'the', 'e.bullet.0']])
    expect(typosIn([{ text: 1, start: 0, len: 8, word: 'Baristta', fix: null }], here('Baristta')).map((t) => t.fix)).toEqual(['Barista'])
  })
  it('spells the word right wherever it stands on its own', () => {
    expect(respell('**teh** books, teh desk and tehran', 'teh', 'the')).toBe('**the** books, the desk and tehran')
  })
})

it('spells a word right without breaking the address that has it too', () => {
  expect(respell('See the [managment guide](https://alder.example/managment) on managment, or https://alder.example/managment/a', 'managment', 'management')).toBe('See the [management guide](https://alder.example/managment) on management, or https://alder.example/managment/a')
})
