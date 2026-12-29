import { describe, expect, it } from 'vitest'
import { ended, endsOf, goesOn, inMonths, moment, span, yearsMeant } from '../src/shared/resume/dates'

const now = new Date(2026, 11, 27)
const month = (year: number, m: number): number => year * 12 + m - 1

describe('dates, however they are written', () => {
  it.each([
    ['June 2019 – August 2021', [2019, 6], [2021, 8]],
    ['Jun. 2019 - Aug. 2021', [2019, 6], [2021, 8]],
    ['06/2019-08/2021', [2019, 6], [2021, 8]],
    ['06/19 – 08/21', [2019, 6], [2021, 8]],
    ['6/19-8/21', [2019, 6], [2021, 8]],
    ['06/15/2019 – 08/30/2021', [2019, 6], [2021, 8]],
    ['15/06/2019 – 30/08/2021', [2019, 6], [2021, 8]],
    ['June 15, 2019 – August 30, 2021', [2019, 6], [2021, 8]],
    ['15 June 2019 to 30 August 2021', [2019, 6], [2021, 8]],
    ['Jun ’19 – Aug ’21', [2019, 6], [2021, 8]],
    ['Jun-19 – Aug-21', [2019, 6], [2021, 8]],
    ['Jun-2019 to Aug-2021', [2019, 6], [2021, 8]],
    ['2019-06 to 2021-08', [2019, 6], [2021, 8]],
    ['2019-06-15 – 2021-08-30', [2019, 6], [2021, 8]],
    ['06.2019 – 08.2021', [2019, 6], [2021, 8]],
    ['June 2019 through August 2021', [2019, 6], [2021, 8]],
    ['From June 2019 to August 2021', [2019, 6], [2021, 8]],
    ['June 2019 – August 2021 (2 yrs 3 mos)', [2019, 6], [2021, 8]],
    ['June – August 2019', [2019, 6], [2019, 8]],
    ['Jun-Aug 2019', [2019, 6], [2019, 8]],
    ['Q1 2020 – Q3 2021', [2020, 1], [2021, 7]],
    ['Fall 2019 – Spring 2020', [2019, 9], [2020, 3]],
    ['2019 – 2021', [2019, 1], [2021, 1]],
    ['2019-2021', [2019, 1], [2021, 1]],
    ['2019/2020', [2019, 1], [2020, 1]],
    ['2019-20', [2019, 1], [2020, 1]],
    ['2010-11', [2010, 1], [2011, 1]],
    ['2019 – 21', [2019, 1], [2021, 1]],
    ['’19 – ’21', [2019, 1], [2021, 1]],
    ['June 2019 – Present', [2019, 6], [2026, 12]],
    ['06/19-Present', [2019, 6], [2026, 12]],
    ['June 2019 to date', [2019, 6], [2026, 12]],
    ['June 2019 – Till date', [2019, 6], [2026, 12]],
    ['Since June 2019', [2019, 6], [2026, 12]],
    ['June 2019 –', [2019, 6], [2026, 12]]
  ] as [string, [number, number], [number, number]][])('%s', (date, from, to) => {
    expect(span(date, now)).toEqual([month(...from), month(...to)])
  })

  it('a single date is no range', () => {
    for (const d of ['June 2019', '2019', '2019-06', '06-2019', 'Jun-2019', '06/15/2019', 'June 15, 2019', 'Spring 2020', 'Expected May 2027', '']) expect([d, endsOf(d)]).toEqual([d, null])
    expect(moment('Expected May 2027', now)).toBe(month(2027, 5))
    expect(moment('in progress', now)).toBeNull()
  })
  it('the two ends as they were written, for a form that asks for each', () => {
    expect(endsOf('June 2019 – Present')).toEqual(['June 2019', 'Present'])
    expect(endsOf('06/15/2019-08/30/2021')).toEqual(['06/15/2019', '08/30/2021'])
    expect(endsOf('2019-20')).toEqual(['2019', '2020'])
    expect(endsOf('Since 2019')).toEqual(['2019', 'Present'])
    expect(endsOf('Jan 2019 – Mar 2019, Jun 2020 – Aug 2020')).toBeNull()
  })
  it('what still goes on, and what is over', () => {
    for (const d of ['2021 – Present', 'June 2019 to date', 'Since 2022', '2019 –', '06/19 - current', 'June 2019 – Now', '2024 – ongoing']) expect([d, goesOn(d), ended(d, now)]).toEqual([d, true, false])
    for (const d of ['2016 – 2019', '06/19 – 08/21', 'From June 2019 to August 2021', '2019', '2019-20', 'Summer 2025', '2025 – 2026']) expect([d, goesOn(d), ended(d, now)]).toEqual([d, false, true])
    for (const d of ['2026', '2024 – 2027', 'May 2027', 'in progress']) expect([d, goesOn(d), ended(d, now)]).toEqual([d, false, false])
  })
  it('knows whether both ends say the month', () => {
    for (const d of ['June 2019 – August 2021', '06/19 – Present', 'June – August 2019', '06/15/2019 – 08/30/2021']) expect([d, inMonths(d)]).toEqual([d, true])
    for (const d of ['2019 – 2021', 'June 2019 – 2021', '2019', '2019 – Present']) expect([d, inMonths(d)]).toEqual([d, false])
  })
})

