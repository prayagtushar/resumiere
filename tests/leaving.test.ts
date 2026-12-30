import { describe, expect, it } from 'vitest'
import { blankData } from '../src/shared/resume/blank'
import { emptyJob, withStatus } from '../src/shared/resume/job'
import { jobNow, lastDay } from '../src/shared/resume/leaving'
import { newLetter } from '../src/shared/resume/letter'
import { afterNote, note, noteKinds, type NoteKind } from '../src/shared/resume/note'
import { fileText, parseResume } from '../src/shared/resume/parse'
import type { Entry, JobInfo, ResumeDoc } from '../src/shared/resume/types'

const entry = (title: string, subtitle: string, date: string, more: Partial<Entry> = {}): Entry => ({ id: title + date, title, subtitle, date, location: '', url: '', urlLabel: '', bullets: [], ...more })
const JOBS = [entry('Warehouse Supervisor, Nights', 'ALDER FREIGHT', '2021 – Present'), entry('Forklift Operator', 'Juniper Freight', '2018 – 2021')]
const doc = (job: Partial<JobInfo>, items = JOBS, more: Partial<ResumeDoc> = {}): ResumeDoc => ({
  format: 'resume-builder',
  version: 1,
  template: 'classic',
  font: null,
  job: { ...emptyJob(), company: 'Harbor Point', role: 'Night Shift Supervisor', ...job },
  data: { basics: { ...blankData().basics, name: 'DANA WHITLOCK', phone: '(503) 555-0148' }, sections: [{ id: 'x', title: 'Experience', kind: 'entries', items }] },
  ...more
})
const POST = 'Night Shift Supervisor\nHarbor Point Logistics\nJob ID: R-4471\n\nSend your resume to jobs@harborpoint.example'

describe('a referral', () => {
  it('says who they are, for what, and has the resume and the post with it', () => {
    const { to, subject, body } = note('referral', doc({ link: 'https://jobs.harborpoint.example/4471', post: POST }))
    // The employer's own address isn't the friend's.
    expect(to).toBe('')
    expect(subject).toBe('Could you refer me? Night Shift Supervisor at Harbor Point')
    expect(body).toMatch(/^Hi \[name\],\n\nI hope you are well\. I would like to apply for the Night Shift Supervisor position at Harbor Point \(job number R-4471\)\. Would you be willing to refer me\?\n\nI am a warehouse supervisor with \w+ years of experience, now at Alder Freight\. My resume is attached, and here is the post:\nhttps:\/\/jobs\.harborpoint\.example\/4471\n\n/)
    expect(body).toMatch(/Thank you either way\.\n\nDana Whitlock$/)
    expect(body).not.toContain('jobs@')
  })
  it('sends no link that is none', () => {
    for (const link of ['LinkedIn', 'from Ana', '']) expect(note('referral', doc({ link })).body, link).toContain('My resume is attached.\n')
    expect(note('referral', doc({ link: 'jobs.harborpoint.example/4471' })).body).toContain('here is the post:\nhttps://jobs.harborpoint.example/4471\n')
  })
  it('makes do with little', () => {
    const { subject, body } = note('referral', doc({ role: '', company: '' }, []))
    expect(subject).toBe('Could you refer me?')
    expect(body).toContain('I would like to apply for the position. Would you be willing to refer me?\n\nMy resume is attached.\n\n')
    expect(note('referral', doc({ role: '' })).subject).toBe('Could you refer me? Harbor Point')
  })
})

describe('after a no', () => {
  it('thanks them and asks what was missing', () => {
    const { subject, body } = note('feedback', doc({ status: 'closed', sent: '2026-12-01' }))
    expect(subject).toBe('Thank you for letting me know: Night Shift Supervisor')
    expect(body).toMatch(/^Dear Hiring Manager,\n\nThank you for letting me know, and for the time you gave my application for the Night Shift Supervisor position at Harbor Point\./)
    expect(body).toContain('what would have made it a stronger choice')
  })
  it('knows whether they have met', () => {
    const met = { status: 'closed', sent: '2026-12-01', interview: '2026-12-12' } as const
    expect(note('feedback', doc(met)).body).toMatch(/^Dear \[Name\],\n\nThank you for letting me know, and for talking with me about the Night Shift/)
    expect(note('feedback', doc(met, JOBS, { letter: { ...newLetter('Hello.'), greeting: 'Dear Ms. Ruiz,' } })).body).toMatch(/^Dear Ms\. Ruiz,/)
  })
  it('thanks for no talk that never was', () => {
    const ahead = new Date(Date.now() + 9 * 864e5).toISOString().slice(0, 10)
    const { body } = note('feedback', doc({ status: 'closed', sent: '2026-12-01', interview: ahead }))
    expect(body).toContain('for the time you gave my application')
    expect(body).not.toMatch(/talking with me|made me a stronger/)
  })
  it('is not there for somebody who said no themselves, nor a second time', () => {
    for (const [from, kind] of [['sent', 'withdraw'], ['interview', 'withdraw'], ['offer', 'decline'], ['closed', 'feedback']] as const) {
      const after = afterNote({ ...emptyJob(), status: from, sent: '2026-12-01' }, kind)
      expect(after.status, kind).toBe('closed')
      expect(noteKinds(after), kind).toEqual([])
      // That is still known tomorrow, and forgotten once it goes on after all.
      expect(noteKinds(parseResume(fileText(doc(after)), ['classic'])!.job!), kind).toEqual([])
      expect(noteKinds(withStatus(withStatus(after, 'interview'), 'closed')), kind).toEqual(['feedback'])
    }
  })
  it('is there to write only once something was sent', () => {
    const kinds = (job: Partial<JobInfo>): NoteKind[] => noteKinds({ ...emptyJob(), ...job })
    expect(kinds({ status: 'closed', sent: '2026-12-01' })).toEqual(['feedback'])
    expect(kinds({ status: 'closed' })).toEqual([])
    // What goes to somebody else is never one click away from what goes to them.
    for (const status of ['preparing', 'sent', 'interview', 'offer', 'closed'] as const) expect(kinds({ status, sent: '2026-12-01' }).filter((k) => k === 'referral' || k === 'resign')).toEqual([])
  })
})

