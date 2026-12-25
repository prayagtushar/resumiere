import { describe, expect, it } from 'vitest'
import { emptyJob, needsFollowUp } from '../src/shared/resume/job'
import { firstGap, note } from '../src/shared/resume/note'
import { parseResume, resumeLosses } from '../src/shared/resume/parse'
import { blankData } from '../src/shared/resume/blank'
import type { JobInfo, ResumeDoc } from '../src/shared/resume/types'

const doc = (job: Partial<JobInfo>, more: Partial<ResumeDoc> = {}): ResumeDoc => ({
  format: 'resume-builder',
  version: 1,
  template: 'classic',
  font: null,
  job: { ...emptyJob(), company: 'Northwind', role: 'Clinic Coordinator', status: 'sent', sent: '2026-12-10', ...job },
  data: { ...blankData(), basics: { ...blankData().basics, name: 'Dana Whitfield', phone: '(303) 555-0142' } },
  ...more
})

describe('notes to an employer', () => {
  it('asks for news, with the job, the day and who is asking', () => {
    expect(note('follow-up', doc({ notes: 'Spoke to Ana (ana.ruiz@example.com). $60k' }))).toEqual({
      to: 'ana.ruiz@example.com',
      subject: 'Following up on my application: Clinic Coordinator',
      body: 'Dear Hiring Manager,\n\nI applied for the Clinic Coordinator position at Northwind on December 10. I am still very interested, and wanted to ask whether there is any news on the next steps.\n\nIf there is anything else you need from me, I am happy to send it.\n\nKind regards,\nDana Whitfield\n(303) 555-0142'
    })
  })

  it('knows when it is not the first time, and writes dates the way the paper’s readers do', () => {
    expect(note('follow-up', doc({ followed: '2026-12-18' }, { page: { paper: 'a4', fit: 0 } })).body).toContain('on 10 December and wrote again on 18 December.')
  })

  it('makes do with what it is given', () => {
    const { to, subject, body } = note('follow-up', doc({ role: '', sent: '' }))
    expect([to, subject]).toEqual(['', 'Following up on my application to Northwind'])
    expect(body).toContain('I applied for a position at Northwind. I am')
    expect(note('follow-up', doc({ role: '', company: '' })).body).toContain('I applied for the position on December 10.')
  })

  it('thanks them, with a gap for what only you can say', () => {
    const { subject, body } = note('thanks', doc({ status: 'interview' }))
    expect(subject).toBe('Thank you for the interview: Clinic Coordinator')
    expect(body).toContain('talk with me about the Clinic Coordinator position at Northwind')
    expect(body.slice(...firstGap(body)!)).toBe('[Name]')
    const letter = { to: 'Ms. Ana Ruiz\nNorthwind', greeting: 'Dear Hiring Manager,', body: '', closing: 'Sincerely,' }
    expect(note('thanks', doc({}, { letter })).body).toMatch(/^Dear Ms\. Ruiz,/)
  })
})

describe('following up', () => {
  const now = new Date(2026, 11, 25)
  it('rests for a week after each one', () => {
    expect(needsFollowUp(doc({}).job!, now)).toBe(true)
    expect(needsFollowUp(doc({ followed: '2026-12-25' }).job!, now)).toBe(false)
    expect(needsFollowUp(doc({ followed: '2026-12-18' }).job!, now)).toBe(true)
    // Sent anew after that: the count starts over.
    expect(needsFollowUp(doc({ sent: '2026-12-20', followed: '2026-12-12' }).job!, now)).toBe(false)
  })
  it('is kept with the resume, and only a real date is', () => {
    const d = doc({ followed: '2026-12-18' })
    expect(parseResume(JSON.stringify(d), ['classic'])!.job).toEqual(d.job)
    expect(resumeLosses(JSON.stringify(d), ['classic'])).toEqual([])
    expect(parseResume(JSON.stringify(doc({ followed: 'soon' })), ['classic'])!.job).toEqual(doc({}).job)
  })
})
