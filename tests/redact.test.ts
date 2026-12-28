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
