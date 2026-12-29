import { describe, expect, it } from 'vitest'
import { clock, readDay, readTime } from '../src/shared/resume/when'

// A Saturday.
const now = new Date(2026, 11, 26, 20, 15)
const day = (text: string, dayFirst = false, past = false): string => readDay(text, dayFirst, past, now)

describe('a day as people type it', () => {
  it('takes numbers, names and both together', () => {
    for (const t of ['12/29', '12/29/26', '12/29/2026', '12-29-2026', '12.29', '12 29', '1229', '122926', '12292026', '2026-12-29', '2026/12/29', '20261229', 'Dec 29', 'dec29', 'Dec. 29', 'December 29th', 'December 29, 2026', "Dec 29 '26", '29 Dec', '29dec', '29 December 2026', '29th of December', 'the 29th of December, 2026', '29-Dec-2026', 'Tue, Dec 29', 'Tuesday 12/29', 'on Tuesday, December 29th', '29/12', '29th', 'the 29th']) expect(day(t), t).toBe('2026-12-29')
  })
  it('takes the day first where that is the custom', () => {
    expect([day('3/4/2027'), day('3/4/2027', true), day('0304', true), day('12/29', true), day('20122027', true)]).toEqual(['2027-03-04', '2027-04-03', '2027-04-03', '2026-12-29', '2027-12-20'])
  })
  it('counts from today', () => {
    expect(['today', 'Tomorrow', 'tmrw', 'day after tomorrow', 'in 3 days', 'in a week', 'in two weeks', '2 weeks', 'yesterday', '3 days ago'].map((t) => day(t))).toEqual(['2026-12-26', '2026-12-27', '2026-12-27', '2026-12-28', '2026-12-29', '2027-01-02', '2027-01-09', '2027-01-09', '2026-12-25', '2026-12-23'])
  })
  it('knows the days of the week', () => {
    expect(['Fri', 'friday', 'Tues', 'wednesday', 'thurs', 'Saturday', 'this Monday', 'next Friday', 'last friday'].map((t) => day(t))).toEqual(['2027-01-01', '2027-01-01', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-02', '2026-12-28', '2027-01-01', '2026-12-25'])
    // On a Monday, next Friday isn't the one four days on.
    const monday = new Date(2026, 11, 28)
    expect([readDay('friday', false, false, monday), readDay('next friday', false, false, monday), readDay('next sunday', true, false, monday)]).toEqual(['2027-01-01', '2027-01-08', '2027-01-10'])
  })
  it('means the next one without a year, one just gone, or the last there was', () => {
    expect([day('1/5'), day('12/20'), day('Mar 3'), day('29th')]).toEqual(['2027-01-05', '2026-12-20', '2027-03-03', '2026-12-29'])
    expect([day('1/5', false, true), day('12/20', false, true), day('12/29', false, true), day('Friday', false, true), day('29th', false, true)]).toEqual(['2026-01-05', '2026-12-20', '2025-12-29', '2026-12-25', '2026-11-29'])
  })
  it('is nothing until it says a day', () => {
    for (const t of ['', '1', '12', '29', '129', '12/', '12/29/', '12/29/2', '12/29/20', '12/29/202', '2026', '2026-12', '2026-1-', '13/13', '2/30', 'Dec', 'January 2027', 'Jan 2027', 'Dec 32', 'fr', 'frid', 'to', 'soon', 'in few days', '0 days', 'constructor', 'Feb 29 2027']) expect(day(t), t).toBe('')
  })
})

describe('an hour as people type it', () => {
  it('takes any way to write it', () => {
    for (const t of ['2:30', '2:30 PM', '2:30pm', '2.30 p.m.', '230p', '230', '0230', '14:30', '1430', '14h30', 'at 2:30', '2:30–3:15 pm', '2:30 to 3']) expect(readTime(t), t).toBe('14:30')
    for (const t of ['9', '9am', '9 a.m.', '9:00', '900', '09:00', "9 o'clock", '9-10', '9h']) expect(readTime(t), t).toBe('09:00')
  })
  it('stays within a working day where AM or PM is left out', () => {
    expect(['7', '8:15', '11', '12', '1', '6:45', '19', '0:30', '12am', '12pm', '6am', '8pm', 'noon', '12 noon'].map(readTime)).toEqual(['07:00', '08:15', '11:00', '12:00', '13:00', '18:45', '19:00', '00:30', '00:00', '12:00', '06:00', '20:00', '12:00', '12:00'])
  })
  it('takes the start of a time span, on the right side of noon', () => {
    for (const [said, is] of [['7-8 pm', '19:00'], ['7pm-8pm', '19:00'], ['9-10 AM', '09:00'], ['11-1 pm', '11:00'], ['11-12 pm', '11:00'], ['12-1 pm', '12:00'], ['10 to 2pm', '10:00'], ['7:30–8:15 p.m.', '19:30'], ['10–11', '10:00'], ['2-3', '14:00'], ['9 to 5', '09:00']]) expect(readTime(said), said).toBe(is)
  })
  it('is nothing until it says one', () => {
    for (const t of ['', '2:', '2:3', '25', '2:75', 'pm', 'later', '2:30 ET', '12345']) expect(readTime(t), t).toBe('')
  })
  it('is written as it is there', () => expect([clock('14:30'), clock('00:05'), clock('12:00'), clock('14:30', true), clock('')]).toEqual(['2:30 PM', '12:05 AM', '12:00 PM', '14:30', '']))
})
