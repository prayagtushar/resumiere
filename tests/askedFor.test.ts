import { describe, expect, it } from 'vitest'
import { answersKept, askedDetails, asksAgain, detailsFor } from '../src/shared/resume/askedFor'
import { signedBy } from '../src/shared/resume/byMail'
import { firstGap, note } from '../src/shared/resume/note'
import { emptyJob } from '../src/shared/resume/job'
import type { FormAnswer } from '../src/shared/ipc'
import type { Entry, ResumeData, ResumeDoc } from '../src/shared/resume/types'

const now = new Date(2026, 11, 28)
const job = (title: string, subtitle: string, date: string): Entry => ({ id: title, title, subtitle, date, location: '', url: '', urlLabel: '', bullets: ['Filed GST returns for 3 branches'] })
const data: ResumeData = {
  basics: { name: 'Meera Nandakumar', headline: 'Accountant', email: 'meera.n@example.com', phone: '98765 43210', location: 'Pune', links: [{ id: 'l', label: 'LinkedIn', url: 'linkedin.com/in/meera-n' }] },
  sections: [
    { id: 's', title: 'Experience', kind: 'entries', items: [job('Accounts Executive', 'Copperleaf Foods', 'Jun 2022 – Present'), job('Accounts Assistant', 'Marigold Motors', 'Jun 2020 – May 2022')] },
    { id: 'e', title: 'Education', kind: 'entries', items: [{ ...job('B.Com', 'Sahyadri College', '2017 – 2020'), bullets: [] }] }
  ]
}
const mail = `Greetings from Orbit Staffing!!

If interested, please share your updated resume to priya.n@orbitstaffing.example along with the below details:
Full Name:
Total Exp:
Relevant Exp:
Current Company:
Current CTC:
Expected CTC:
Notice Period (days):
Current Location:
Reason for change:
Passport number:

Regards,
Priya N`

describe('what a recruiter wants to know in the email', () => {
  it('is read from a list with nothing after the names', () => {
    expect(askedDetails(mail)).toEqual(['Full Name', 'Total Exp', 'Relevant Exp', 'Current Company', 'Current CTC', 'Expected CTC', 'Notice Period (days)', 'Current Location', 'Reason for change', 'Passport number'])
    expect(askedDetails('Kindly mention the below details:\n\n1. Current CTC :\n2. Expected CTC :\n3. Notice Period :\n\nThanks & Regards,\nOm')).toEqual(['Current CTC', 'Expected CTC', 'Notice Period'])
    expect(askedDetails('Please reply with the following details and your updated profile.\nTotal years of experience\nCurrent CTC\nExpected CTC\nNotice period\nYou can also refer your friends.')).toEqual(['Total years of experience', 'Current CTC', 'Expected CTC', 'Notice period'])
    expect(askedDetails('Send your CV with below details: 1) Total Experience: 2) CTC: 3) ECTC: 4) NP:')).toEqual(['Total Experience', 'CTC', 'ECTC', 'NP'])
  })
  it('and from a sentence', () => {
    expect(askedDetails('Send your resume to hr@lotus.example and mention your current & expected salary and notice period.')).toEqual(['Current salary', 'Expected salary', 'Notice period'])
    expect(askedDetails('To apply, email your resume and include your salary requirements and availability.')).toEqual(['Salary requirements', 'Availability'])
  })
  it('is not what the job itself is like', () => {
    for (const post of [
      'Notice Period: 15 days\nExperience: 3 to 6 Years\nCTC: 8 LPA\nLocation: Pune',
      'We offer a salary depending on your current salary.',
      'Send your resume today.\nQualifications\n- B.Com\n- Excel',
      'You will need relevant experience and open availability, including weekends.',
      'Apply online. The start date is flexible.',
      ''
    ])
      expect(askedDetails(post), post).toEqual([])
  })
})

