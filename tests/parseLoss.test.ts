import { describe, expect, it } from 'vitest'
import { parseResume, resumeLosses } from '../src/shared/resume/parse'
import type { ResumeDoc } from '../src/shared/resume/types'

const base = { format: 'resume-builder', version: 1, template: 'a', data: { basics: {}, sections: [] } }
const losses = (d: object): string[] => resumeLosses(JSON.stringify(d), ['a'])

describe('spotting resume content that saving would drop', () => {
  it('reports nothing for a clean file', () => {
    expect(losses(base)).toEqual([])
    expect(resumeLosses('nope', ['a'])).toEqual([])
  })

  it('reports newer versions, missing templates and unknown keys', () => {
    const l = losses({ ...base, version: 3, template: 'zz', extra: 1 })
    expect(l.join('|')).toMatch(/newer version/)
    expect(l.join('|')).toMatch(/zz/)
    expect(l.join('|')).toMatch(/extra/)
  })

  it('reports unknown sections, long text and long lists', () => {
    const l = losses({
      ...base,
      data: { basics: {}, sections: [{ kind: 'timeline' }, { kind: 'text', body: 'x'.repeat(6000) }, { kind: 'list', items: Array(201).fill({ text: 'a' }) }] }
    })
    expect(l).toHaveLength(3)
  })

  it('reports a long job post, notes and title, and says nothing about a file that comes back whole', () => {
    const whole = { ...base, data: { basics: { name: 'Ana' }, sections: [{ id: 'not a valid id!', kind: 'list', title: 'Awards', items: [{ text: 'a' }] }] }, job: { company: 'Acme', status: 'sent', sent: '2026-12-01', notes: 'n'.repeat(9000), post: 'p'.repeat(50_000) } }
    expect(losses(whole)).toEqual([])
    expect(losses({ ...whole, job: { ...whole.job, post: 'p'.repeat(60_001) } }).join()).toMatch(/text longer than 60,000/)
    expect(losses({ ...whole, data: { basics: {}, sections: [{ kind: 'text', title: 't'.repeat(300), body: '' }] } }).join()).toMatch(/text longer than 200/)
    expect(losses({ ...whole, letter: { body: 'l'.repeat(60_001) } }).join()).toMatch(/cover letter/)
  })

  it('reads what somebody wrote by hand: a list without its brackets, an item as plain text, a line as an item', () => {
    const by = (data: object): object => ({ ...base, data })
    const read = (d: object): ResumeDoc['data'] => parseResume(JSON.stringify(d), ['a'])!.data
    const file = by({
      basics: { name: 'Dana Whitlock', phone: 5550100, links: 'linkedin.com/in/dana' },
      sections: [
        { kind: 'entries', title: 'Experience', items: { title: 'Shift Lead', bullets: 'Ran a team of 12' } },
        { kind: 'entries', title: 'Education', items: [{ title: 'Diploma', bullets: [{ text: 'With honors' }, 'Second in class'] }, 'First aid course'] },
        { kind: 'skills', title: 'Skills', items: ['Excel', { label: 'Tools', value: 'Forklift' }] },
        { kind: 'list', title: 'Awards', items: ['Employee of the year'] }
      ]
    })
    expect(losses(file)).toEqual([])
    const { basics, sections } = read(file)
    expect([basics.phone, basics.links.map((l) => [l.label, l.url])]).toEqual(['5550100', [['', 'linkedin.com/in/dana']]])
    expect(sections.map((s) => s.kind !== 'text' && s.items.map((i) => ('bullets' in i ? [i.title, ...i.bullets] : 'text' in i ? i.text : [i.label, i.value])))).toEqual([
      [['Shift Lead', 'Ran a team of 12']],
      [['Diploma', 'With honors', 'Second in class'], ['First aid course']],
      [['', 'Excel'], ['Tools', 'Forklift']],
      ['Employee of the year']
    ])
  })

  it('names what it can’t read, and what it doesn’t know, wherever that is', () => {
    const said = (data: object, more: object = {}): string => losses({ ...base, data, ...more }).join('; ')
    const entry = (e: object): object => ({ basics: {}, sections: [{ kind: 'entries', items: [e] }] })
    expect(said(entry({ title: 'Shift Lead', employer: 'Harbor Point', gpa: 3.9 }))).toBe('parts it can’t read (employer, gpa)')
    expect(said(entry({ title: ['Shift Lead'] }))).toBe('parts it can’t read (title)')
    expect(said(entry({ title: 'Shift Lead', bullets: 5 }))).toBe('parts it can’t read (bullets)')
    expect(said(entry({ title: 'Shift Lead', bullets: [{ text: 'Ran a team', bold: true }] }))).toBe('parts it can’t read (bold)')
    expect(said(entry({ title: 'Shift Lead', hidden: 'yes' }))).toBe('parts it can’t read (hidden)')
    expect(said({ basics: { name: 'Dana', birthday: '1 May' }, summary: 'Ten years in shipping', sections: [{ kind: 'text', body: 'x', column: 'left' }] })).toBe('parts it can’t read (birthday, summary, column)')
    expect(said({ basics: {}, sections: [] }, { job: { company: 'Acme', status: 'rejected', sent: 'soon', interview: 'Friday' } })).toBe('parts it can’t read (status, sent, interview)')
    expect(said({ basics: {}, sections: [] }, { job: { salary: '50k' } })).toBe('parts it can’t read (salary)')
    expect(said({ basics: {}, sections: [] }, { page: { paper: 'legal', fit: 9 }, font: 'Georgia', accent: 'navy' })).toBe('parts it can’t read (paper, fit, font, accent)')
    // Nothing is lost with these.
    expect(said({ basics: {}, sections: [] }, { page: { paper: 'a4', fit: 0 }, font: { family: 'Lato', source: 'bundled', dir: 'lato', files: { regular: 'Lato-Regular.ttf' } }, accent: '#1a2b3c' })).toBe('')
    expect(said(entry({ title: 'Shift Lead', employer: '', tags: [], hidden: false, bullets: null, aside: [] }))).toBe('')
    expect(said({ basics: {}, sections: [] }, { job: null, letter: null, instructions: '  ' })).toBe('')
  })
})
