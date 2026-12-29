import { describe, expect, it } from 'vitest'
import { contentChecks } from '../src/shared/resume/checks'
import { mixedDates, mixedStops, withDates, withStops } from '../src/shared/resume/alike'
import { samples } from '../src/shared/resume/samples'
import type { Entry, ResumeData, ResumeDoc, Section } from '../src/shared/resume/types'

let n = 0
const entry = (over: Partial<Entry>): Entry => ({ id: `e${n++}`, title: 'Nurse', subtitle: 'Clinic', date: '', location: '', url: '', urlLabel: '', bullets: [], ...over })
const data = (...items: Entry[]): ResumeData => ({ basics: { name: 'Ana', headline: '', email: '', phone: '', location: '', links: [] }, sections: [{ id: 'x', kind: 'entries', title: 'Experience', items }] })
const dated = (...dates: string[]): ResumeData => data(...dates.map((date) => entry({ date })))
const datesOf = (d: ResumeData): string[] => d.sections.flatMap((s) => (s.kind === 'entries' ? s.items.map((e) => e.date) : []))
const bulletsOf = (d: ResumeData): string[] => d.sections.flatMap((s) => (s.kind === 'entries' ? s.items.flatMap((e) => e.bullets) : []))
const doc = (d: ResumeData): ResumeDoc => ({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: d })
const check = (d: ResumeData, id: string) => contentChecks(doc(d)).find((c) => c.id === id)

describe('dates written in different ways', () => {
  it('sees months written differently', () => {
    expect(mixedDates(dated('March 2021 – Present', '07/2016 – 05/2018', 'May 2016'))).toEqual({ examples: ['07/2016', 'March 2021'], styles: ['number', 'full'] })
    expect(mixedDates(dated('June 2021', 'Sept. 2017 – June 2019'))).toEqual({ examples: ['June 2021', 'Sept. 2017'], styles: ['full', 'short'] })
    expect(mixedDates(dated('Jan 2021 – Mar 2022', '2019-04 – 2020-12'))?.styles).toEqual(['short', 'number'])
  })
  it('sees dashes written differently', () => {
    expect(mixedDates(dated('2019-2022', '2022 – Present'))).toEqual({ examples: ['2019-2022', '2022 – Present'], styles: [] })
    expect(mixedDates(dated('2015 to 2017', '2017 – 2019'))?.examples).toEqual(['2015 to 2017', '2017 – 2019'])
  })
  it('is fine with years beside months, May beside either, seasons and one-off dates', () => {
    for (const d of [
      dated('Mar 2021 – Present', '2016 – 2018', '2012'),
      dated('May 2021 – Mar 2022', 'May 2016'),
      dated('May 2021 – March 2022', 'May 2016'),
      dated('Summer 2018', 'June 2019 – Present', '2015'),
      dated('Expected May 2027', 'Aug 2024 – Present'),
      dated('', '2020'),
      dated('2010-11', 'Jun 2012 – Present'),
      dated('Mar 2021')
    ])
      expect(mixedDates(d), datesOf(d).join(' | ')).toBeNull()
  })
  it('finds nothing to say about the samples', () => {
    for (const [id, d] of Object.entries(samples)) expect([id, mixedDates(d), mixedStops(d)]).toEqual([id, null, null])
  })
  it('writes them all one way', () => {
    const d = dated('March 2021 – Present', '07/2016-05/2018', '2015-09 to 2016-06', 'Sept. 2014', "Jun '13 - Aug '13", 'Summer 2012', '2008 — 2011', 'June – August 2007', 'Expected May 2027')
    expect(datesOf(withDates(d, 'short'))).toEqual(['Mar 2021 – Present', 'Jul 2016 – May 2018', 'Sep 2015 – Jun 2016', 'Sep 2014', 'Jun 2013 – Aug 2013', 'Summer 2012', '2008 – 2011', 'Jun – Aug 2007', 'Expected May 2027'])
    expect(datesOf(withDates(d, 'full'))).toEqual(['March 2021 – Present', 'July 2016 – May 2018', 'September 2015 – June 2016', 'September 2014', 'June 2013 – August 2013', 'Summer 2012', '2008 – 2011', 'June – August 2007', 'Expected May 2027'])
    expect(datesOf(withDates(d, 'number'))).toEqual(['03/2021 – Present', '07/2016 – 05/2018', '09/2015 – 06/2016', '09/2014', '06/2013 – 08/2013', 'Summer 2012', '2008 – 2011', '06/2007 – 08/2007', 'Expected 05/2027'])
    for (const s of ['short', 'full', 'number'] as const) expect(mixedDates(withDates(d, s))).toBeNull()
  })
  it('takes 2010-11 for a school year, unless the date beside it is a month too', () => {
    expect(datesOf(withDates(dated('2010-11', '2010-11 to 2012-03', '2011-12 – 2012-13'), 'short'))).toEqual(['2010-11', 'Nov 2010 – Mar 2012', '2011-12 – 2012-13'])
  })
  it('keeps the months as they are when only the dashes differ', () => {
    expect(datesOf(withDates(dated('Mar 2019-Apr 2022', 'May 2022 – Present', '2015-2017'), null))).toEqual(['Mar 2019 – Apr 2022', 'May 2022 – Present', '2015 – 2017'])
  })
  it('leaves full dates and what it can’t read alone', () => {
    const odd = ['03/15/2021', '2021-03-15', 'Since childhood', 'Q3 2020 - Q1 2021', 'Fall/Winter 2019', '24/7', 'Marching season 2019', 'Class of 2020-21']
    expect(datesOf(withDates(dated(...odd), 'short'))).toEqual(['03/15/2021', '2021-03-15', 'Since childhood', 'Q3 2020 – Q1 2021', 'Fall/Winter 2019', '24/7', 'Marching season 2019', 'Class of 2020-21'])
  })
  it('is offered in the review, with the ways they use, the usual one first', () => {
    const c = check(dated('March 2021 – Present', '07/2016 – 05/2018'), 'dates')!
    expect(c.level).toBe('info')
    expect(c.fixes!.map((f) => f.label)).toEqual(['Like “03/2021”', 'Like “March 2021”', 'Like “Mar 2021”'])
    expect(datesOf(c.fixes![2].apply(dated('March 2021', '07/2016')))).toEqual(['Mar 2021', 'Jul 2016'])
    expect(check(dated('2019-2022', '2022 – Present'), 'dates')!.fixes!.map((f) => f.label)).toEqual(['Make them alike'])
  })
})

