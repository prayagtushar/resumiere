import { describe, expect, it } from 'vitest'
import { personIn } from '../src/shared/resume/draft'
import type { Section } from '../src/shared/resume/types'

const now = new Date(2026, 11, 29)
const job = (title: string, date: string): object => ({ id: title + date, title, subtitle: 'Larkspur Hospital', date, location: '', url: '', urlLabel: '', bullets: [] })
/** A nurse since 2013: thirteen years by the dates. */
const said = (summary: string, jobs = [job('Charge Nurse', '2019 – Present'), job('Staff Nurse', '2013 – 2019')]): string =>
  personIn([...(summary ? [{ id: 's', title: 'Summary', kind: 'text', body: summary }] : []), { id: 'x', title: 'Experience', kind: 'entries', items: jobs }] as Section[], now)!.said

describe('years of experience', () => {
  it('are counted from the dates where the resume doesn’t say', () => {
    expect(said('')).toBe('I am a charge nurse with 13 years of experience, now at Larkspur Hospital')
    expect(said('Calm under pressure.')).toContain('with 13 years')
    expect(said('', [job('Charge Nurse', '2004 – Present')])).toContain('with more than 15 years')
    expect(said('', [job('Charge Nurse', 'Mar 2026 – Present')])).toBe('I am a charge nurse, now at Larkspur Hospital')
  })
  it('are the ones the summary gives, where the dates come to nearly the same', () => {
    expect(said('Registered nurse with **11 years** in emergency care, the last four leading a unit.')).toContain('with 11 years of experience')
    expect(said('Nurse with twelve years of experience.')).toContain('with 12 years of experience')
    expect(said('Over 12 years’ experience on busy wards.')).toContain('with more than 12 years of experience')
    expect(said('A nurse with 12+ yrs in the ICU')).toContain('with more than 12 years of experience')
    expect(said('Nurse with 20+ years in care.', [job('Charge Nurse', '2005 – Present')])).toContain('with more than 20 years of experience')
  })
  it('are left out where the summary speaks of something else', () => {
    expect(said('Manager with 5 years in leadership.')).toBe('I am a charge nurse, now at Larkspur Hospital')
    expect(said('Career changer with 20 years in retail.', [job('Charge Nurse', '2023 – Present')])).toBe('I am a charge nurse, now at Larkspur Hospital')
  })
  it('aren’t mixed up with other spans of time', () => {
    for (const s of ['Completed a two-year nursing program.', 'Looks after 90-year-old patients.', 'Held a 3-year contract.']) expect(said(s, [job('Charge Nurse', '2022 – Present')])).toContain('with 4 years of experience')
    for (const s of ['Cut falls by half in the last two years.', 'Moved here 2 years ago.', 'Looked after 90 year old patients.', 'Best nurse three years in a row.', 'Finished within 2 years.']) expect(said(s)).toContain('with 13 years')
  })
})
