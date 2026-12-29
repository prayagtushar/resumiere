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

describe('what only looks like a mistake', () => {
  const same = (...lines: string[]): void => { for (const t of lines) expect(ruled(t, true), t).toBe(t) }
  it('goes by the sound of a word, not by its letter', () => {
    same('Completed a Udemy course', 'By a unanimous vote', 'As an heir to the firm', 'With an éclair', 'Ran an hors d’oeuvres station', 'As a Utah native', 'Led a Ukrainian team', 'Took a urine sample')
    expect(['Paid an utility bill', 'Sold a umbrella', 'Joined an European firm', 'Took a hour'].map((t) => ruled(t, true))).toEqual(['Paid a utility bill', 'Sold an umbrella', 'Joined a European firm', 'Took an hour'])
  })
  it('knows words that are said twice, and what is counted with letters', () => {
    same('Grilled mahi mahi for 180 covers', 'Made win win deals', 'Taught cha cha classes', 'Advised on (i) share sales, (ii) leases', 'Types i and ii', 'Nights, i.e. 10 to 6, i.e weekends')
    expect(ruled('Worked in the the shop and managed managed it', true)).toBe('Worked in the shop and managed it')
    expect(ruled('When i was there i’d help, and so did i.', true)).toBe('When I was there I’d help, and so did I.')
  })
  it('leaves a line that goes on from the one before, the points of a list and names that start small', () => {
    same('de Vries, A. (2020)', 'van der Berg, J. (2020)')
    const about = (body: string): ResumeData => ({ ...blankData(), sections: [{ id: 't', title: 'Summary', kind: 'text', body }, ...resume(entry('a', '2016 – 2019', ['Led a team', 'Kept the books', 'Ran the yard'])).sections] })
    expect(slips(proseLines(about('Shift lead with eight years of\nexperience in cold stores and two\nforklift licenses.'), now))).toEqual([])
    expect(slips(proseLines(about('I bring:\n- five years of nights\n- fluent Spanish'), now))).toEqual([])
    expect(slips(proseLines(about('Shift lead for eight years.\nholds two licenses.'), now)).map((f) => f.now)).toEqual(['Holds two licenses.'])
  })
})

describe('the past, or nothing', () => {
  it('changes every verb of a line', () => {
    expect(
      ['Handle enquiries, orders and returns', 'Maintain records, files and reports', 'Provides care, support and supervision', 'Handle guest complaints and customer requests', 'Prepare and serve meals', 'Deliver parcels and collect signatures', 'Advise people who buy and sell homes', 'Advise landlords when they buy and sell flats'].map((t) => toPast(t))
    ).toEqual([
      'Handled enquiries, orders and returns', 'Maintained records, files and reports', 'Provided care, support and supervision', 'Handled guest complaints and customer requests', 'Prepared and served meals', 'Delivered parcels and collected signatures', 'Advised people who buy and sell homes', 'Advised landlords when they buy and sell flats'
    ])
  })
  it('says nothing where it would leave one out, or make a verb of a thing', () => {
    for (const t of ['Prepare sauces, chop vegetables and clean the kitchen', 'Assist customers in the fitting rooms and return clothes to the floor', 'Prepare the buffet, serve guests and clear tables', 'Provide support and help to residents', 'Test automation with Selenium', 'Care assistant at a home', 'Help desk support for 200 staff', 'Stock the dairy and produce sections', 'Care plans written for 24 residents', 'Test plans and test cases for 6 releases', 'Contact with 40 suppliers by phone'])
      expect([toPast(t), toPast(t, true)], t).toEqual([null, null])
  })
})
