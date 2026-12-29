import { describe, expect, it } from 'vitest'
import { changesFor, diffLines, diffResumes, wordDiff } from '../src/shared/resume/diff'
import { samples, sampleFor } from '../src/shared/resume/samples'
import { shownResume } from '../src/shared/resume/shown'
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

describe('taking one difference over', () => {
  const texts = (d: ResumeDoc) => diffResumes(base(), d)
  /** What is left to take after each one was taken, until nothing differs. */
  const takeAll = (a: ResumeDoc, b: ResumeDoc, step = 0): ResumeDoc => {
    let now = b
    for (let n = 0; n < 200; n++) {
      const left = diffResumes(shownResume(a), shownResume(now), undefined, a)
      const next = left[(n * step) % left.length]
      if (!next) return now
      const then = next.take!(now)
      // Another template can have columns to differ in.
      if (next.what !== 'Template') expect(diffResumes(shownResume(a), shownResume(then), undefined, a).length, `${next.where} ${next.what}`).toBeLessThan(left.length)
      now = then
    }
    throw new Error('never the same')
  }
  it('changes that one and nothing else', () => {
    const b = base()
    b.data.basics.headline = 'Staff Engineer'
    const old = jobs(b).items[0].bullets[1]
    jobs(b).items[0].bullets[1] = `${old} for our customers`
    jobs(b).items[0].bullets.splice(3, 1)
    const all = texts(b)
    expect(all).toHaveLength(3)
    const was = structuredClone(b)
    const then = all.find((c) => c.after === null)!.take!(b)
    expect(b).toEqual(was)
    expect(jobs(then).items[0].bullets).toHaveLength(jobs(base()).items[0].bullets.length)
    expect(jobs(then).items[0].bullets[3]).toBe(jobs(base()).items[0].bullets[3])
    expect(then.data.basics.headline).toBe('Staff Engineer')
    expect(texts(then)).toHaveLength(2)
  })
  it('puts what was deleted back where it was', () => {
    const b = base()
    const titles = b.data.sections.map((s) => s.title)
    b.data.sections.splice(2, 1)
    const [job] = jobs(b).items.splice(1, 1)
    const then = takeAll(base(), b)
    expect(then.data.sections.map((s) => s.title)).toEqual(titles)
    expect(jobs(then).items[1]).toEqual(job)
    expect(then).toEqual(base())
  })
  it('shows again what is only hidden, and takes back what is set aside', () => {
    const b = base()
    const list = b.data.sections.find((s) => s.kind === 'skills')!
    list.hidden = true
    jobs(b).items[1].hidden = true
    const e = jobs(b).items[0]
    e.aside = [e.bullets[0], 'Another one']
    e.bullets = e.bullets.slice(1)
    const then = takeAll(base(), b)
    expect(then.data.sections).toHaveLength(base().data.sections.length)
    expect(then.data.sections.some((s) => s.hidden)).toBe(false)
    expect(jobs(then).items.some((i) => i.hidden)).toBe(false)
    expect(jobs(then).items[0].aside).toEqual(['Another one'])
    expect(jobs(then).items[0].bullets).toEqual(jobs(base()).items[0].bullets)
  })
  it('brings bullets that were set aside along with their job', () => {
    const a = base()
    jobs(a).items[1].aside = ['Kept for later']
    const b = base()
    jobs(b).items.splice(1, 1)
    expect(jobs(takeAll(a, b)).items[1].aside).toEqual(['Kept for later'])
  })
  it('gets there from any resume to any other, whatever differs', () => {
    const keys = Object.keys(samples).slice(0, 6)
    for (const x of keys)
      for (const y of keys) {
        const a: ResumeDoc = { ...base(), template: x, accent: '224466', page: { paper: 'a4', fit: 1, numbers: true }, data: sampleFor(x), letter: { to: 'Dana Cole', greeting: 'Dear Ms. Cole,', body: 'One thing.\n\nAnother thing about work.\n\nThe end of it.', closing: 'Kind regards,' } }
        const b: ResumeDoc = { ...base(), template: y, page: { paper: 'letter', fit: 0, size: 'small' }, data: sampleFor(y), letter: { to: '', greeting: 'Dear Hiring Manager,', body: 'The end of it.\n\nSomething else entirely here.', closing: 'Sincerely,' } }
        // From the top, and here and there.
        const then = takeAll(a, takeAll(b, takeAll(a, b), 7), 5)
        const ids = [...then.data.sections, ...then.data.sections.flatMap((s) => (s.kind === 'text' ? [] : s.items as { id: string }[]))].map((i) => i.id)
        expect(new Set(ids).size, `${x} ${y}`).toBe(ids.length)
      }
  })
  it('takes a whole letter that only one of them has', () => {
    const letter = { to: '', greeting: 'Dear Ms. Cole,', body: 'One thing.\n\nAnother.', closing: 'Kind regards,' }
    const [gone] = diffResumes({ ...base(), letter }, base())
    expect([gone.where, gone.after]).toEqual(['Cover letter', null])
    expect(gone.take!(base()).letter).toEqual(letter)
    const [fresh] = diffResumes(base(), { ...base(), letter })
    expect(fresh.before).toBeNull()
    expect('letter' in fresh.take!({ ...base(), letter })).toBe(false)
    // One that was only started says nothing yet.
    expect(diffResumes(base(), { ...base(), letter: { to: '', greeting: 'Dear Hiring Manager,', body: '', closing: 'Sincerely,' } })).toEqual([])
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

describe('changesFor', () => {
  it('turns one text into the other, and touches nothing else', () => {
    const texts = ['', 'a', 'a\nb\nc\nd\ne', 'a\nB\nB2\nc\ne', 'x\na\nb\nc\nd\ne', 'a\nb\nc\nd\ne\nf\ng', 'c\nd', 'a\nb!\nc\nd!\ne', '\n\n', 'a\nb\nc\nd\ne\n']
    for (const a of texts)
      for (const b of texts) {
        const changes = changesFor(a, b)
        let [out, at] = ['', 0]
        for (const { from, to, insert } of changes) {
          expect(from, JSON.stringify([a, b])).toBeGreaterThanOrEqual(at)
          out += a.slice(at, from) + insert
          at = to
        }
        expect(out + a.slice(at), JSON.stringify([a, b])).toBe(b)
        if (a === b) expect(changes).toEqual([])
      }
    expect(changesFor('one\nLed 12 people\nthree', 'one\nLed 14 people\nthree')).toEqual([{ from: 9, to: 10, insert: '4' }])
  })
})
