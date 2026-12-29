import { describe, expect, it } from 'vitest'
import { emptyJob } from '../src/shared/resume/job'
import { letterOutline, newLetter } from '../src/shared/resume/letter'
import { employersOf, goesAlong, isFinished, isWritten, reuseLetter, strayCompany, strayInResume } from '../src/shared/resume/letterReuse'
import { toMarkdown } from '../src/shared/resume/exports'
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
    for (const gap of [{ greeting: 'Dear [Name],' }, { to: '[Company]' }, { closing: '[Your name]' }]) expect(isFinished({ ...short, ...gap })).toBe(false)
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

describe('a company that goes by a short name', () => {
  const said = (body: string, was: string, now: string, resume = ''): { body: string; check: string[]; stray: string | null } => {
    const { letter, check } = reuseLetter(newLetter(body), job(was, ''), job(now, ''), resume)
    return { body: letter.body, check, stray: strayCompany(letter, job(now, ''), [was], worked()) }
  }
  it('gets the new name there too, and is asked about', () => {
    expect(said('I would like to work at Marlow International. I have stayed at Marlow hotels since I was a child, and what I admire about Marlow is its staff.', 'Marlow International', 'Harbor Worldwide')).toEqual({
      body: 'I would like to work at Harbor Worldwide. I have stayed at Harbor Worldwide hotels since I was a child, and what I admire about Harbor Worldwide is its staff.',
      check: ['I would like to work at Harbor Worldwide.', 'I have stayed at Harbor Worldwide hotels since I was a child, and what I admire about Harbor Worldwide is its staff.'],
      stray: null
    })
    expect(said('Northwind Foods buys here. Northwind opened a store.', 'NORTHWIND FOODS', 'Alder Foods').body).toBe('Alder Foods buys here. Alder Foods opened a store.')
    expect(said('The University of Westbrook teaches well. Westbrook has a strong record.', 'University of Westbrook', 'Larkfield College').body).toBe('The Larkfield College teaches well. Larkfield College has a strong record.')
  })
  it('is left where it means something else', () => {
    expect(said('I grew up in Cedar Rapids. Cedar Clinic is close.', 'Cedar Clinic', 'Harbor Dental').body).toBe('I grew up in Cedar Rapids. Harbor Dental is close.')
    expect(said('I ran the Marlow branch of Alder. Marlow International is known.', 'Marlow International', 'Harbor', 'Alder, Marlow, 2019').body).toBe('I ran the Marlow branch of Alder. Harbor is known.')
  })
  it('is a slip in a letter, but not when it is this company', () => {
    const stray = (body: string, own: string, others: string[]): string | null => strayCompany(newLetter(body), job(own, ''), others, worked())
    expect(stray('What I admire about Marlow is its staff.', 'Harbor Worldwide', ['Marlow International'])).toBe('Marlow International')
    expect(stray('I would love to join Harbor House.', 'Harbor House', ['Harbor Foods', 'Harbor'])).toBeNull()
    expect(stray('I grew up in Cedar Rapids.', 'Harbor House', ['Cedar Clinic'])).toBeNull()
  })
})

