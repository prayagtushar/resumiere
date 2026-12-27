import { describe, expect, it } from 'vitest'
import { blankData } from '../src/shared/resume/blank'
import { allJobs } from '../src/shared/resume/ideas'
import { samples } from '../src/shared/resume/samples'
import { ended } from '../src/shared/resume/dates'
import { proseLines, putLine, ruled, slips, stillGoing, toPast, toProofread } from '../src/shared/resume/slips'
import type { Entry, ResumeData } from '../src/shared/resume/types'

const entry = (id: string, date: string, bullets: string[]): Entry => ({ id, title: 'Shift Lead', subtitle: 'Juniper Row', date, location: '', url: '', urlLabel: '', bullets })
const resume = (...items: Entry[]): ResumeData => ({ ...blankData(), sections: [{ id: 's', title: 'Experience', kind: 'entries', items }] })
const now = new Date(2026, 11, 26)

describe('mistakes there can be no doubt about', () => {
  it('puts them right', () => {
    expect(ruled('Trained the the new staff on a excellent system', true)).toBe('Trained the new staff on an excellent system')
    expect(ruled('Moved to to Leeds with an van', true)).toBe('Moved to Leeds with a van')
    expect(ruled('when i worked there, i’m sure', true)).toBe('When I worked there, I’m sure')
  })
  it('knows what sounds like a vowel', () => {
    for (const right of ['a user', 'a unique case', 'a European client', 'a one-time deal', 'an hour', 'an honest answer', 'an uninsured car', 'a U-turn', 'an MBA', 'a SQL query', 'an SQL query', 'a historic site', 'an historic site', 'Grade A eggs'])
      expect(ruled(`Took ${right}`, true)).toBe(`Took ${right}`)
  })
  it('leaves alone what is meant that way', () => {
    for (const right of ['iOS apps for shops', 'npm packages', 'He had had enough', 'Offices in New York New York', 'Tools, i.e. hammers']) expect(ruled(right, true)).toBe(right)
    expect(ruled('cooked meals', false)).toBe('cooked meals')
  })
  it('finds nothing in the samples and in the ideas', () => {
    for (const d of Object.values(samples)) expect([...slips(proseLines(d, now)), ...stillGoing(proseLines(d, now))]).toEqual([])
    for (const j of allJobs()) {
      // With words in the gaps, as they are filled in.
      const text = j.bullets.map((b) => b.replace(/\[number\]/g, '12').replace(/\[percent\]/g, '15%').replace(/\[amount\]/g, '$400').replace(/(?:a |the )?\[[a-z]+\]/g, 'some of them'))
      expect(slips(proseLines(resume(entry('e', '2016 – 2019', text)), now)), j.name).toEqual([])
      expect(stillGoing(proseLines(resume(entry('e', '2016 – 2019', text)), now)), j.name).toEqual([])
    }
  })
})

describe('jobs that have ended', () => {
  it('tells by the dates', () => {
    for (const over of ['2016 – 2019', 'Jan 2023 - Mar 2026', '2019', 'June 2018 to May 2020', 'Summer 2017']) expect(ended(over, now), over).toBe(true)
    for (const open of ['2021 – Present', '2026', 'Since 2020', '2024 – 2028', '2022 –', '', '2020 to date']) expect(ended(open, now), open).toBe(false)
  })
  it('tells what was done in the past', () => {
    expect(toPast('Manage a team of 6 and train new hires')).toBe('Managed a team of 6 and trained new hires')
    expect(toPast('Provides care to 12 residents and assists with meals')).toBe('Provided care to 12 residents and assisted with meals')
    expect(toPast('**Oversee** a budget of $2M; negotiate contracts')).toBe('**Oversaw** a budget of $2M; negotiated contracts')
    expect(toPast('Work with teams to plan, build and ship features')).toBe('Worked with teams to plan, build and ship features')
    expect(toPast('Plan the menu and cook for 80 guests')).toBe('Planned the menu and cooked for 80 guests')
  })
  it('says nothing where it could be wrong', () => {
    for (const t of ['Led a team of 5', 'Lead engineer on the billing project', 'Support tickets solved: 30 a day', 'Design reviews for 3 teams', 'Help customers find and choose products', 'Manage budgets and schedule staff', 'Set up the stage', 'Staff of 12', 'Research on cells'])
      expect(toPast(t), t).toBeNull()
  })
  it('goes by the lines around it, and only in jobs that are over', () => {
    const lines = ['Answer phones and greet visitors', 'Manage the front desk']
    expect(stillGoing(proseLines(resume(entry('old', '2016 – 2019', lines)), now)).map((f) => f.now)).toEqual(['Answered phones and greeted visitors', 'Managed the front desk'])
    expect(stillGoing(proseLines(resume(entry('new', '2021 – Present', lines)), now))).toEqual([])
    expect(stillGoing(proseLines(resume(entry('old', '2016 – 2019', ['Answer phones'])), now))).toEqual([])
  })
})

describe('putting a line right', () => {
  const data = resume(entry('a', '2016 – 2019', ['Same line', 'Kept the the books', 'Same line']))
  it('goes to its field', () => {
    const [fix] = slips(proseLines(data, now))
    expect(fix).toMatchObject({ at: 'a.bullet.1', under: 'Shift Lead', now: 'Kept the books' })
    expect((putLine(data, fix).sections[0] as { items: Entry[] }).items[0].bullets).toEqual(['Same line', 'Kept the books', 'Same line'])
  })
  it('finds the line again when it has moved, and lets it be when it has changed', () => {
    const fix = { at: 'a.bullet.0', was: 'Kept the the books', now: 'Kept the books' }
    expect((putLine(data, fix).sections[0] as { items: Entry[] }).items[0].bullets[1]).toBe('Kept the books')
    expect(putLine(data, { ...fix, was: 'Something else' })).toEqual(data)
  })
  it('takes a proofreader’s word for the rest, and leaves lines with gaps for later', () => {
    const lines = proseLines(resume(entry('a', '2016 – 2019', ['Made sure guests was happy', 'Served [number] guests, all of them was happy', 'Kept the the books and there receipts'])), now)
    expect(toProofread(lines)).toEqual(['Made sure guests was happy', 'Kept the books and there receipts'])
    const proofs = new Map([['Made sure guests was happy', 'Made sure guests were happy'], ['Kept the books and there receipts', 'Kept the books and their receipts']])
    expect(slips(lines, proofs).map((f) => f.now)).toEqual(['Made sure guests were happy', 'Kept the books and their receipts'])
  })
})
