import { describe, expect, it } from 'vitest'
import { emptyJob } from '../src/shared/resume/job'
import { letterOutline, newLetter } from '../src/shared/resume/letter'
import { isFinished, isWritten, reuseLetter, strayCompany, strayInResume } from '../src/shared/resume/letterReuse'
import { blankData } from '../src/shared/resume/blank'
import type { JobInfo, Letter, ResumeData } from '../src/shared/resume/types'

const job = (company: string, role: string, post = ''): JobInfo => ({ ...emptyJob(), company, role, post })
const BODY = `I am applying for the Office Manager position at Cedar Clinic. I have followed Cedar Clinic's work with rural families since 2019.

At Brightside Dental I ran a front desk that saw 60 patients a day. As an office manager there I cut no-shows by a third with reminder texts.

I would be glad to talk through how I can help Cedar Clinic. Thank you for your time.`
const old: Letter = { to: 'Dana Whitfield\nCedar Clinic', greeting: 'Dear Dana Whitfield,', body: BODY, closing: 'Kind regards,' }
const from = job('Cedar Clinic', 'Office Manager')

describe('starting from an earlier letter', () => {
  it('offers letters somebody wrote, not outlines still to fill in', () => {
    expect(isWritten(old)).toBe(true)
    expect(isWritten(newLetter(letterOutline(from)))).toBe(false)
    expect(isWritten(newLetter())).toBe(false)
    expect(isWritten(undefined)).toBe(false)
  })
  it('lets a short letter go out, but not one with places to fill in', () => {
    const short = newLetter('I am applying for the Office Manager position. I would be glad to talk.')
    expect(isWritten(short)).toBe(false)
    expect(isFinished(short)).toBe(true)
    expect(isFinished(newLetter(letterOutline(from)))).toBe(false)
    expect(isFinished(newLetter(' \n'))).toBe(false)
    expect(isFinished(undefined)).toBe(false)
  })
  it('changes the company, and the role where it is the one applied for', () => {
    const { letter } = reuseLetter(old, from, job('Harbor Dental', 'Practice Coordinator'), '')
    expect(letter.body).toContain('the Practice Coordinator position at Harbor Dental.')
    expect(letter.body).toContain('how I can help Harbor Dental.')
    expect(letter.body).not.toContain('Cedar')
    // What they did before stays what they did.
    expect(letter.body).toContain('As an office manager there I cut no-shows')
  })
  it('leaves the person and address of the other company behind', () => {
    const { letter } = reuseLetter(old, from, job('Harbor Dental', 'Clerk'), '')
    expect(letter).toMatchObject({ to: '', greeting: 'Dear Hiring Manager,', closing: 'Kind regards,' })
    expect(reuseLetter({ ...old, greeting: 'Dear Cedar Clinic team,' }, from, job('Harbor Dental', ''), '').letter.greeting).toBe('Dear Harbor Dental team,')
    for (const anybody of ['Hello,', 'To Whom It May Concern:', 'Dear Recruiting Team,']) expect(reuseLetter({ ...old, greeting: anybody }, from, job('Harbor Dental', ''), '').letter.greeting).toBe(anybody)
  })
  it('asks to read again what was said about the other company', () => {
    const { check } = reuseLetter(old, from, job('Harbor Dental', 'Clerk'), '')
    expect(check).toEqual(['I have followed Harbor Dental\'s work with rural families since 2019.'])
  })
  it('leaves a gap where the new job has no name yet', () => {
    const { letter } = reuseLetter(old, from, job('', ''), '')
    expect(letter.body).toContain('the [Role] position at [Company].')
    expect(letter.greeting).toBe('Dear Hiring Manager,')
  })
  it('gets "a" and "an" right', () => {
    const say = (role: string, text = 'I am applying for a Clerk role. Please consider me as a Clerk.'): string => reuseLetter({ ...old, body: text }, job('X Co', 'Clerk'), job('Y Co', role), '').letter.body
    expect(say('Office Manager')).toBe('I am applying for an Office Manager role. Please consider me as an Office Manager.')
    expect(say('RN')).toContain('an RN role')
    expect(say('UX Designer')).toContain('a UX Designer role')
    expect(say('University Registrar')).toContain('a University Registrar role')
  })
  it('keeps small letters small', () => {
    const { letter } = reuseLetter({ ...old, body: 'I am writing about the office manager position. My RN licence is current.' }, from, job('Harbor Dental', 'RN Case Manager'), '')
    expect(letter.body).toBe('I am writing about the RN case manager position. My RN licence is current.')
  })
  it('keeps history when the other company is one they worked at', () => {
    const { letter } = reuseLetter(old, from, job('Harbor Dental', 'Clerk'), 'Receptionist, Cedar Clinic, 2015')
    expect(letter.body).toContain('Cedar Clinic\'s work with rural families')
  })
  it('knows a company with and without its Inc.', () => {
    const { letter } = reuseLetter({ ...old, body: 'At Cedar Clinic, Inc. people come first. Cedar Clinic grew.' }, job('Cedar Clinic, Inc.', ''), job('Harbor Dental LLC', ''), '')
    expect(letter.body).toBe('At Harbor Dental LLC people come first. Harbor Dental grew.')
  })
  it('only touches whole names', () => {
    const { letter } = reuseLetter({ ...old, body: 'Ramp is where I want to be. Ramping up is quick. The rampart held.' }, job('Ramp', ''), job('Brex', ''), '')
    expect(letter.body).toBe('Brex is where I want to be. Ramping up is quick. The rampart held.')
  })
})