describe('a resignation', () => {
  const NOW = new Date(2026, 11, 30, 23, 30)
  const day = (notice: string, now = NOW): string | undefined => lastDay(notice, now)?.toDateString()
  it('goes to the employer they have, and says nothing of the next', () => {
    const d = doc({ status: 'offer', post: POST, notes: 'Ana, ana@harborpoint.example' })
    const { to, subject, body } = note('resign', d)
    expect([to, subject]).toEqual(['', 'My resignation'])
    expect(body).toMatch(/^Dear \[your manager\],\n\nI am writing to let you know that I am resigning from my position as Warehouse Supervisor at Alder Freight\. My last working day will be \[last working day\]\./)
    expect(body).toMatch(/Kind regards,\nDana Whitlock\n\(503\) 555-0148$/)
    expect(body).not.toMatch(/Harbor/)
    expect(note('resign', d, [{ id: '1', ask: 'Notice Period', say: '**30 Days** (negotiable)' }]).body).toMatch(/With my notice period of 30 days, my last working day will be \w+ \d+, 20\d\d\./)
    expect(note('resign', { ...d, page: { paper: 'a4', fit: 0 } }, [{ id: '1', ask: 'Notice period', say: 'Two months' }]).body).toMatch(/With my notice period of two months, my last working day will be \d+ \w+ 20\d\d\./)
    for (const say of ['Immediate', 'None', 'Serving, last day 15 Jan', '']) expect(note('resign', d, [{ id: '1', ask: 'Notice period', say }]).body, say).toContain('. My last working day will be [last working day].')
  })
  it('names the job only where there is one to leave', () => {
    const first = (items: Entry[]): string => note('resign', doc({}, items)).body.split('\n\n')[1].split('. My last')[0]
    const [now, own] = [entry('Accountant', 'Alder & Co.', '2021 – Present'), 'I am writing to let you know that I am resigning from my position']
    // A name that ends in a full stop ends the sentence.
    expect(note('resign', doc({}, [now])).body).toContain('from my position as Accountant at Alder & Co. My last working day')
    for (const beside of [entry('Freelance Photographer', 'Self-employed', '2019 – Present'), entry('Board Member (Volunteer)', 'Harbor Food Bank', '2024 – Present'), entry('Writer', 'Various clients', '2020 – Present')]) expect(first([beside, now]), beside.title).toBe(`${own} as Accountant at Alder & Co`)
    // Two that go on: which one is theirs to say. A break is no job.
    expect(first([entry('Delivery Rider', 'Juniper Eats', 'Mar 2026 – Present'), now])).toBe(own)
    expect(first([entry('Career Break', 'Full-time parent', 'Jan 2024 – Present'), entry('Nurse', 'Cedar Clinic', '2018 – 2023')])).toBe(own)
    expect(first([entry('(Acting) Store Manager', 'Alder Freight', '2021 – Present')])).toBe(`${own} as Acting Store Manager at Alder Freight`)
  })
  it('has no last day where the notice could be two', () => {
    for (const t of ['15 days to 30 days', '15 days - 1 month', '2 weeks to 1 month', '1 month and 15 days', '30 or 60 days', '30-60 days']) expect(day(t), t).toBeUndefined()
    expect(day('30 days (15 can be bought out)')).toBe('Fri Jan 29 2027')
  })
  it('counts days, weeks and months, and ends on a day people work', () => {
    expect(day('14 days')).toBe('Wed Jan 13 2027')
    expect(day('2 weeks')).toBe('Wed Jan 13 2027')
    expect(day('a month')).toBeUndefined()
    // January 30 is a Saturday, and January 31, 2027 a Sunday.
    expect(day('One month')).toBe('Fri Jan 29 2027')
    expect(day('31 days', new Date(2026, 11, 31))).toBe('Fri Jan 29 2027')
    expect(day('1-month', new Date(2027, 0, 31))).toBe('Fri Feb 26 2027')
    expect(day('90 days')).toBe('Tue Mar 30 2027')
    for (const t of ['0 days', 'Immediate', '', 'days', '15 Jan']) expect(day(t), t).toBeUndefined()
  })
  it('knows the job they have', () => {
    expect(jobNow(doc({}).data)).toEqual({ title: 'Warehouse Supervisor', company: 'Alder Freight' })
    expect(jobNow(doc({}, [JOBS[1]]).data)).toBeNull()
    expect(jobNow(doc({}, [entry('Clerk', '', 'Since 2024')]).data)).toEqual({ title: 'Clerk', company: '' })
    expect(jobNow(blankData())).toBeNull()
    expect(note('resign', doc({}, [entry('Clerk', '', 'Since 2024')])).body).toContain('from my position as Clerk. My last')
    expect(note('resign', doc({}, [])).body).toContain('from my position. My last')
  })
})