describe('the answers', () => {
  const saved: FormAnswer[] = [
    { id: '1', ask: 'Notice period', say: '30 days' },
    { id: '2', ask: 'Desired salary', say: '9 LPA' }
  ]
  it('come from the resume and from what was answered before; the rest is a gap', () => {
    expect(Object.fromEntries(detailsFor(mail, data, saved, now).map((d) => [d.ask, d.say]))).toEqual({
      'Full Name': 'Meera Nandakumar',
      'Total Exp': '6 years 6 months',
      'Relevant Exp': expect.stringMatching(/^\d years$/),
      'Current Company': 'Copperleaf Foods',
      'Current CTC': '[current CTC]',
      'Expected CTC': '9 LPA',
      'Notice Period (days)': '30 days',
      'Current Location': 'Pune',
      'Reason for change': '[reason for change]',
      'Passport number': '[passport number]'
    })
  })
  it('are never given away because a post asks: an ID number, an address or a reference stays a gap', () => {
    const own: FormAnswer[] = [
      { id: '1', ask: 'Passport number', say: 'Z1234567' },
      { id: '2', ask: 'Street address', say: '18 Alder Lane, Pune' },
      { id: '3', ask: 'Date of birth', say: '4 May 1996' },
      { id: '4', ask: 'Reference', say: 'Ana Ruiz, 98765 43211' }
    ]
    const post = 'Send your CV with the below details:\nCurrent CTC:\nPassport number:\nStreet address:\nDate of birth:\nReference:'
    expect(askedDetails(post)).toHaveLength(5)
    for (const { ask, say } of detailsFor(post, data, own, now)) expect(say, ask).toMatch(/^\[.+\]$/)
  })
  it('say nothing about years the resume doesn’t', () => {
    const loose = { ...data, sections: [{ ...data.sections[0], items: [job('Accountant', 'Marigold Motors', '2020 – 2024'), job('Clerk', 'Copperleaf Foods', '')] } as ResumeData['sections'][number]] }
    const ask = 'Send your resume with the below details:\nTotal Experience:\nCurrent Company:\nCurrent CTC:'
    expect(detailsFor(ask, loose, [], now).map((d) => d.say)).toEqual(['[total experience]', '[current company]', '[current CTC]'])
    const years = { ...loose, sections: [{ ...loose.sections[0], items: [job('Accountant', 'Marigold Motors', '2020 – 2024')] } as ResumeData['sections'][number]] }
    expect(detailsFor(ask, years, [], now)[0].say).toBe('4 years')
  })
  it('count the total and what is relevant the same way', () => {
    const ask = 'Send your resume with the below details:\nTotal Experience:\nRelevant Experience:\nCurrent CTC:'
    const told = (...dates: string[]): string[] => detailsFor(ask, { ...data, sections: [{ ...data.sections[0], items: dates.map((d) => job('Accountant', 'Marigold Motors', d)) } as ResumeData['sections'][number]] }, [], now).slice(0, 2).map((d) => d.say)
    expect(told('Jan 2020 – Dec 2022')).toEqual(['3 years', '3 years'])
    expect(told('Jan 2025 – Present')).toEqual(['1 year 11 months', '1 year'])
    expect(told('Jul 2023 – Present', 'Jan 2021 – Jun 2023')).toEqual(['5 years 11 months', '5 years'])
  })
  it('go into the email, which greets who signed the mail', () => {
    const doc = { format: 'resume-builder', version: 1, template: 'classic', font: null, data, job: { ...emptyJob(), company: 'Suryodaya Infratech', role: 'Accounts Executive', post: mail } } as ResumeDoc
    const { body } = note('apply', doc, saved)
    expect(body).toMatch(/^Dear Priya N,\n\nI would like to apply/)
    expect(body).toContain('The details you asked for:\n- Full Name: Meera Nandakumar\n- Total Exp: ')
    expect(body.indexOf('- Notice Period (days): 30 days')).toBeLessThan(body.indexOf('I would be glad to tell you more.'))
    expect(body.slice(...firstGap(body)!)).toBe('[current CTC]')
    // Under a finished letter too.
    const letter = { to: '', greeting: 'Dear Ms. Priya,', body: 'I keep the books of three branches.', closing: 'Sincerely,' }
    expect(note('apply', { ...doc, letter }, saved).body).toMatch(/^Dear Ms\. Priya,[\s\S]+98765 43210\n\nThe details you asked for:\n- Full Name/)
    expect(note('apply', { ...doc, job: { ...doc.job!, post: 'Send your resume to hr@lotus.example.' } }, saved).body).not.toContain('asked for')
  })
  it('that will be asked again are kept: pay, notice and place', () => {
    const body = '- Full Name: Meera\n- Current CTC: 6.5 LPA\n- Expected CTC: 10 LPA\n- Notice Period (days): [notice period]\n- Reason for change: Closer to home'
    let n = 0
    expect(answersKept(saved, mail, body, () => `n${++n}`)).toEqual([saved[0], { id: '2', ask: 'Desired salary', say: '10 LPA' }, { id: 'n1', ask: 'Current CTC', say: '6.5 LPA' }])
    expect(answersKept(saved, mail, '- Expected CTC: 9 LPA', () => 'x')).toBe(saved)
    expect([asksAgain(mail), asksAgain('Send your resume.')]).toEqual([true, false])
  })
})

describe('who signed it', () => {
  it('is a person, or nobody', () => {
    expect(signedBy('… to apply.\n\nRegards,\nPriya N')).toBe('Priya N')
    expect(signedBy('Thanks & Regards,\nMohammed Rafi | Senior Recruiter\nOrbit Staffing')).toBe('Mohammed Rafi')
    expect(signedBy('Best regards\nAna Ruiz')).toBe('Ana Ruiz')
    for (const post of ['Regards,\nHR Team', 'Warm Regards,\nOrbit Staffing Services', 'Thank you for reading.\nApply today', 'Kind regards to all.\nWe look forward', 'No name here.']) expect(signedBy(post), post).toBe('')
  })
})
