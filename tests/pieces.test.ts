import { describe, expect, it } from 'vitest'
import { formPieces } from '../src/shared/resume/pieces'
import type { ResumeData } from '../src/shared/resume/types'

const data = (over: Partial<ResumeData['basics']> = {}): ResumeData => ({
  basics: { name: 'Jane Doe', headline: 'Office Manager', email: 'jane@example.com', phone: '(555) 010-0199', location: 'Seattle, WA 98101', links: [{ id: 'l', label: '', url: 'linkedin.com/in/jane' }, { id: 'g', label: 'Site', url: 'https://jane.example' }], ...over },
  sections: [
    { id: 's', kind: 'text', title: 'Summary', body: 'Runs a **calm** front desk.\n\nSpeaks Spanish.' },
    {
      id: 'x', kind: 'entries', title: 'Experience', items: [
        { id: 'a', title: 'Office Manager', subtitle: 'Brightside Dental', date: 'Jan 2019 – Present', location: 'Tacoma, WA', url: '', urlLabel: '', bullets: ['Cut no-shows by **a third**', 'Set up [billing](https://b.example)', ''] },
        { id: 'b', title: 'Receptionist', subtitle: '', date: 'Summer 2015', location: '', url: '', urlLabel: '', bullets: [''] },
        { id: 'h', title: 'Secret', subtitle: 'Hidden Inc', date: '', location: '', url: '', urlLabel: '', bullets: [''], hidden: true }
      ]
    },
    { id: 'e', kind: 'entries', title: 'Education', items: [{ id: 'c', title: 'BA, Biology', subtitle: 'State University', date: '2011 - 2015', location: '', url: '', urlLabel: '', bullets: [''] }] },
    { id: 'k', kind: 'skills', title: 'Skills', items: [{ id: '1', label: 'Tools', value: 'Excel, QuickBooks (Online, Desktop); Epic' }, { id: '2', label: 'Languages', value: 'Spanish' }] },
    { id: 'c', kind: 'list', title: 'Certifications', items: [{ id: '3', text: 'CPR (2024)' }] },
    { id: 'n', kind: 'text', title: 'Notes', body: 'Not shown', hidden: true }
  ]
} as ResumeData)
const group = (title: string, d = data()) => formPieces(d).find((g) => g.title === title)!
const words = (title: string, d = data()): string[] => group(title, d).items.flatMap((i) => i.small.map((p) => p.text))