describe('a company that is also the name of a tool on the resume', () => {
  const tools = (value: string, title = 'Marketing Assistant'): ResumeData => {
    const d = worked('Juniper Foods')
    const [summary, jobs] = d.sections
    return { ...d, sections: [summary, { ...jobs, items: [{ ...(jobs.kind === 'entries' ? jobs.items[0] : null)!, title }] } as (typeof d.sections)[number], { id: 'k', kind: 'skills', title: 'Skills', items: [{ id: 'k1', label: 'Tools', value }] }] }
  }
  const again = (company: string, body: string, data: ResumeData): { all: string; stray: string | null; left: string | null } => {
    const was = { ...newLetter(body), greeting: `Dear ${company} team,` }
    const { letter } = reuseLetter(was, job(company, ''), job('Harbor Dental', ''), toMarkdown(data), employersOf(data))
    return { all: `${letter.greeting} ${letter.body}`, stray: strayCompany(letter, job('Harbor Dental', ''), [company], data), left: strayCompany(was, job('Harbor Dental', ''), [company], data) }
  }
  it('is still changed, and is a slip when it stays', () => {
    expect(again('Google', 'I am applying for the Analyst position at Google. Google’s maps are the best.', tools('Google Analytics, Canva'))).toEqual({
      all: 'Dear Harbor Dental team, I am applying for the Analyst position at Harbor Dental. Harbor Dental’s maps are the best.',
      stray: null,
      left: 'Google'
    })
    // A job with the name in its title was at somebody else’s.
    expect(again('Google', 'I would love to join Google.', tools('Canva', 'Google Ads Specialist')).all).toContain('join Harbor Dental.')
  })
  it('keeps the tool', () => {
    expect(again('Google', 'I built twelve dashboards in Google Analytics.', tools('Google Analytics')).all).toContain('dashboards in Google Analytics.')
    expect(again('Microsoft', 'I build models in Microsoft Excel. I would love to join Microsoft.', tools('Excel')).all).toContain('I build models in Microsoft Excel. I would love to join Harbor Dental.')
    const { all, stray, left } = again('Salesforce', 'As a Salesforce administrator I kept our Salesforce clean, and I have five years of Salesforce experience. I would like to grow at Salesforce, and Salesforce is known for its people.', tools('Salesforce, Excel'))
    expect(all).toContain('As a Salesforce administrator I kept our Salesforce clean, and I have five years of Salesforce experience. I would like to grow at Harbor Dental, and Harbor Dental is known for its people.')
    expect([stray, left]).toEqual([null, 'Salesforce'])
    expect(strayCompany(newLetter('I know Excel, Salesforce and Canva.'), job('Harbor Dental', ''), ['Salesforce'], tools('Salesforce'))).toBeNull()
  })
  it('stays where the resume says the same', () => {
    const d = tools('Canva')
    const jobs = d.sections[1]
    if (jobs.kind === 'entries') jobs.items[0].bullets = ['Moved our bookings from Oracle to Canva']
    const { all, stray, left } = again('Oracle', 'I moved the bookings from Oracle to Canva. I would love to join Oracle.', d)
    expect(all).toContain('I moved the bookings from Oracle to Canva. I would love to join Harbor Dental.')
    expect([stray, left]).toEqual([null, 'Oracle'])
  })
  it('doesn’t go along to the next application', () => {
    const along = (body: string): boolean => goesAlong(newLetter(body), 'Harbor Dental', toMarkdown(tools('Google Analytics, Excel')), employersOf(tools('Google Analytics, Excel')))
    expect(along('I would love to join Google.')).toBe(false)
    expect(along('At Juniper Foods I built dashboards in Google Analytics, and I am good at Excel.')).toBe(true)
  })
  it('is one they worked at wherever the resume says so', () => {
    const at = (title: string, subtitle: string): string => {
      const d = tools('Canva', title)
      const [, jobs] = d.sections
      if (jobs.kind === 'entries') jobs.items[0].subtitle = subtitle
      return employersOf(d)
    }
    for (const [title, subtitle] of [['Receptionist', 'Cedar Clinic'], ['Cedar Clinic', 'Receptionist'], ['Receptionist at Cedar Clinic', ''], ['Receptionist, Cedar Clinic', 'Portland']]) expect(at(title, subtitle), title).toContain('Cedar Clinic')
    expect(at('Google Ads Specialist', 'Juniper Foods')).not.toContain('Google')
    const list = (title: string, text: string): string => employersOf({ ...tools('Canva'), sections: [{ id: 'l', kind: 'list', title, items: [{ id: 'l1', text }] }] })
    expect(list('Education', 'BA English, Lakeside University, 2014')).toContain('Lakeside University')
    expect(list('Certifications', 'Google Analytics, 2024')).toBe('')
  })
})

describe('a letter in the resume a new application starts from', () => {
  const along = (letter: Partial<Letter>, company = 'Cedar Clinic'): boolean => goesAlong({ ...newLetter('I am looking for work at a front desk. At Brightside Dental I saw 60 patients a day in Excel.'), ...letter }, company, 'Receptionist, Brightside Dental. Excel')
  it('goes along when it was written to nobody in particular, or to them', () => {
    expect(along({})).toBe(true)
    expect(along({ greeting: 'Hello,' })).toBe(true)
    expect(along({ body: 'I would love to join Cedar Clinic as an Office Manager.', to: 'Ana Ruiz', greeting: 'Dear Ana Ruiz,' })).toBe(true)
    expect(along({ body: 'On Monday I can start. I speak English. [Name the Company here.]' })).toBe(true)
  })
  it('stays when it was written to somebody else', () => {
    expect(along({ body: 'I am applying for the Office Manager position at Harbor House.' })).toBe(false)
    expect(along({ to: 'Ms. Ana Ruiz\nHarbor House' })).toBe(false)
    expect(along({ greeting: 'Dear Ms. Ruiz,' })).toBe(false)
  })
})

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
