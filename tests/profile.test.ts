import { describe, expect, it } from 'vitest'
import { draftAbout, draftHeadline } from '../src/shared/resume/draft'
import { profilePieces } from '../src/shared/resume/pieces'
import { samples } from '../src/shared/resume/samples'
import type { Entry, ResumeData, Section } from '../src/shared/resume/types'

const now = new Date(2026, 11, 28)
const job = (title: string, subtitle: string, date: string, bullets: string[]): Entry => ({ id: title + date, title, subtitle, date, location: '', url: '', urlLabel: '', bullets })
const work: Section = {
  id: 'w',
  title: 'Experience',
  kind: 'entries',
  items: [
    job('Accounts Executive, North', 'Copperleaf Foods', 'Jun 2022 – Present', ['File GST and TDS returns for 3 branches every month', '**Cut** the month-end close from 9 days to 4', 'Answer [how many] calls a day']),
    job('Accounts Assistant', 'Marigold Motors', 'Jun 2020 – May 2022', ['Matched 1,200 invoices a month in Tally, with an error rate under 1%'])
  ]
}
const skills: Section = { id: 'k', title: 'Skills', kind: 'skills', items: [{ id: 'a', label: 'Tools', value: 'Tally Prime, Excel, Zoho Books' }, { id: 'b', label: 'Work', value: 'GST, TDS, bank reconciliation' }] }
const data = (sections: Section[], headline = ''): ResumeData => ({ basics: { name: 'Meera Nandakumar', headline, email: 'meera@example.com', phone: '98765 43210', location: 'Pune', links: [] }, sections })

describe('the headline of a profile', () => {
  it('says the job, what somebody works with and their best result', () => {
    expect(draftHeadline(data([work, skills]), now)).toBe('Accounts Executive at Copperleaf Foods | Tally Prime, GST, Excel | Cut the month-end close from 9 days to 4')
  })
  it('never has more signs than LinkedIn takes', () => {
    const long = data([{ ...work, items: [job('Senior Accounts and Finance Executive for Regional Operations', 'Copperleaf Foods and Beverages Manufacturing Company of Western India', '2022 – Present', ['Cut the month-end close from 9 days to 4 by matching the bank statements every single day'])] } as Section, skills])
    expect(draftHeadline(long, now).length).toBeLessThanOrEqual(220)
    for (const [id, d] of Object.entries(samples)) expect(draftHeadline(d).length, id).toBeLessThanOrEqual(220)
  })
  it('makes do with little', () => {
    const past = data([{ ...work, items: [job('Cashier', 'Big Basket Mart', '2019 – 2021', [])] } as Section], 'Cashier looking for evenings')
    expect(draftHeadline(past, now)).toBe('Cashier looking for evenings')
    expect(draftHeadline(data([]), now)).toBe('')
  })
})

describe('the text about you', () => {
  it('is the summary, or a sentence made of the last job, then what was done and what with', () => {
    expect(draftAbout(data([work, skills]), now)).toBe(
      'I am an accounts executive with 6 years of experience, now at Copperleaf Foods.\n\nSome of what I have done:\n• Matched 1,200 invoices a month in Tally, with an error rate under 1%\n• File GST and TDS returns for 3 branches every month\n• Cut the month-end close from 9 days to 4\n\nWhat I work with: Tally Prime, GST, Excel, TDS, Zoho Books, bank reconciliation'
    )
    const summary: Section = { id: 's', title: 'Summary', kind: 'text', body: 'Accountant who **likes** a tidy ledger.' }
    expect(draftAbout(data([summary, work, skills]), now)).toMatch(/^Accountant who likes a tidy ledger\.\n\nSome of what/)
    expect(draftAbout(data([{ ...summary, body: 'Accountant with [number] years.' } as Section, work]), now)).toMatch(/^I am an accounts executive/)
  })
  it('fits where 1,000 signs are allowed, and has no gaps, marks or hidden parts', () => {
    for (const [id, d] of Object.entries(samples)) {
      const about = draftAbout(d)
      expect(about.length, id).toBeLessThanOrEqual(1000)
      expect(about, id).not.toMatch(/\*\*|\[|undefined/)
    }
    expect(draftAbout(data([{ ...work, hidden: true }, skills]), now)).not.toContain('Copperleaf')
  })
})

describe('in the window for online forms', () => {
  it('both are there to copy, and nothing where there is nothing to say', () => {
    const [group] = profilePieces(data([work, skills]))
    expect([group.title, group.items[0].long.map((p) => p.label)]).toEqual(['For your LinkedIn profile', ['Headline', 'About']])
    expect(profilePieces(data([]))).toEqual([])
    // One sentence says no more than the headline does.
    expect(profilePieces(data([{ ...work, items: [job('Cashier', 'Big Basket Mart', '2024 – Present', [])] } as Section]))[0].items[0].long.map((p) => p.label)).toEqual(['Headline'])
  })
})
