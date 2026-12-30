import { describe, expect, it } from 'vitest'
import { emptyJob, needsFollowUp } from '../src/shared/resume/job'
import { draftLetter } from '../src/shared/resume/draft'
import { letterOutline, newLetter } from '../src/shared/resume/letter'
import { afterNote, chatWhole, firstGap, note, noteKinds, NOTES, type Note, type NoteKind } from '../src/shared/resume/note'
import { parseResume, resumeLosses } from '../src/shared/resume/parse'
import { blankData } from '../src/shared/resume/blank'
import type { JobInfo, Letter, ResumeDoc } from '../src/shared/resume/types'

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

  it('has one full stop after a name that brings its own', () => {
    const [has, was] = [{ id: 'a', title: 'Shift Lead', subtitle: 'Alder & Finch Supply Co.', location: '', date: '2021 – Present', url: '', urlLabel: '', bullets: ['Lead a team of 14'] }, { id: 'b', title: 'Picker', subtitle: 'Juniper Freight Inc.', location: '', date: '2018 – 2021', url: '', urlLabel: '', bullets: [] }]
    const at = (job: Partial<JobInfo>): ResumeDoc => {
      const d = doc({ company: 'Northwind Foods Inc.', post: 'Clinic Coordinator', ...job })
      return { ...d, data: { ...d.data, sections: [{ id: 's', title: 'Experience', kind: 'entries', items: [has, was] }] } }
    }
    for (const kind of Object.keys(NOTES) as NoteKind[])
      for (const job of [{}, { interview: '2026-12-10', status: 'interview' as const }]) {
        const { body } = note(kind, at(job), [{ id: 'n', ask: 'Notice period', say: '30 days' }])
        expect(body, kind).not.toMatch(/[^.]\.\.(?!\.)/)
      }
    expect(note('resign', at({})).body).toContain('as Shift Lead at Alder & Finch Supply Co. My last working day')
    expect(draftLetter(at({}).data, at({}).job!)).not.toMatch(/[^.]\.\.(?!\.)/)
    expect(letterOutline({ role: '', company: 'Northwind Inc.' })).toMatch(/at Northwind Inc\. \[One/)
  })

  it('makes do with what it is given', () => {
    const { to, subject, body } = note('follow-up', doc({ role: '', sent: '' }))
    expect([to, subject]).toEqual(['', 'Following up on my application to Northwind'])
    expect(body).toContain('I applied for a position at Northwind. I am')
    expect(note('follow-up', doc({ role: '', company: '' })).body).toContain('I applied for the position on December 10.')
  })

  it('greets a person, or leaves the name open, once they have met', () => {
    const hello = (kind: NoteKind, letter: Partial<Letter>, job: Partial<JobInfo> = { status: 'interview', interview: '2026-12-20' }): string => note(kind, doc(job, { letter: { ...newLetter('Hello.'), ...letter } })).body.split('\n')[0]
    for (const letter of [{ greeting: 'To Whom It May Concern:' }, { greeting: 'Dear Hiring Team,' }, { greeting: 'Dear Sir or Madam,' }, { greeting: 'Hello,' }, { greeting: 'Dear Northwind,' }, { greeting: 'Dear [Ms. Ruiz],' }, { to: 'Northwind\n12 Dock Road' }, { to: 'Harbor House' }])
      for (const kind of ['thanks', 'accept', 'follow-up', 'references'] as const) expect(hello(kind, letter), `${kind} ${JSON.stringify(letter)}`).toBe('Dear [Name],')
    expect(hello('thanks', { to: 'Ms. Ana Ruiz\nNorthwind' })).toBe('Dear Ms. Ruiz,')
    expect(hello('thanks', { greeting: 'Dear Ana Ruiz,' })).toBe('Dear Ana Ruiz,')
    // Before that, whoever reads it is fine.
    expect(hello('follow-up', { greeting: 'Dear Hiring Team,' }, {})).toBe('Dear Hiring Team,')
    expect(hello('follow-up', { greeting: 'Dear [Name],' }, {})).toBe('Dear Hiring Manager,')
  })
  it('does not greet a company that signed its post, and fills in the subject it asks for', () => {
    const apply = (post: string, more: Partial<JobInfo> = {}): Note => note('apply', doc({ status: 'preparing', sent: '', company: 'Copper Kettle', role: 'Line Cook', post, ...more }))
    expect(apply('Send your resume to jobs@kettle.example.\n\nThank you,\nCopper Kettle').body).toMatch(/^Dear Hiring Manager,/)
    expect(apply('Join Copper Kettle today. Send your resume to jobs@kettle.example.\n\nThank you,\nCopper Kettle', { company: '' }).body).toMatch(/^Dear Hiring Manager,/)
    expect(apply('Send your resume to jobs@kettle.example.\n\nThanks,\nTom Beck').body).toMatch(/^Dear Tom Beck,/)
    expect(apply('Email your resume to jobs@kettle.example with the subject line “Line Cook - Your Name”.').subject).toBe('Line Cook - Dana Whitfield')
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

describe('the rest of the way', () => {
  const at = (job: Partial<JobInfo>, more: Partial<ResumeDoc> = {}): ResumeDoc => doc({ status: 'interview', interview: '2027-01-05', interviewAt: '14:30', ...job }, more)
  it('confirms an interview with its day and time, or a gap for them', () => {
    const { subject, body } = note('confirm', at({}))
    expect(subject).toBe('Confirming our interview: Clinic Coordinator')
    expect(body).toContain('Thank you for inviting me to interview for the Clinic Coordinator position at Northwind. I am happy to confirm Tuesday, January 5 at 2:30 PM.')
    expect(note('confirm', at({}, { page: { paper: 'a4', fit: 0 } })).body).toMatch(/I am happy to confirm Tuesday,? 5 January at 14:30\./)
    expect(note('confirm', at({ interviewAt: undefined })).body).toContain('confirm Tuesday, January 5.')
    expect(note('confirm', at({ interview: undefined })).body).toContain('confirm [day and time].')
  })
  it('answers an offer in four ways, each with gaps for what only you know', () => {
    const offer = (kind: NoteKind) => note(kind, doc({ status: 'offer', notes: 'ana.ruiz@example.com' }))
    const accept = offer('accept')
    expect([accept.to, accept.subject]).toEqual(['ana.ruiz@example.com', 'Accepting your offer: Clinic Coordinator'])
    expect(accept.body).toBe('Dear [Name],\n\nThank you for offering me the Clinic Coordinator position at Northwind. I am delighted to accept.\n\nTo confirm what we discussed: I will start on [start date], with a salary of [salary]. Please let me know what you need from me before then.\n\nI look forward to working with you.\n\nKind regards,\nDana Whitfield\n(303) 555-0142')
    expect(offer('time').body).toContain('Could I give you my decision by [day]?')
    expect(offer('more').body).toContain('I was hoping for a salary of [amount].')
    expect(offer('decline').body.match(/\[[^\]]+\]/g)).toEqual(['[Name]'])
    for (const kind of ['accept', 'time', 'more', 'decline'] as const) expect(offer(kind).body).toMatch(/^Dear \[Name\],\n\nThank you for offering me the/)
  })
  it('steps back from an application', () => {
    expect(note('withdraw', doc({})).body).toMatch(/^Dear Hiring Manager,\n\nI would like to withdraw my application for the Clinic Coordinator position at Northwind\.\n\n/)
    // Somebody there has talked to you by then.
    expect(note('withdraw', at({ interview: '2026-12-01' })).body).toMatch(/^Dear \[Name\],/)
  })
  it('names who can tell more, from a section the resume may leave out', () => {
    const with_ = (section: object): string => note('references', { ...doc({}), data: { ...doc({}).data, sections: [{ id: 'r', title: 'References', hidden: true, ...section }] } } as ResumeDoc).body
    const list = with_({ kind: 'list', items: [{ id: 'a', text: 'Meera Shah, Store Manager, Big Basket Mart, 404-555-0126' }, { id: 'b', text: '• Tom Beck, Head Chef, Copper Kettle, tom@kettle.example' }, { id: 'c', text: '' }] })
    expect(list).toBe('Dear [Name],\n\nThank you for considering me for the Clinic Coordinator position at Northwind. Here are the people who can tell you more about my work:\n\n- Meera Shah, Store Manager, Big Basket Mart, 404-555-0126\n- Tom Beck, Head Chef, Copper Kettle, tom@kettle.example\n\nIf there is anything else you need from me, please let me know.\n\nKind regards,\nDana Whitfield\n(303) 555-0142')
    expect(with_({ kind: 'entries', items: [{ id: 'a', title: 'Meera Shah', subtitle: 'Store Manager, Big Basket Mart', date: '', location: '', url: '', urlLabel: '', bullets: ['404-555-0126'] }] })).toContain('Here is somebody who can tell you more about my work:\n\n- Meera Shah, Store Manager, Big Basket Mart, 404-555-0126\n\n')
    // None on the resume: gaps to fill in.
    expect(note('references', doc({})).body.match(/\[name, job title, company, phone number, email\]/g)).toHaveLength(2)
    expect(with_({ kind: 'text', body: 'Available on request.' })).toContain('[name, job title')
  })
  it('offers what fits the moment, the likeliest first', () => {
    const now = new Date(2026, 11, 27)
    const kinds = (job: Partial<JobInfo>) => noteKinds(doc(job).job!, now)
    expect(kinds({ status: 'preparing' })).toEqual([])
    expect(kinds({ status: 'closed' })).toEqual(['feedback'])
    expect(kinds({ status: 'closed', sent: '' })).toEqual([])
    expect(kinds({ status: 'sent' })).toEqual(['follow-up', 'withdraw'])
    expect(kinds({ status: 'interview' })[0]).toBe('confirm')
    expect(kinds({ status: 'interview', interview: '2027-01-05' })).toEqual(['confirm', 'references', 'withdraw'])
    expect(kinds({ status: 'interview', interview: '2026-12-27' })[0]).toBe('thanks')
    expect(kinds({ status: 'interview', interview: '2026-12-22' })).toEqual(['thanks', 'follow-up', 'references', 'withdraw'])
    expect(kinds({ status: 'interview', interview: '2026-12-22', followed: '2026-12-23' })).toEqual(['follow-up', 'references', 'withdraw'])
    expect(kinds({ status: 'offer' })).toEqual(['accept', 'time', 'more', 'decline'])
  })
  it('says where the application stands afterwards', () => {
    const now = new Date(2026, 11, 27)
    const { job } = doc({ status: 'offer' })
    expect(afterNote(job!, 'thanks', now).followed).toBe('2026-12-27')
    expect(afterNote(job!, 'follow-up', now).followed).toBe('2026-12-27')
    expect(afterNote(job!, 'decline', now).status).toBe('closed')
    expect(afterNote(job!, 'withdraw', now).status).toBe('closed')
    for (const kind of ['accept', 'time', 'more', 'confirm', 'references', 'apply'] as const) expect(afterNote(job!, kind, now)).toBe(job)
  })
})

describe('applying by email', () => {
  const work = { id: 's1', title: 'Experience', kind: 'entries' as const, items: [{ id: 'a', title: 'Clinic Coordinator', subtitle: 'Cedar Clinic', date: '2019 – Present', location: '', url: '', urlLabel: '', bullets: ['Booked 40 patients a day for six doctors', 'Cut no-shows by 22% with reminder texts', 'Answer phones'] }] }
  const post = 'Clinic Coordinator\nNorthwind\n\nBook patients for four doctors. Send your resume to jobs@northwind.example.'
  const applying = (more: Partial<ResumeDoc> = {}, job: Partial<JobInfo> = {}): ReturnType<typeof note> => note('apply', doc({ status: 'preparing', sent: '', post, ...job }, { data: { ...doc({}).data, sections: [work] }, ...more }))
  it('says the job, who is writing and the best of what they did, with nothing left to fill in', () => {
    const { to, subject, body } = applying()
    expect([to, subject]).toEqual(['jobs@northwind.example', 'Application for Clinic Coordinator: Dana Whitfield'])
    expect(body).toMatch(/^Dear Hiring Manager,\n\nI would like to apply for the Clinic Coordinator position at Northwind\. My resume is attached\. I am a clinic coordinator with \d+ years of experience, now at Cedar Clinic\.\n\nWhat I bring to this job:\n- .+\n- .+\n\nI would be glad to tell you more\. Thank you for your time\.\n\nKind regards,\nDana Whitfield\n\(303\) 555-0142$/)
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

describe('applying on WhatsApp', () => {
  const post = 'Copperleaf Foods is hiring.\nWhatsApp your CV to 98765 43210 with your current CTC and notice period.\n\nRegards,\nPriya N'
  it('is a few lines to the number in the post, with what they ask for', () => {
    const { to, subject, body } = note('chat', doc({ status: 'preparing', role: 'Accountant', company: 'Copperleaf Foods', post }), [{ id: 'a', ask: 'Notice period', say: '30 days' }])
    expect([to, subject]).toEqual(['+91 98765 43210', ''])
    expect(body).toBe('Hello Priya N,\n\nI would like to apply for the Accountant position at Copperleaf Foods. My resume is attached.\n\nThe details you asked for:\n- Current CTC: [current CTC]\n- Notice period: 30 days\n\nThank you,\nDana Whitfield')
  })
  it('asks for the country only where nothing tells it', () => {
    const uae = (phone: string): ResumeDoc => {
      const d = doc({ post: 'WhatsApp your CV to 050 123 4567' }, { page: { paper: 'a4', fit: 0 } })
      return { ...d, data: { ...d.data, basics: { ...d.data.basics, phone } } }
    }
    expect([note('chat', uae('')).to, chatWhole(uae(''), '050 123 4567')]).toEqual(['050 123 4567', ''])
    expect(note('chat', uae('+971 52 765 4321')).to).toBe('+971501234567')
  })
  it('starts without a number when the post has none', () => {
    expect(note('chat', doc({ role: '', company: '', post: '' }))).toEqual({ to: '', subject: '', body: 'Hello,\n\nI would like to apply for the position you posted. My resume is attached.\n\nThank you,\nDana Whitfield' })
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
