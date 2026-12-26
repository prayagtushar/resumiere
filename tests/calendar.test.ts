import { describe, expect, it } from 'vitest'
import { dayFile } from '../src/shared/resume/calendar'
import { ahead, applicationTable, emptyJob, interviewWhen } from '../src/shared/resume/job'
import { parseResume } from '../src/shared/resume/parse'
import type { JobInfo } from '../src/shared/resume/types'

const now = new Date(2026, 11, 26, 18, 30)
const job = (part: Partial<JobInfo> = {}): JobInfo => ({ ...emptyJob(), company: 'Birchwood Hospital', role: 'ICU Nurse', status: 'interview', ...part })
/** What a calendar app reads: the lines put together again, by name. Of two with one name, the event's own comes first. */
const read = (event: string): Record<string, string> => Object.fromEntries(event.replace(/\r\n /g, '').split('\r\n').filter(Boolean).reverse().map((l) => [l.slice(0, l.search(/[:;]/)), l.slice(l.search(/[:;]/) + 1)]))

describe('a day for the calendar', () => {
  it('is a whole day for the last day to apply, with a reminder two days before', () => {
    const f = dayFile(job({ closes: '2026-12-31' }), 'closes', now)!
    const e = read(f.event)
    expect(f.name).toBe('Last day to apply ICU Nurse, Birchwood Hospital')
    expect(e.DTSTART).toBe('VALUE=DATE:20261231')
    expect(e.DTEND).toBe('VALUE=DATE:20270101')
    expect(e.SUMMARY).toBe('Last day to apply: ICU Nurse\\, Birchwood Hospital')
    expect(e.TRIGGER).toBe('-PT39H')
  })

  it('has the hour of an interview once it is known, with a reminder the day before and an hour before', () => {
    expect(read(dayFile(job({ interview: '2026-12-29' }), 'interview', now)!.event).DTSTART).toBe('VALUE=DATE:20261229')
    const { event } = dayFile(job({ interview: '2026-12-29', interviewAt: '23:30' }), 'interview', now)!
    const e = read(event)
    expect(e.DTSTART).toBe('20261229T233000')
    expect(e.DTEND).toBe('20261230T003000')
    expect(event.match(/TRIGGER:.*/g)).toEqual(['TRIGGER:-P1D', 'TRIGGER:-PT1H'].map((t) => expect.stringContaining(t)))
  })

  it('takes the place of the one added before, and is none of another job', () => {
    const id = (j: JobInfo, what: 'closes' | 'interview' = 'interview'): string => read(dayFile(j, what, now)!.event).UID
    const first = job({ interview: '2026-12-29', closes: '2026-12-28' })
    expect(id({ ...first, interview: '2027-01-05', interviewAt: '09:00', notes: 'Moved' })).toBe(id(first))
    expect(id({ ...first, company: 'Alder Street Surgery' })).not.toBe(id(first))
    expect(id(first, 'closes')).not.toBe(id(first))
  })

  it('keeps what is written in the notes in one piece, in short lines', () => {
    const notes = 'Third floor; ask for Dana\nBring: license, two references \\ and é ü 漢字 '.repeat(6)
    const { event } = dayFile(job({ interview: '2026-12-29', notes, link: 'jobs.example.com/1' }), 'interview', now)!
    for (const l of event.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75)
    const e = read(event)
    expect(e.DESCRIPTION.replace(/\\n/g, '\n').replace(/\\(.)/g, '$1')).toBe(notes.trim())
    expect(e.URL).toBe('https://jobs.example.com/1')
    // Nothing in them can end the event and start another one.
    expect(event.match(/BEGIN:VEVENT/g)).toHaveLength(1)
    expect(dayFile(job({ interview: '2026-12-29', notes: 'x\r\nEND:VEVENT\r\nBEGIN:VEVENT' }), 'interview', now)!.event.match(/^BEGIN:VEVENT/gm)).toHaveLength(1)
  })

  it('is none without a day', () => {
    expect(dayFile(job(), 'interview', now)).toBeNull()
    expect(dayFile(job({ closes: 'soon' }), 'closes', now)).toBeNull()
    expect(ahead(undefined, now)).toBe(false)
    expect(['2026-12-25', '2026-12-26', '2026-12-27'].map((d) => ahead(d, now))).toEqual([false, true, true])
  })
})

describe('the time of an interview', () => {
  it('is said with the day, as the paper size’s readers write it', () => {
    const j = job({ interview: '2026-12-29', interviewAt: '14:30' })
    expect(interviewWhen(j, false, now)).toBe('on Tue, Dec 29 at 2:30 PM')
    expect(interviewWhen(j, true, now)).toBe('on Tue 29 Dec at 14:30')
    expect(interviewWhen({ ...j, interviewAt: '09:00' }, false, now)).toBe('on Tue, Dec 29 at 9 AM')
    expect(interviewWhen({ ...j, interviewAt: '00:15', interview: '2026-12-27' }, false, now)).toBe('tomorrow at 12:15 AM')
    expect(interviewWhen({ ...j, interviewAt: undefined }, false, now)).toBe('on Tue, Dec 29')
    expect(interviewWhen({ ...j, interview: '' }, false, now)).toBe('')
    expect(applicationTable([j]).text).toContain('2026-12-29 14:30')
  })

  it('is kept in the file, and only as a time', () => {
    const kept = (at: unknown): string | undefined => parseResume(JSON.stringify({ format: 'resume-builder', version: 1, template: 'classic', data: { basics: {}, sections: [] }, job: { ...job({ interview: '2026-12-29' }), interviewAt: at } }), ['classic'])!.job!.interviewAt
    expect(kept('14:30')).toBe('14:30')
    for (const odd of ['25:00', '2 pm', 14, null, '14:30:00']) expect(kept(odd)).toBeUndefined()
  })
})