describe('bullets that end differently', () => {
  const five = (dots: number, all = 6): ResumeData => data(entry({ bullets: Array.from({ length: all }, (_, i) => `Led team ${i}${i < dots ? '.' : ''}`) }))
  it('sees the odd ones out, and takes the way of the others', () => {
    expect(mixedStops(five(1))).toMatchObject({ on: false, odd: 1 })
    expect(mixedStops(five(5))).toMatchObject({ on: true, odd: 1 })
    expect(mixedStops(five(0))).toBeNull()
    expect(mixedStops(five(6))).toBeNull()
    expect(mixedStops(five(1, 4))).toBeNull()
  })
  it('is fine with a bullet of two sentences, and with etc.', () => {
    const d = data(entry({ bullets: ['Led a team', 'Ran the desk', 'Cut waste by 5%', 'Sold pens, paper, etc.', 'Led the move to Leeds. It took three weeks.', 'Worked for Acme Inc.'] }))
    expect(mixedStops(d)).toBeNull()
    expect(bulletsOf(withStops(d, false))).toEqual(bulletsOf(d))
  })
  it('adds or takes away', () => {
    const d = data(entry({ bullets: ['Led a team.', 'Ran the desk', 'Asked: why not?', 'Cut waste by **a third**', 'Planned the move (2019)', '', 'Moved offices. Nobody noticed'] }))
    expect(bulletsOf(withStops(d, true))).toEqual(['Led a team.', 'Ran the desk.', 'Asked: why not?', 'Cut waste by **a third**.', 'Planned the move (2019).', '', 'Moved offices. Nobody noticed.'])
    expect(bulletsOf(withStops(d, false))).toEqual(['Led a team', 'Ran the desk', 'Asked: why not?', 'Cut waste by **a third**', 'Planned the move (2019)', '', 'Moved offices. Nobody noticed'])
  })
  it('leaves the facts under education and awards out of it', () => {
    const jobs = data(entry({ bullets: ['Led a team.', 'Ran the desk.', 'Cut waste by a third.', 'Moved the office.', 'Hired ten people.'] }))
    const d = { ...jobs, sections: [...jobs.sections, { id: 'y', kind: 'entries' as const, title: 'Education', items: [entry({ bullets: ['Minor in Music Technology'] })] }] }
    expect(mixedStops(d)).toBeNull()
    expect(withStops(d, true)).toEqual(d)
  })
  it('leaves lists with a name out of it', () => {
    const d = data(entry({ bullets: ['Led a team.', 'Ran the desk.', 'Cut waste by a third.', 'Moved the office.', 'Hired ten people.', '**Coursework:** Statistics, Negotiation', 'Tools: Excel, Tableau'] }))
    expect(mixedStops(d)).toBeNull()
    expect(bulletsOf(withStops(d, true))).toEqual(bulletsOf(d))
  })
  it('is offered in the review', () => {
    const c = check(five(1), 'stops')!
    expect(c).toMatchObject({ level: 'info', title: '1 bullet ends with a period, the other 5 don’t' })
    expect(bulletsOf(c.fixes![0].apply(five(1))).every((b) => !b.endsWith('.'))).toBe(true)
    expect(check(five(4), 'stops')!.title).toBe('2 bullets have no period at the end, the other 4 do')
  })
})

