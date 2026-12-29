import { describe, expect, it } from 'vitest'
import { townOnly } from '../src/shared/resume/address'
import { aiText } from '../src/shared/resume/exports'
import { aiImport, parseResumeText } from '../src/shared/resume/importer'
import { isPersonal, isSecret, withoutPersonal } from '../src/shared/resume/personal'
import { refereesOf } from '../src/shared/resume/referees'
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

  it('is hidden however the number is called, and both sides agree on what one is', () => {
    const numbers = [
      'Passport #12345678',
      'Passport # Z1234567',
      '\\textbf{Passport \\#:} Z1234567',
      'Passport: 123456789',
      'Passport No. K-1234567',
      'Aadhaar#1234 5678 9012',
      'Aadhar (UID): 1234-5678-9012',
      'Aadhaar Card (UIDAI) No. - 1234 5678 9012',
      'pan no. - abcde1234f',
      'Pan Card Number is ABCDE1234F',
      'SSN 123-45-6789',
      'Driver’s license D1234567',
      'Driving Licence: MORGA657054SM9IJ',
      'Voter ID: ABC1234567',
      'Driving Licence No. MH 12 20110012345',
      'Emirates ID: 784-1990-1234567-1',
      'CNIC: 35202-1234567-1'
    ]
    for (const t of numbers) expect([t, isSecret(t), redactContacts(t).text.match(/\d{4}|657054/)?.[0]]).toEqual([t, true, undefined])
    for (const [t, number] of [['Passport (Indian), valid until 2031: ', 'Z1234567'], ['PAN (India), linked: ', 'ABCDE1234F'], ['My Aadhaar, as asked: ', '1234 5678 9012']]) expect([t, isSecret(t + number), redactContacts(t + number).text]).toEqual([t, true, `${t}<id>`])
    const none = ['Passport 2015 – 2025', 'Passport office clerk, 2019', 'SSN College of Engineering, 2015-2019', 'B.E. Civil, 2015 - 2019', 'Flew with Emirates 2016-2019', 'Processed 12,000 passports', 'Pan-India team of 1200', 'National ID cards for 40000 people', 'Passport to 12000 readers']
    for (const t of none) expect([t, isSecret(t), redactContacts(t).text]).toEqual([t, false, t])
    for (const t of ['Date of Birth (DD/MM/YYYY): 14/08/1996', 'Indian, born 14 August 1996', 'D.O.B. : 14.08.1996']) expect([t, isPersonal(t), redactContacts(t).text.includes('1996')]).toEqual([t, true, false])
  })

  it('follows an address down to its end', () => {
    const others = 'Languages Known: English, Hindi'
    const written = [
      'Permanent Address: Flat 7, Green Meadows,\nAmbala Road,\nKarnal, Haryana',
      'Permanent Address:\nFlat 7 Green Meadows\nAmbala Road\nKarnal - 132001',
      'Address for communication\nVillage: Ambala Road\nPost: Green Meadows\nDistrict: Karnal\nPin: 132001',
      'Address: Flat 7, Green Meadows, Ambala Road, Karnal',
      'Home address – Flat 7, Green Meadows, Ambala Road, Karnal 132001'
    ]
    for (const t of written) {
      const list: ResumeData = { ...data, sections: [{ id: 'p', kind: 'list', title: 'Personal Details', items: [...t.split('\n'), others].map((x, i) => ({ id: `${i}`, text: x })) }] }
      expect([t, withoutPersonal(list).sections[0]]).toMatchObject([t, { items: [{ text: others }] }])
      const body: ResumeData = { ...data, sections: [{ id: 'p', kind: 'text', title: 'Personal Details', body: `${t}\n${others}` }] }
      expect([t, withoutPersonal(body).sections[0]]).toMatchObject([t, { body: others }])
      const sent = redactContacts(`${t}\n${others}`)
      expect([t, sent.text.match(/Flat|Green|Ambala|132001/)?.[0], sent.text.endsWith(others)]).toEqual([t, undefined, true])
      expect(sent.restore(sent.text)).toBe(`${t}\n${others}`)
    }
    // The heading says it, the lines below don't.
    expect(withoutPersonal({ ...data, sections: [{ id: 'p', kind: 'text', title: 'Permanent Address', body: 'Green Meadows\nKarnal' }] }).sections).toEqual([])
    // A line of its own among personal details, without a word to say what it is.
    expect(withoutPersonal({ ...data, sections: [{ id: 'p', kind: 'text', title: 'Contact', body: '18 Alder Lane, Reno, NV\nOpen to travel' }] }).sections[0]).toMatchObject({ body: 'Open to travel' })
    // Where the work was, as a federal resume says, and what happens to have no title.
    const job: ResumeData = { ...data, sections: [{ id: 'e', kind: 'entries', title: 'Experience', items: [{ id: 'x', title: 'Clerk', subtitle: 'City Hall', date: '', location: '', url: '', urlLabel: '', bullets: ['Address: 18 Alder Lane, Reno, NV 89501', 'Home address: 4 Mill Road, Reno'] }] }] }
    expect(withoutPersonal(job).sections[0]).toMatchObject({ items: [{ bullets: ['Address: 18 Alder Lane, Reno, NV 89501'] }] })
    expect(withoutPersonal({ ...data, sections: [{ id: 'p', kind: 'text', title: '', body: 'Date of birth: 14/08/1996\nOpen to travel' }] }).sections[0]).toMatchObject({ body: 'Open to travel' })
  })

  it('keeps other people’s phone numbers off a public page', () => {
    const with_ = (text: string): ResumeData => ({ ...data, sections: [{ id: 's', kind: 'text', title: 'Summary', body: 'Cashier.' }, { id: 'r', kind: 'list', title: 'References', items: [{ id: 'a', text }] }] })
    const refs = with_('Meera Shah, Store Manager, Big Basket Mart, 91234 56780')
    expect(toWebPage(refs)).not.toMatch(/Meera|91234/)
    expect(aiText(refs)).not.toMatch(/Meera|91234/)
    expect(leftOut(refs)).toBe('your phone number and your references')
    expect(leftOut({ ...refs, sections: [...refs.sections, ...data.sections] })).toBe('your phone number, your personal details and your references')
    expect(toWebPage(with_('Available on request'))).toContain('Available on request')
    for (const t of ['Meera Shah, 91234 56780, more on request', 'References on request: Meera Shah, meera@mail.test', 'Meera Shah on request', 'References: Meera Shah, available on request', 'References available from Meera Shah on request', 'References available on request (ext. 12, Meera)']) expect([t, toWebPage(with_(t)).includes('Meera')]).toEqual([t, false])
    for (const t of ['References available upon request.', '– References will be gladly provided on request –', 'Names and contact details on request']) expect([t, toWebPage(with_(t)).includes(t.replace(/&/g, ''))]).toEqual([t, true])
    // However the numbers and the heading are written.
    for (const title of ['References:', 'Professional References', 'References and Contacts', 'Two Academic Referees']) expect([title, toWebPage({ ...data, sections: [{ id: 'r', kind: 'list', title, items: [{ id: 'a', text: 'Meera Shah 9123456780' }] }] }).includes('Meera')]).toEqual([title, false])
    // In a row of details, and with a supervisor under a job. A hotline someone ran stays.
    const rows: ResumeData = { ...data, sections: [{ id: 'k', kind: 'skills', title: 'More', items: [{ id: 'a', label: 'Phone', value: '91234 56781' }, { id: 'b', label: 'Travel', value: 'Open to it' }] }] }
    expect(toWebPage(rows)).not.toMatch(/91234|Phone/)
    const job: ResumeData = { ...data, sections: [{ id: 'e', kind: 'entries', title: 'Experience', items: [{ id: 'x', title: 'Clerk', subtitle: 'City Hall', date: '', location: '', url: '', urlLabel: '', bullets: ['Supervisor: Meera Shah, 404-555-0126, may be contacted', 'Answered 800-555-0123, the city’s hotline', 'Correspondence address: 4 Mill Road, Reno'] }] }] }
    expect(toWebPage(job)).not.toMatch(/404-555|Mill Road/)
    expect(toWebPage(job)).toContain('800-555-0123')
    // A second number of your own, in a list.
    expect(toWebPage({ ...data, sections: [{ id: 'c', kind: 'list', title: 'More', items: [{ id: 'a', text: 'Phone: 91234 56781' }, { id: 'b', text: 'Open to travel' }] }] })).not.toMatch(/91234|<li><\/li>/)
  })

  it('is found below its label too, as the cells of a table are pasted', () => {
    const left = (lines: string[], title = 'Personal Details'): string[] => {
      const list: ResumeData = { ...data, sections: [{ id: 'p', kind: 'list', title, items: lines.map((text, i) => ({ id: `${i}`, text })) }] }
      const s = withoutPersonal(list).sections[0]
      return s?.kind === 'list' ? s.items.map((l) => l.text) : []
    }
    expect(left(['Date of Birth', '14/08/1996', 'Father’s Name', 'Mohan Nair', 'Languages Known', 'English, Hindi'])).toEqual(['Languages Known', 'English, Hindi'])
    // First all the labels, then all they say.
    expect(left(['Date of Birth', 'Nationality', 'Father’s Name', 'Gender', '14/08/1996', 'Indian', 'Mohan Nair', 'Female', 'Open to travel'])).toEqual(['Nationality', 'Indian', 'Open to travel'])
    expect(left(['Passport No', 'Z1234567', 'Driving Licence', 'Full UK, clean'])).toEqual(['Driving Licence', 'Full UK, clean'])
    expect(left(['Gender', 'Languages Known: English'])).toEqual(['Gender', 'Languages Known: English'])
    // A subject at school, and the next one.
    expect(left(['English', 'Religion', 'Mathematics', 'Sex', 'Gender'], 'Subjects')).toHaveLength(5)
    expect(left(['Religion', 'Hindu', 'Marital Status', 'Single'], 'More')).toEqual([])
    expect(left(['Category', 'Kept the stock of 12 stores in order, and the shelves of all of them filled before 8 every morning'], 'Experience')).toHaveLength(2)
    // In a text as well.
    const text: ResumeData = { ...data, sections: [{ id: 'p', kind: 'text', title: 'Personal', body: 'Marital Status\nSingle\nOpen to travel' }] }
    expect(withoutPersonal(text).sections[0]).toMatchObject({ body: 'Open to travel' })
    expect(aiText(text)).not.toContain('Single')
  })

  it('stays with a reference that is hidden', () => {
    const of = (hidden: boolean): ResumeData => ({ ...data, sections: [{ id: 'r', kind: 'entries', title: 'References', hidden: true, items: [{ id: 'a', title: 'Meera Shah', subtitle: 'Store Manager', date: '', location: '91234 56780', url: '', urlLabel: '', bullets: [], hidden }, { id: 'b', title: 'Tom Beck', subtitle: 'Owner', date: '', location: '', url: '', urlLabel: '', bullets: [] }] }] })
    expect(refereesOf(of(false))).toHaveLength(2)
    expect(refereesOf(of(true))).toEqual(['Tom Beck, Owner'])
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

it('tells what is private from work that has such a word in it', () => {
  for (const t of ['Mother-baby assessments and discharge teaching for 8 families a day', 'Age-appropriate lesson plans for 24 pupils', 'Gender-neutral uniforms', 'Father-and-son shop', 'Category-wise sales reports', 'Category-1 licence', 'Religion-based charities', 'Sex-disaggregated data', 'Mother-Baby Unit, St. Mary', 'Gender-Affirming Care team', 'Category-C licence', 'Category-Leading brands', 'Guardian-ad-Litem volunteer', 'Father-daughter dance for 200 guests', 'Weight - bearing exercises', 'Sex education for 9th grade'])
    expect([t, isPersonal(t)]).toEqual([t, false])
  for (const t of ['Age: 25', 'Age - 25', 'Age-25', 'Gender-Male', 'Sex: F', 'Religion-Hindu', 'Category-OBC', 'Category- General', 'Father’s Name: Ramesh', 'Father - Ramesh', 'Marital Status-Single', 'Blood group-B+', 'Mother Tongue: Hindi', 'Religion-Zoroastrian', 'caste-brahmin', 'Father-Ramesh Kumar', 'Gender-Non-binary', 'Husband’s Name-Ramesh', 'Mother-Tongue: Hindi', 'Gender Male', 'Height: 170 cm'])
    expect([t, isPersonal(t)]).toEqual([t, true])
})
