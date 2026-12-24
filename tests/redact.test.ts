import { describe, expect, it } from 'vitest'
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
  it('hides a phone it was told about, however it is written', () => {
    expect(redactContacts('Call 98765 43210', ['98765 43210']).text).toBe('Call <phone>')
  })
})
