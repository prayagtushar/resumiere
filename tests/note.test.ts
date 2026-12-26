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

describe('applying by email', () => {
  const work = { id: 's1', title: 'Experience', kind: 'entries' as const, items: [{ id: 'a', title: 'Clinic Coordinator', subtitle: 'Cedar Clinic', date: '2019 – Present', location: '', url: '', urlLabel: '', bullets: ['Booked 40 patients a day for six doctors', 'Cut no-shows by 22% with reminder texts', 'Answer phones'] }] }
  const post = 'Clinic Coordinator\nNorthwind\n\nBook patients for four doctors. Send your resume to jobs@northwind.example.'
  const applying = (more: Partial<ResumeDoc> = {}, job: Partial<JobInfo> = {}): ReturnType<typeof note> => note('apply', doc({ status: 'preparing', sent: '', post, ...job }, { data: { ...doc({}).data, sections: [work] }, ...more }))
  it('says the job, who is writing and the best of what they did, with nothing left to fill in', () => {
    const { to, subject, body } = applying()
    expect([to, subject]).toEqual(['jobs@northwind.example', 'Application for Clinic Coordinator: Dana Whitfield'])
    expect(body).toMatch(/^Dear Hiring Manager,\n\nI would like to apply for the Clinic Coordinator position at Northwind\. My resume is attached\. I am a clinic coordinator with \d+ years of experience, now at Cedar Clinic\.\n\nWhat I have done that fits this job:\n- .+\n- .+\n\nI would be glad to tell you more\. Thank you for your time\.\n\nKind regards,\nDana Whitfield\n\(303\) 555-0142$/)
    expect(body).toContain('- Cut no-shows by 22% with reminder texts')
    expect(firstGap(body)).toBeNull()
  })
  it('sends the letter there is, once it is finished', () => {
    const letter = { to: 'Ms. Ana Ruiz\nNorthwind', greeting: 'Dear Ms. Ruiz,', body: 'I booked patients for six doctors.\n\nI would like to do it for you.', closing: 'Sincerely,' }
    expect(applying({ letter }).body).toBe('Dear Ms. Ruiz,\n\nI booked patients for six doctors.\n\nI would like to do it for you.\n\nSincerely,\nDana Whitfield\n(303) 555-0142')
    expect(applying({ letter: { ...letter, body: 'I am applying to [Company].' } }).body).toContain('My resume is attached.')
  })
  it('has the subject they ask for, or the reference', () => {
    expect(applying({}, { post: `${post} Use the subject line “Front desk”.` }).subject).toBe('Front desk')
    expect(applying({}, { post: `${post} Please quote reference NW-204.` }).subject).toBe('Application for Clinic Coordinator (NW-204): Dana Whitfield')
  })
  it('makes do without a post, a role or a job behind you', () => {
    const { to, subject, body } = note('apply', doc({ role: '', company: '', post: '' }))
    expect([to, subject]).toEqual(['', 'Job application: Dana Whitfield'])
    expect(body).toContain('I would like to apply for the position you posted. My resume is attached.\n\nI would be glad')
  })
  it('is where the follow-up goes too, unless somebody there has a name', () => {
    expect(note('follow-up', doc({ post })).to).toBe('jobs@northwind.example')
    expect(note('follow-up', doc({ post, notes: 'ana.ruiz@northwind.example' })).to).toBe('ana.ruiz@northwind.example')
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