describe('pieces for online forms', () => {
  it('has the contact details one by one, links in full', () => {
    expect(words('Contact')).toEqual(['Jane', 'Doe', 'Jane Doe', 'jane@example.com', '(555) 010-0199', 'Seattle', 'WA', '98101', 'Seattle, WA 98101', 'https://linkedin.com/in/jane', 'https://jane.example'])
    expect(group('Contact').items[0].small.map((p) => p.label)).toEqual(['First name', 'Last name', 'Full name', 'Email', 'Phone', 'City', 'State', 'Zip code', 'Location', 'LinkedIn', 'Site'])
  })
  it('tells the street, the town and the code of an address apart', () => {
    const at = (location: string): string[] => group('Contact', data({ name: '', location, links: [], email: '', phone: '' })).items[0].small.slice(0, -1).map((p) => `${p.label}: ${p.text}`)
    expect(at('B-204, Sai Residency, Sector 21, Gurugram, Haryana – 122016')).toEqual(['Street: B-204, Sai Residency, Sector 21', 'City: Gurugram', 'State: Haryana', 'PIN code: 122016'])
    expect(at('Kochi, Kerala, India')).toEqual(['City: Kochi', 'State: Kerala', 'Country: India'])
    expect(at('18 Alder Lane, Reno, NV 89501')).toEqual(['Street: 18 Alder Lane', 'City: Reno', 'State: NV', 'Zip code: 89501'])
    expect(at('Flat 2, 18 Mill Road, Leeds LS1 4AP')).toEqual(['Street: Flat 2, 18 Mill Road', 'City: Leeds', 'Postcode: LS1 4AP'])
  })
  it('offers two phone numbers one by one', () => {
    const contact = group('Contact', data({ phone: '98765 43210 / +91 91234 56780' })).items[0].small
    expect(contact.filter((p) => /phone/i.test(p.label))).toEqual([{ label: 'Phone', text: '98765 43210' }, { label: 'Second phone', text: '+91 91234 56780' }])
  })
  it('splits names people really have', () => {
    const name = (n: string): string[] => group('Contact', data({ name: n, location: '', links: [], email: '', phone: '' })).items[0].small.map((p) => p.text)
    expect(name('Mary Ann Smith')).toEqual(['Mary', 'Ann', 'Smith', 'Mary Ann Smith'])
    expect(name('Ludwig van Beethoven')).toEqual(['Ludwig', 'van Beethoven', 'Ludwig van Beethoven'])
    expect(name('Maria de la Cruz')).toEqual(['Maria', 'de la Cruz', 'Maria de la Cruz'])
    expect(name('John Smith Jr.')).toEqual(['John', 'Smith', 'John Smith Jr.'])
    expect(name('Jane Doe, RN, BSN')).toEqual(['Jane', 'Doe', 'Jane Doe'])
    expect(name('Cher')).toEqual(['Cher'])
    // Set in capitals on the resume, which no form wants.
    expect(name('MARIA DE LA CRUZ, RN')).toEqual(['Maria', 'de la Cruz', 'Maria de la Cruz'])
    expect(name('JT MILLER')).toEqual(['JT', 'Miller', 'JT Miller'])
    // A title in front and letters behind are no part of it.
    for (const n of ['Dr. Jane Doe', 'Jane Doe RN', 'Jane Doe PhD', 'Jane Doe MBA PMP', 'DR JANE DOE', 'Prof. Jane Doe, PhD', 'Ms Jane Doe M.Sc.']) expect([n, name(n)]).toEqual([n, ['Jane', 'Doe', 'Jane Doe']])
    expect(name('Dr Dre')).toEqual(['Dr', 'Dre', 'Dr Dre'])
    expect(name('Er Ling Ma')).toEqual(['Er', 'Ling', 'Ma', 'Er Ling Ma'])
  })
  it('leaves a place it can’t split alone', () => {
    const at = (location: string): string[] => group('Contact', data({ name: '', location, links: [], email: '', phone: '' }))?.items[0].small.map((p) => p.text) ?? []
    expect(at('Leeds, UK')).toEqual(['Leeds', 'UK', 'Leeds, UK'])
    expect(at('Remote')).toEqual(['Remote'])
    expect(at('')).toEqual([])
  })
  it('takes a job apart, dates too, and drops the marks', () => {
    const [job, second, ...rest] = group('Experience').items
    expect(job.small).toEqual([
      { label: 'Job title', text: 'Office Manager' },
      { label: 'Company', text: 'Brightside Dental' },
      { label: 'Location', text: 'Tacoma, WA' },
      { label: 'From', text: 'Jan 2019' },
      { label: 'To', text: 'Present' }
    ])
    expect(job.long).toEqual([{ label: 'Description', text: '- Cut no-shows by a third\n- Set up billing (b.example)' }])
    expect(second).toEqual({ small: [{ label: 'Job title', text: 'Receptionist' }, { label: 'Date', text: 'Summer 2015' }], long: [] })
    expect(rest).toEqual([])
  })
  it('names the parts of a school by what they are', () => {
    expect(group('Education').items[0].small.map((p) => p.label)).toEqual(['Degree', 'School', 'From', 'To'])
  })
  it('lists skills one by one, and all together', () => {
    expect(words('Skills')).toEqual(['Excel', 'QuickBooks (Online, Desktop)', 'Epic', 'Spanish'])
    expect(group('Skills').all).toBe('Excel, QuickBooks (Online, Desktop), Epic, Spanish')
  })
  it('keeps longer text whole, and leaves out what is hidden', () => {
    expect(group('Summary').items[0].long[0].text).toBe('Runs a calm front desk.\n\nSpeaks Spanish.')
    expect(group('Certifications').items[0].long).toEqual([{ label: 'Certifications', text: 'CPR (2024)' }])
    expect(formPieces(data()).map((g) => g.title)).toEqual(['Contact', 'Summary', 'Experience', 'Education', 'Skills', 'Certifications'])
  })
  it('takes each reference apart, though the resume leaves them out', () => {
    const d = data()
    const lines = [
      'Meera Shah, Store Manager, Big Basket Mart, 404-555-0126, meera@mail.test',
      'Dr. Tom Beck – Copper Kettle – Head Chef – 98765 43210',
      'Ana Ruiz, Cedar Clinic, Phone: (555) 010-0142',
      'Lee Park | Professor | Physics Dept, State University | lee@uni.test'
    ]
    d.sections.push({ id: 'r', kind: 'list', title: 'References', hidden: true, items: lines.map((text, i) => ({ id: `r${i}`, text })) })
    const last = formPieces(d).at(-1)!
    expect(last.title).toBe('References')
    expect(last.items.map((i) => Object.fromEntries(i.small.map((x) => [x.label, x.text])))).toEqual([
      { Name: 'Meera Shah', 'Job title': 'Store Manager', Company: 'Big Basket Mart', Phone: '404-555-0126', Email: 'meera@mail.test' },
      { Name: 'Dr. Tom Beck', 'Job title': 'Head Chef', Company: 'Copper Kettle', Phone: '98765 43210' },
      { Name: 'Ana Ruiz', Company: 'Cedar Clinic', Phone: '(555) 010-0142' },
      { Name: 'Lee Park', 'Job title': 'Professor', Company: 'Physics Dept, State University', Email: 'lee@uni.test' }
    ])
    expect(last.items[0].long).toEqual([{ label: 'Reference', text: lines[0] }])
    // Shown on the resume, they still come once.
    d.sections.at(-1)!.hidden = false
    expect(formPieces(d).filter((g) => g.title === 'References')).toHaveLength(1)
    d.sections.at(-1)!.hidden = true
    for (const s of d.sections) if (s.id === 'r' && s.kind === 'list') s.items = [{ id: 'x', text: 'Available on request' }]
    expect(formPieces(d).some((g) => g.title === 'References')).toBe(false)
  })
})
