import { describe, expect, it } from 'vitest'
import { resumeLosses } from '../src/shared/resume/parse'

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
    const whole = { ...base, data: { basics: { name: 'Ana' }, sections: [{ id: 'not a valid id!', kind: 'list', title: 'Awards', items: [{ text: 'a' }] }] }, job: { company: 'Acme', status: 'sent', sent: 'soon', notes: 'n'.repeat(9000), post: 'p'.repeat(50_000) } }
    expect(losses(whole)).toEqual([])
    expect(losses({ ...whole, job: { ...whole.job, post: 'p'.repeat(60_001) } }).join()).toMatch(/text longer than 60,000/)
    expect(losses({ ...whole, data: { basics: {}, sections: [{ kind: 'text', title: 't'.repeat(300), body: '' }] } }).join()).toMatch(/text longer than 200/)
    expect(losses({ ...whole, letter: { body: 'l'.repeat(60_001) } }).join()).toMatch(/cover letter/)
  })
})