describe('a year that is said in words', () => {
  const at = new Date(2026, 11, 29)
  const meant = (t: string, day = at): number[] => yearsMeant(t, day)
  it('is one all the same', () => {
    for (const [t, y] of [['I trained 12 new hires last year', [2025]], ['This year we opened two stores', [2026]], ['I start next year', [2027]], ['It was two years ago', [2024]], ['A year ago', [2025]], ['10 years ago', [2016]], ['a couple of years back', [2024]], ['the year before last', [2024]], ['last summer', [2026]], ['Since March', [2026]], ['next May', [2027]], ['I finish by June', [2027, 2026]], ['last month', [2026]]] as [string, number[]][]) expect([t, meant(t)]).toEqual([t, y])
    // In January, last summer was the year before.
    const january = new Date(2027, 0, 5)
    for (const [t, y] of [['last summer', [2026]], ['last month', [2026]], ['in October', [2026]], ['last year', [2026]]] as [string, number[]][]) expect([t, meant(t, january)]).toEqual([t, y])
  })
  it('is none where the words say it already, or nothing about when', () => {
    for (const t of ['last summer 2019', 'in March 2020', 'since May 4, 2021', 'for 5 years', 'the last of 12', 'I may lead a team', 'Fall protection training', '']) expect([t, meant(t)]).toEqual([t, []])
  })
})

describe('dates without an end, however that is put', () => {
  const at = new Date(2026, 8, 10)
  it('go on, from where they start', () => {
    for (const [d, from] of [['June 2021 onwards', 'June 2021'], ['June 2021 onward', 'June 2021'], ['From 2021', '2021'], ['From March 2021', 'March 2021'], ['2021+', '2021'], ['Since March 2019 (part-time)', 'March 2019']])
      expect([d, goesOn(d), endsOf(d), ended(d, at)]).toEqual([d, true, [from, 'Present'], false])
    for (const d of ['2021 – date', 'Mar 2019 - till date']) expect([d, goesOn(d), span(d, at)?.[1], ended(d, at)]).toEqual([d, true, month(2026, 9), false])
    for (const d of ['From 2019 to 2021', 'from 2020 through 2022', 'Jan 2026 – Aug 2026']) expect([d, goesOn(d), ended(d, at)]).toEqual([d, false, true])
  })
  it('a contract until December isn’t over in September', () => {
    expect([ended('Jun 2026 – Dec 2026', at), ended('Jun 2026 – Dec 2026', new Date(2027, 0, 2)), ended('2019 – 2026', at)]).toEqual([false, true, true])
  })
})
