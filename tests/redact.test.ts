import { describe, expect, it } from 'vitest'
import { sampleFor } from '../src/shared/resume/samples'
import { renderers, renderResume } from '../src/shared/resume/templates'
import { aiImport, parseResumeText } from '../src/shared/resume/importer'
import { redactContacts } from '../src/shared/resume/redact'

describe('contact details before the AI', () => {
  it('hides emails and phones, in LaTeX links too', () => {
    const tex = '\\href{mailto:jane\\_doe@example.com}{jane\\_doe@example.com} \\href{tel:+15550100200}{+1 555 010 0200} (020) 7946 0958, 555-010-0200'
    const r = redactContacts(tex)
    expect(r.text).not.toMatch(/example\.com|0100|0200|7946/)
    expect(r.restore(r.text)).toBe(tex)
  })
  it('leaves dates and amounts alone', () => {
    for (const t of ['2019 – 2022', '2019--2022', '01.2019 - 03.2022', '06/2019 – 08/2022', '1,200,000 users', '$2.5M in 2020', 'ISO 9001 2015', 'top=0.45in,bottom=0.4in', '40% of 12000 requests']) expect(redactContacts(t).text).toBe(t)
  })
  it('hides them in the LaTeX of every template, without being told', () => {
    for (const id of Object.keys(renderers)) {
      const data = structuredClone(sampleFor(id))
      Object.assign(data.basics, { email: 'jane_q.doe+cv@mail-host.example.org', phone: '+91 98765 43210' })
      const tex = renderResume({ format: 'resume-builder', version: 1, template: id, font: null, data })
      const r = redactContacts(tex)
      expect(r.text, id).not.toMatch(/mail-host|q\.doe|98765|43210/)
      expect(r.restore(r.text)).toBe(tex)
    }
    expect(redactContacts('a.b\\allowbreak{}@\\allowbreak{}host\\allowbreak{}.com').text).toBe('<email>')
  })
  it('hides a phone it was told about, however it is written', () => {
    expect(redactContacts('Call 98765 43210', ['98765 43210']).text).toBe('Call <phone>')
    for (const t of ['404 · 555 · 0126', '404•555•0126', '404/555-0126', '(404)555-0126', '+1 404.555.0126', '1-404-555-0126', '404 555 – 0126', '4045550126']) expect([t, redactContacts(`Call ${t}, or write`, ['404-555-0126'])]).toMatchObject([t, { text: 'Call <phone>, or write' }])
    // And the ones that plainly are one, without being told.
    for (const t of ['404 · 555 · 0126', '404∙555∙0126', '404/555-0126']) expect([t, redactContacts(`Call ${t}, or write`).text]).toEqual([t, 'Call <phone>, or write'])
  })
  it('hides a number the way people type one, and nothing around it', () => {
    for (const t of ['5035550199', '9876543210', '07911123456', '0412 345 678', '0151 23456789', '02 9876 5432', '06 12 34 56 78', '1-503-555-0199', '1 503 555 0199', '503 5550199', '9876 543 210']) expect([t, redactContacts(`My new number is ${t}, thanks`).text]).toEqual([t, 'My new number is <phone>, thanks'])
    expect(redactContacts('Update my details:\n+1 503 555 0199\n22 bags a day').text).toBe('Update my details:\n<phone>\n22 bags a day')
    expect(redactContacts('1. My phone is now +1 503 555 0199\n2. Shorter bullets').text).toBe('1. My phone is now <phone>\n2. Shorter bullets')
    expect(redactContacts('Call +44 20 7946 0958. 12 people report to me').text).toBe('Call <phone>. 12 people report to me')
    expect(redactContacts('+1 503 555 0199 12 people').text).toBe('<phone> 12 people')
    for (const t of ['Pay: 65000-70000 a year', 'Date: 05-11-2021', '01-02-2020 – 03-04-2021', 'in 2020 150 000 people', '$5035550199', '1.200.300.400', '10,000,000,000 rows', 'Room 0412', '100200300 rows']) expect(redactContacts(t).text).toBe(t)
  })
  it('hides a street wherever it stands', () => {
    for (const [t, out] of [
      ['Change my address to 22 Birch Street, Salem, OR 97301', 'Change my address to <street>, Salem, <street 2>'],
      ['I moved to 22 Birch Street in Salem', 'I moved to <street> in Salem'],
      ['My address is Flat 402, Lakeview Apartments, Baner Road, Pune 411045', 'My address is <street>, <street 2>, <street 3>, <street 4>'],
      ['\\address{18 Alder Lane}{97201 Portland}{USA}', '\\address{<street>}{97201 Portland}{USA}'],
      ['\\phone[mobile]{5035550148}', '\\phone[mobile]{<phone>}']
    ])
      expect(redactContacts(t).text).toBe(out)
    for (const t of ['Won 12 New York Court filings', 'Address complaints within 24 hours', '2021 – 2022\nMain Street Bakery', 'Trained 5 Nurses in Place', 'Ran 3 Stores on the Way'].slice(0, 5)) expect(redactContacts(t).text).toBe(t)
  })
  it('keeps the first mark for their own, also when the text has only others', () => {
    const own = ['dana@mail.example', '(503) 555-0148']
    const r = redactContacts('Recruiter: 212-555-0100, hr@birch.example', own, [], true)
    expect(r.text).toBe('Recruiter: <phone 2>, <email 2>')
    expect(r.restore('Reach me at <phone> or <email>, not <phone 2>')).toBe('Reach me at (503) 555-0148 or dana@mail.example, not 212-555-0100')
    // As the text writes it, where the text has it.
    expect(redactContacts('Mine: 503.555.0148', own, [], true).restore('<phone>')).toBe('503.555.0148')
    // What nobody knows is a gap to fill in, not a sign on the page.
    expect(redactContacts('Call 212-555-0100', ['', ''], [], true).restore('Mine is <phone>, at <email>, not <phone 2> or <phone 3>')).toBe('Mine is [your phone number], at [your email address], not 212-555-0100 or [your phone number]')
  })
  it('puts back an address with an email address behind it', () => {
    const t = 'Address: 18 Alder Lane, Smallville, OR 97201 | dana@mail.example'
    const r = redactContacts(t)
    expect(r.restore(r.text)).toBe(t)
  })
  it('hides each of two phone numbers that stand in one field', () => {
    const both = '98765 43210 / 9123456780'
    for (const t of ['98765 43210', '9876543210', '91234 56780', both]) expect([t, /\d/.test(redactContacts(`Call ${t}`, [both]).text)]).toEqual([t, false])
  })

  it('hides an email whole, though it has the phone number in it', () => {
    const t = 'karen4045550126@mail.test, 404-555-0126, karen.404-555-0126@mail.test'
    for (const known of [[], ['404-555-0126'], ['karen4045550126@mail.test', '404-555-0126']]) {
      const r = redactContacts(t, known)
      expect(r.text).toBe('<email>, <phone>, <email 2>')
      expect(r.restore(r.text)).toBe(t)
    }
  })
  it('sends an AI none of the digits, in any form the import can read', () => {
    for (const phone of ['(404) 555-0126', '404.555.0126', '404 555 0126', '4045550126', '+1 (404) 555-0126', '1-404-555-0126', 'Cell: 404-555-0126', '404 · 555 · 0126', '404•555•0126', '215∙555∙0126', '404/555-0126', '+44 20 7946 0126', '07700 900126', '+91 98765 40126', '+61 412 340 126', '+33 6 12 34 01 26', '+971 50 123 0126']) {
      const text = `Karen Whitfield\n${phone} | karen.whitfield@mail.test | 123 Peach Street, Atlanta, GA 30309\n\nEXPERIENCE\nCashier, Target\t2019 – 2021\n• Balanced a drawer of $4,000`
      const { prompt, read } = aiImport(text, parseResumeText(text, false).basics)
      expect([phone, prompt.replace(/\D/g, '').includes(phone.replace(/\D/g, '').slice(-4)), /mail\.test|Peach|30309/.test(prompt), prompt.includes('2019 – 2021')]).toEqual([phone, false, false, true])
      expect(read({ basics: { links: [] }, sections: [] } as never).basics.phone.replace(/\D/g, '')).toBe(phone.replace(/\D/g, ''))
    }
  })
})
