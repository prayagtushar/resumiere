import { describe, expect, it } from 'vitest'
import { blankData } from '../src/shared/resume/blank'
import { matchJob } from '../src/shared/resume/jd'
import { fitFirst, putIn, written } from '../src/shared/resume/ownLines'
import type { Entry, ResumeData, ResumeDoc } from '../src/shared/resume/types'

const job = (id: string, title: string, bullets: string[], more: Partial<Entry> = {}): Entry => ({ id, title, subtitle: 'Cedar Clinic', date: '2019 – Present', location: '', url: '', urlLabel: '', bullets, ...more })
const data = (...items: Entry[]): ResumeData => ({ ...blankData(), sections: [{ id: 's', title: 'Experience', kind: 'entries', items }] })
const items = (d: ResumeData): Entry[] => (d.sections[0] as { items: Entry[] }).items
const file = (name: string, ...of: Entry[]): { name: string; doc: ResumeDoc } => ({ name, doc: { format: 'resume-builder', version: 1, template: 'classic', font: null, data: data(...of) } })
const text = (d: ResumeData): string => items(d).flatMap((e) => [e.title, ...e.bullets]).join('\n')

const POST = 'Office Manager\n\nRequirements\n- Payroll and invoicing in QuickBooks\n- Scheduling\n- Excel'
const DESK = 'Run the front desk, supplies and travel for a team of 25'
const PAY = 'Process invoices and payroll for 40 employees in QuickBooks'

describe('lines worth putting first', () => {
  it('names the one that shows more of the post than the line on top', () => {
    const d = data(job('a', 'Office Manager', [DESK, 'Cut supply costs by moving to two vendors', PAY]))
    const tips = fitFirst(d, POST)
    expect(tips).toHaveLength(1)
    expect(tips[0]).toMatchObject({ entry: 'a', where: 'Office Manager, Cedar Clinic', line: PAY, now: 'here', first: true })
    expect(tips[0].shows).toEqual(expect.arrayContaining(['payroll', 'invoicing', 'QuickBooks']))
    const next = putIn(d, tips[0])
    expect(items(next)[0].bullets).toEqual([PAY, DESK, 'Cut supply costs by moving to two vendors'])
    // Done, and nothing left to say.
    expect(fitFirst(next, POST)).toEqual([])
  })
  it('leaves a strong opening alone, and says nothing without a reason', () => {
    expect(fitFirst(data(job('a', 'Office Manager', ['Cut the time to pay invoices by 60% in one year', 'Do the scheduling and payroll'])), POST)).toEqual([])
    expect(fitFirst(data(job('a', 'Office Manager', [PAY, DESK])), POST)).toEqual([])
    expect(fitFirst(data(job('a', 'Office Manager', [DESK, 'Greeted visitors'])), POST)).toEqual([])
    expect(fitFirst(data(job('a', 'Office Manager', [DESK, PAY])), '')).toEqual([])
  })
  it('remembers what was set aside', () => {
    const d = data(job('a', 'Office Manager', [DESK], { aside: ['Watered the plants', PAY] }), job('b', 'Receptionist', ['Answered 80 calls a day']))
    const [tip, ...more] = fitFirst(d, POST)
    expect([tip.line, tip.now, more]).toEqual([PAY, 'aside', []])
    const [e] = items(putIn(d, tip))
    expect([e.bullets, e.aside]).toEqual([[PAY, DESK], ['Watered the plants']])
    // The last one leaves no empty list behind.
    const one = data(job('a', 'Office Manager', [DESK], { aside: [PAY] }))
    expect('aside' in items(putIn(one, { entry: 'a', line: PAY, first: true }))[0]).toBe(false)
  })
  it('looks past what is hidden, and past school', () => {
    expect(fitFirst(data(job('a', 'Office Manager', [DESK, PAY], { hidden: true })), POST)).toEqual([])
    expect(fitFirst({ ...blankData(), sections: [{ id: 's', title: 'Education', kind: 'entries', items: [job('a', 'BA', ['Dean’s list', PAY])] }] }, POST)).toEqual([])
  })
})