const worked = (subtitle = 'Brightside Dental', summary = ''): ResumeData => {
  const d = blankData()
  return {
    ...d,
    sections: [
      { id: 's', kind: 'text', title: 'Summary', body: summary },
      { id: 'x', kind: 'entries', title: 'Experience', items: [{ id: 'e', title: 'Receptionist', subtitle, date: '2015', location: '', url: '', urlLabel: '', bullets: [] }] }
    ]
  }
}

describe('another company left in the letter', () => {
  const letter: Letter = { ...newLetter('I would love to join Cedar Clinic. Our team wrote it all down in Notion.') }
  it('is found', () => expect(strayCompany(letter, job('Harbor Dental', ''), ['Acme', 'Cedar Clinic, Inc.'], worked())).toBe('Cedar Clinic'))
  it('is found in the greeting too', () => expect(strayCompany({ ...newLetter('Hi'), greeting: 'Dear Acme team,' }, job('Harbor', ''), ['Acme'], worked())).toBe('Acme'))
  it('is not a company they worked at, one the post names, or this one', () => {
    expect(strayCompany(letter, job('Harbor Dental', ''), ['Cedar Clinic'], worked('Cedar Clinic'))).toBeNull()
    expect(strayCompany(letter, job('Harbor Dental', '', 'You know Notion.'), ['Notion'], worked())).toBeNull()
    expect(strayCompany(letter, job('Cedar Clinic', ''), ['cedar clinic', 'Cedar'], worked())).toBeNull()
  })
  it('is not part of another word', () => expect(strayCompany(newLetter('Stripes are in.'), job('A', ''), ['Stripe'], worked())).toBeNull())
  it('is found in a summary or headline that came along with a copy', () => {
    const at = (d: ResumeData, company = 'Harbor Dental'): string | undefined => strayInResume(d, job(company, ''), ['Cedar Clinic', 'Harbor Dental'])?.at
    expect(at(worked(undefined, 'Looking to bring this to Cedar Clinic.'))).toBe('s.body')
    expect(at({ ...worked(), basics: { ...blankData().basics, headline: 'Future office manager at Cedar Clinic' } })).toBe('basics.headline')
    expect(at(worked(undefined, 'Looking to bring this to Cedar Clinic.'), 'Cedar Clinic')).toBeUndefined()
    expect(at(worked('Cedar Clinic', 'Five years at Cedar Clinic.'))).toBeUndefined()
    // The summary is not a reason for its own mistake.
    expect(at(worked(undefined, 'Cedar Clinic. Cedar Clinic.'))).toBe('s.body')
  })
})
