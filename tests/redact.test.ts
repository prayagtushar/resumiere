import { describe, expect, it } from 'vitest'
import { sampleFor } from '../src/shared/resume/samples'
import { renderers, renderResume } from '../src/shared/resume/templates'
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
  })
})
