import { describe, expect, it } from 'vitest'
import { townOnly } from '../src/shared/resume/address'
import { aiText } from '../src/shared/resume/exports'
import { aiImport, parseResumeText } from '../src/shared/resume/importer'
import { isPersonal, isSecret, withoutPersonal } from '../src/shared/resume/personal'
import { redactContacts } from '../src/shared/resume/redact'
import type { ResumeData } from '../src/shared/resume/types'
import { leftOut, toWebPage } from '../src/shared/resume/webpage'

/** An invented person, with all that such a section can have. */
const text = `Rahul Verma
rahul@mail.test | 98765 43210 | Pune, Maharashtra

EXPERIENCE
Cashier, Big Basket Mart, 2016 – 2018
• Closed the till

PERSONAL DETAILS
Father's Name: Ramesh Kumar
Date of Birth: 14/08/1996
Marital Status: Single
Permanent Address: Flat 7, Green Meadows, Ambala Road, Karnal, Haryana - 132001
Passport No: Z1234567
Aadhaar No: 1234 5678 9012
PAN: ABCDE1234F
Languages Known: English, Hindi`
const data = parseResumeText(text, false)
const PRIVATE = /Ramesh|14\/08|1996|Single|Flat 7|Green Meadows|Ambala Road|132001|Z1234567|1234 5678|ABCDE/

describe('what is private about someone', () => {
  it('stays in the resume, and out of a web page', () => {
    expect(JSON.stringify(data)).toMatch(/Green Meadows/)
    const page = toWebPage(data)
    expect(page).not.toMatch(PRIVATE)
    expect(page).toContain('Languages Known: English, Hindi')
    expect(leftOut(data)).toBe('your phone number and your personal details')
    expect(leftOut({ ...data, sections: [] })).toBe('your phone number')
    // Nothing else in the section: it goes too.
    const only: ResumeData = { ...data, sections: [{ id: 'p', kind: 'list', title: 'Personal Details', items: [{ id: 'a', text: 'Gender: Male' }] }] }
    expect(withoutPersonal(only).sections).toEqual([])
  })

  it('goes to no AI: not with the resume, nor with a file to be sorted', () => {
    expect(aiText(data)).not.toMatch(PRIVATE)
    const { prompt, read } = aiImport(text, data.basics)
    expect(prompt).not.toMatch(/14\/08|Flat 7|Green Meadows|Ambala Road|132001|Z1234567|1234 5678|ABCDE/)
    expect(prompt).toContain('Karnal')
    // And comes back whole.
    const lines = prompt.split('\n').filter((l) => /^(?:Date|Permanent|Passport|Aadhaar|PAN)/.test(l))
    const back = read({ basics: { name: '', headline: '', email: '', phone: '', location: '', links: [] }, sections: [{ title: 'Personal', kind: 'list', body: '', entries: [], skills: [], items: lines }] })
    expect(back.sections[0]).toMatchObject({ items: ['Date of Birth: 14/08/1996', 'Permanent Address: Flat 7, Green Meadows, Ambala Road, Karnal, Haryana - 132001', 'Passport No: Z1234567', 'Aadhaar No: 1234 5678 9012', 'PAN: ABCDE1234F'].map((t) => ({ text: t })) })
  })

  it('is hidden in LaTeX and Markdown too, and over more lines', () => {
    for (const t of [
      '\\textbf{Date of Birth:} 14 August 1996 \\\\',
      '- **DOB:** 14th Aug 1996',
      'Born on 14 August 1996',
      '\\item Permanent Address: Flat 7, Green Meadows, Ambala Road, Karnal',
      'Address for Correspondence:\nFlat 7, Green Meadows,\nAmbala Road,\nKarnal',
      'Passport number: Z1234567',
      'Passport\t: Z 1234567',
      'SSN: 123-45-6789',
      'National Insurance number: QQ 12 34 56 C'
    ])
      expect([t, redactContacts(t).text.match(/14|1996|Flat 7|Green Meadows|Ambala|1234567|6789|34 56/)?.[0]]).toEqual([t, undefined])
    // Words that only look like a label.
    for (const t of ['Address customer complaints within 24 hours, by phone or email', 'Issued 12,000 passports a year', 'Born to lead: ran 3 teams', 'Pan-India team of 1200']) expect(redactContacts(t).text).toBe(t)
  })

  it('is told from what only sounds like it', () => {
    for (const t of ['Passport No: Z1234567', 'Aadhaar: 1234 5678 9012', 'PAN: ABCDE1234F', 'Driving Licence No: MH12 20110012345']) expect([t, isSecret(t)]).toEqual([t, true])
    for (const t of ['Passport office clerk, 2019', 'Pan-India sales', 'Driving licence: LMV']) expect([t, isSecret(t)]).toEqual([t, false])
    for (const t of ['Nationality: Indian', 'Languages Known: English', 'Category management for 12 stores', 'Aged care worker']) expect([t, isPersonal(t)]).toEqual([t, false])
  })
})

it('leaves out what it can’t place between a house and a town', () => {
  expect(townOnly('18 Alder Lane, Westwood Gardens, Pune')).toBe('Pune')
  expect(townOnly('Flat 7, Green Meadows, Ambala Road, Karnalpur, Haryana - 132001')).toBe('Karnalpur, Haryana')
  expect(townOnly('Flat 7, Green Meadows, Karnalpur')).toBe('Karnalpur')
  expect(townOnly('18 Alder Lane, Grass Valley, CA 95945')).toBe('Grass Valley, CA')
  expect(townOnly('Grass Valley, CA')).toBe('Grass Valley, CA')
})
