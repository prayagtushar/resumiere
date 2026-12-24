import { describe, expect, it } from 'vitest'
import { diffLines, diffResumes, wordDiff } from '../src/shared/resume/diff'
import { samples, sampleFor } from '../src/shared/resume/samples'
import type { ResumeDoc, Section } from '../src/shared/resume/types'

const base = (): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: structuredClone(sampleFor('classic')) })
const jobs = (d: ResumeDoc): Extract<Section, { kind: 'entries' }> => d.data.sections.find((s) => s.title === 'Experience') as Extract<Section, { kind: 'entries' }>

describe('wordDiff', () => {
  it('rebuilds both sides', () => {
    const [a, b] = ['Cut API latency 40% by caching', 'Cut p99 latency by 40% with caching']
    const d = wordDiff(a, b)
    expect(d.filter((p) => p.kind !== 'new').map((p) => p.text).join('')).toBe(a)
    expect(d.filter((p) => p.kind !== 'cut').map((p) => p.text).join('')).toBe(b)
    expect(d[0]).toEqual({ text: 'Cut ', kind: 'same' })
  })
  it('handles empty sides', () => {
    expect(wordDiff('', 'new')).toEqual([{ text: 'new', kind: 'new' }])
    expect(wordDiff('', '')).toEqual([])
  })
})

describe('diffResumes', () => {
  it('finds nothing between a resume and itself', () => {
    for (const k of Object.keys(samples)) {
      const d = { ...base(), data: sampleFor(k) }
      expect(diffResumes(d, structuredClone(d)), k).toEqual([])
    }
  })
  it('names each change where it happened', () => {
    const b = base()
    b.template = 'modern'
    b.data.basics.headline = 'Staff Engineer'
    const [first] = jobs(b).items
    const old = first.bullets[0]
    first.bullets[0] = old.replace('40%', '55%')
    first.bullets.push('Shipped a thing')
    first.date = '2021 – Present'
    const got = diffResumes(base(), b).map((c) => `${c.where} | ${c.what} | ${c.before === null ? '+' : c.after === null ? '-' : '~'}`)
    expect(got).toEqual([
      'Design | Template | ~',
      'Personal details | Headline | ~',
      'Experience › Senior Software Engineer | Dates | ~',
      'Experience › Senior Software Engineer | Bullet | ~',
      'Experience › Senior Software Engineer | Bullet | +'
    ])
  })
  it('matches entries and sections made separately, by what they say', () => {
    const b = base()
    let n = 0
    for (const s of b.data.sections) {
      s.id = `x${n++}`
      if (s.kind !== 'text') for (const i of s.items) i.id = `x${n++}`
    }
    expect(diffResumes(base(), b)).toEqual([])
  })
  it('reports removals and reordering', () => {
    const b = base()
    jobs(b).items.splice(2, 1)
    jobs(b).items[0].bullets.reverse()
    b.data.sections.push(b.data.sections.shift()!)
    const got = diffResumes(base(), b)
    expect(got.map((c) => c.what)).toEqual(['Order', 'Software Engineering Intern', 'Bullet order'])
    expect(got[1].after).toBeNull()
  })
})

describe('diffLines', () => {
  it('groups neighbouring lines and numbers them in the new text', () => {
    expect(diffLines('a\nb\nc\nd\ne', 'a\nB\nB2\nc\ne')).toEqual([
      { where: 'Line 2', what: '', before: 'b', after: 'B\nB2' },
      { where: 'Line 5', what: '', before: 'd', after: null }
    ])
    expect(diffLines('same', 'same')).toEqual([])
  })
})