describe('lines already written', () => {
  const find = (d: ResumeData, files: { name: string; doc: ResumeDoc }[] = [], post = POST) => written(d, post, matchJob(post, text(d)).keywords, files)

  it('finds the ones that show what is missing, set aside or in another resume', () => {
    const d = data(job('a', 'Office Manager', [PAY, DESK], { aside: ['Watered the plants', 'Do the scheduling for 14 people'] }))
    const got = find(d, [file('Harbor Dental', job('x', 'Office Manager', ['Built the monthly report in Excel for three owners', PAY]))])
    expect(got.map((t) => [t.line, t.now, t.shows])).toEqual([
      ['Do the scheduling for 14 people', 'aside', ['scheduling']],
      ['Built the monthly report in Excel for three owners', { file: 'Harbor Dental' }, ['Excel']]
    ])
    // Below a strong opening, never in front of it.
    const next = putIn(putIn(d, got[0]), got[1])
    expect(items(next)[0]).toMatchObject({ bullets: [PAY, got[1].line, got[0].line, DESK], aside: ['Watered the plants'] })
    expect(find(next, [file('Harbor Dental', job('x', 'Office Manager', [PAY]))])).toEqual([])
  })
  it('takes the fewest that show the most, and none with a gap', () => {
    const d = data(job('a', 'Office Manager', [DESK], { aside: ['Do the scheduling', PAY, 'Kept the scheduling and the budget in Excel', 'Ran payroll for [number] people'] }))
    expect(find(d).map((t) => t.line)).toEqual([PAY, 'Kept the scheduling and the budget in Excel'])
  })
  it('swaps a line for the one that says it better, and never back again', () => {
    const plain = 'Process invoices and payroll for 40 employees'
    const d = data(job('a', 'Office Manager', [DESK, plain]))
    const [tip, ...more] = find(d, [file('Harbor Dental', job('x', 'Office Manager', [PAY]))])
    expect([tip.line, tip.instead, tip.first, more]).toEqual([PAY, plain, false, []])
    const next = putIn(d, tip)
    expect(items(next)[0]).toMatchObject({ bullets: [DESK, PAY], aside: [plain] })
    expect(find(next, [file('Harbor Dental', job('x', 'Office Manager', [PAY]))])).toEqual([])
    // Shows as much as it takes away: no better.
    const even = data(job('a', 'Office Manager', ['Process invoices for 40 employees in QuickBooks'], { aside: ['Process invoices for 40 employees in Excel'] }))
    expect(find(even)).toEqual([])
  })
  it('leaves what another job at that employer was about where it is', () => {
    const line = 'Kept the scheduling for six doctors'
    const mine = data(job('a', 'Receptionist', ['Answered 80 calls a day'], { date: '2016 – 2019' }))
    const from = (title: string, date: string, more: Partial<Entry> = {}): number => find(mine, [file('Harbor Dental', job('x', title, [line], { date, ...more }))]).length
    // Promoted since: this resume only has the first of the two.
    expect(from('Office Manager', '2019 – Present')).toBe(0)
    expect(from('Office Manager', '')).toBe(0)
    // One job, called something else or with other dates.
    expect([from('Front Desk Coordinator', '2016 – 2019'), from('Front Desk Coordinator', '2016 – Present'), from('Receptionist', '2015 – 2019')]).toEqual([1, 1, 1])
    // Written under both, it was about this one too.
    const both = [file('Harbor Dental', job('x', 'Office Manager', [line])), file('Maple Legal', job('y', 'Receptionist', [line]))]
    expect(find(mine, both).map((t) => t.line)).toEqual([line])
  })
  it('keeps two jobs at one employer apart', () => {
    const d = data(job('a', 'Office Manager', [DESK]), job('b', 'Receptionist', ['Answered 80 calls a day']))
    const got = find(d, [file('Harbor Dental', job('x', 'Receptionist', ['Kept the scheduling for six doctors']))])
    expect(got.map((t) => [t.entry, t.where])).toEqual([['b', 'Receptionist, Cedar Clinic']])
    // Another title for the only job there is still that job.
    expect(find(data(job('a', 'Office Manager', [DESK])), [file('Harbor Dental', job('x', 'Clinic Office Manager', ['Kept the scheduling for six doctors']))])).toHaveLength(1)
    expect(find(data(job('a', 'Office Manager', [DESK])), [file('Harbor Dental', job('x', 'Office Manager', ['Kept the scheduling for six doctors'], { subtitle: 'Maple Legal' }))])).toEqual([])
  })
})

it('never offers the lines of somebody else in the same folder', () => {
  const theirs = file('Ben', job('x', 'Office Manager', [PAY]))
  const mine = data(job('a', 'Office Manager', [DESK]))
  const named = (d: ResumeData, name: string): ResumeData => ({ ...d, basics: { ...d.basics, name } })
  const found = (me: string, them: string): number => written(named(mine, me), POST, matchJob(POST, text(mine)).keywords, [{ ...theirs, doc: { ...theirs.doc, data: named(theirs.doc.data, them) } }]).length
  expect([found('Dana Whitlock', 'Ben Okafor'), found('Dana Whitlock', 'Dana J. Whitlock'), found('', 'Ben Okafor')]).toEqual([0, 1, 1])
})