describe('lines employers don’t need', () => {
  const plus = (s: Section): ResumeData => ({ ...data(entry({ bullets: ['Led a team'] })), sections: [...data(entry({})).sections, s] })
  it('“References available on request”', () => {
    for (const s of [
      { id: 'r', kind: 'text', title: 'References', body: 'Available on request' },
      { id: 'r', kind: 'list', title: 'References', items: [{ id: 'l', text: 'References available upon request.' }] },
      { id: 'r', kind: 'text', title: '', body: 'References furnished upon request' }
    ] as Section[]) {
      const c = check(plus(s), 'references')!
      expect(c.level).toBe('info')
      expect(c.fixes![0].apply(plus(s)).sections.map((x) => x.id)).not.toContain('r')
    }
    // One line among others: only that one goes.
    const s: Section = { id: 'r', kind: 'list', title: 'Other', items: [{ id: 'a', text: 'Full UK driving licence' }, { id: 'b', text: 'References on request' }] }
    expect(check(plus(s), 'references')!.fixes![0].apply(plus(s)).sections.at(-1)).toEqual({ ...s, items: [{ id: 'a', text: 'Full UK driving licence' }] })
    for (const fine of [
      { id: 'r', kind: 'list', title: 'References', items: [{ id: 'l', text: 'Dana Whitfield, Head of Operations, 555 0100' }] },
      { id: 'r', kind: 'text', title: 'Summary', body: 'Handled reference requests for 40 staff.' }
    ] as Section[]) expect(check(plus(fine), 'references')).toBeUndefined()
  })
  it('personal details', () => {
    const line = (text: string): ResumeData => plus({ id: 'r', kind: 'list', title: 'Personal', items: [{ id: 'l', text }] })
    for (const t of ['Date of birth: 4 May 1990', 'DOB: 04/05/90', 'Marital status: single', 'Gender: female', 'Age: 34', 'Father’s Name: Ramesh Kumar', 'Name of Father: Ramesh Kumar', 'Blood group: O+', 'Permanent Address: 12/4, Temple Road, Madurai']) expect(check(line(t), 'personal'), t).toMatchObject({ level: 'info', at: ['r.bullet.0'] })
    for (const t of ['SSN: 123-45-6789', 'Social Security number 123-45-6789', 'National Insurance number: QQ 12 34 56 C', 'Passport No: Z1234567', 'Aadhaar No: 1234 5678 9012', 'PAN: ABCDE1234F']) expect(check(line(t), 'personal'), t).toMatchObject({ level: 'warning' })
    for (const t of ['Gender studies', 'Social Security Administration, clerk', 'Age groups 4 to 9', 'Managed ages 12 and up', 'Birth certificates issued: 400', 'Pan-India sales team of 12,000', 'Father’s day campaign for 40 stores']) expect(check(line(t), 'personal'), t).toBeUndefined()
  })
  it('takes all of them out with one press, and leaves the rest', () => {
    const items = ['Date of Birth: 14/08/1996', 'Languages Known: English, Hindi', 'Marital Status: Single', 'Hobbies: Chess'].map((text, i) => ({ id: `l${i}`, text }))
    const d = plus({ id: 'r', kind: 'list', title: 'Personal Details', items })
    const fix = check(d, 'personal')!.fixes![0]
    expect(fix).toMatchObject({ label: 'Take them out', done: 'Took 2 lines out.' })
    expect(fix.apply(d).sections.at(-1)).toMatchObject({ items: [{ text: 'Languages Known: English, Hindi' }, { text: 'Hobbies: Chess' }] })
    // Nothing else in it: the section goes too, and bullets are counted from the end.
    const text = plus({ id: 'r', kind: 'text', title: 'Personal', body: 'Age: 34\nGender: female' })
    expect(check(text, 'personal')!.fixes![0].apply(text).sections.map((s) => s.id)).not.toContain('r')
    const job = data(entry({ bullets: ['Age: 34', 'Led a team', 'Gender: female', 'Closed the books'] }))
    expect(bulletsOf(check(job, 'personal')!.fixes![0].apply(job))).toEqual(['Led a team', 'Closed the books'])
  })
  it('people named as references, whose text is kept', () => {
    const d = plus({ id: 'r', kind: 'list', title: 'References', items: [{ id: 'l', text: 'Dana Whitfield, Head of Operations, 404-555-0126' }] })
    expect(check(d, 'referees')).toMatchObject({ level: 'info', at: ['r.title'] })
    const after = check(d, 'referees')!.fixes![0].apply(d)
    expect(after.sections.at(-1)).toMatchObject({ id: 'r', hidden: true, items: [{ text: 'Dana Whitfield, Head of Operations, 404-555-0126' }] })
    expect(check(after, 'referees')).toBeUndefined()
    // "Available on request" has a hint of its own.
    expect(check(plus({ id: 'r', kind: 'text', title: 'References', body: 'Available on request.' }), 'referees')).toBeUndefined()
  })
  it('the declaration at the end', () => {
    const oath = 'I hereby declare that the information given above is true to the best of my knowledge.'
    const own = plus({ id: 'r', kind: 'text', title: 'Declaration', body: `${oath}\nPlace: Pune` })
    expect(check(own, 'declaration')).toMatchObject({ level: 'info', at: ['r.body'] })
    expect(check(own, 'declaration')!.fixes![0].apply(own).sections.map((s) => s.id)).not.toContain('r')
    const among = plus({ id: 'r', kind: 'list', title: 'Personal Details', items: [{ id: 'a', text: 'Hobbies: Chess' }, { id: 'b', text: `I do ${oath.slice(2)}` }] })
    expect(check(among, 'declaration')!.fixes![0].apply(among).sections.at(-1)).toMatchObject({ items: [{ text: 'Hobbies: Chess' }] })
    expect(check(plus({ id: 'r', kind: 'text', title: 'Summary', body: 'Declared 400 shipments at customs.' }), 'declaration')).toBeUndefined()
  })
})

it('leaves a date with a day in it alone when months become numbers', () => {
  const as = (date: string, style: 'number' | 'short'): string => datesOf(withDates(dated(date), style))[0]
  expect([as('15 March 2020 – June 2021', 'number'), as('15th March 2020', 'number'), as('15 March 2020', 'short')]).toEqual(['15 March 2020 – 06/2021', '15th March 2020', '15 Mar 2020'])
})
