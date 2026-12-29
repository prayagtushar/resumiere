import { hasStreet, townOnly } from '../src/shared/resume/address'
import { describe, expect, it } from 'vitest'
import { aiText } from '../src/shared/resume/exports'
import { emptyJob } from '../src/shared/resume/job'
import { letterPrompt } from '../src/shared/resume/letter'
import { scorePrompt, ROLES } from '../src/shared/resume/roles'
import { leftOut, toWebPage } from '../src/shared/resume/webpage'
import type { ResumeData } from '../src/shared/resume/types'

const data = (over: Partial<ResumeData['basics']> = {}, bullets = ['Cut **latency** 40%, see [the post](example.com/post)']): ResumeData => ({
  basics: { name: 'Ana <Ruiz>', headline: 'Nurse', email: 'ana@example.com', phone: '+1 555 0100', location: 'Lima', links: [{ id: 'l', label: '', url: 'https://example.com/ana' }], ...over },
  sections: [
    { id: 's', kind: 'text', title: 'Summary', body: 'Ten years in "ICU" care.' },
    { id: 'e', kind: 'entries', title: 'Experience', items: [{ id: 'x', title: 'Charge Nurse', subtitle: 'St. Mary', date: '2020 – Present', location: 'Lima', url: '', urlLabel: '', bullets }] }
  ]
})

describe('web page', () => {
  it('is one complete page with the resume in it', () => {
    const html = toWebPage(data(), '0F766E')
    expect(html).toMatch(/^<!doctype html>/)
    expect(html).toContain('<h1>Ana &#60;Ruiz&#62;</h1>')
    expect(html).toContain('<strong>latency</strong>')
    expect(html).toContain('<a href="https://example.com/post">the post</a>')
    expect(html).toContain('2020 – Present')
    expect(html).toContain('#0F766E')
    expect(html).toContain('content="Ten years in &#34;ICU&#34; care."')
    expect(html).not.toMatch(/<script|undefined|ACCENT/)
  })
  it('leaves the phone number out, wherever it was typed', () => {
    expect(toWebPage(data())).not.toContain('555')
    // Two in one field: each of them.
    const two = data({ phone: '98765 43210 / 91234 56780' }, ['Reach me on 9876543210 or +91 91234 56780'])
    expect(toWebPage(two)).not.toMatch(/98765|91234/)
    const page = (headline: string, summary: string, bullet = 'x'): string => {
      const d = data({ phone: '+1 (555) 010-0199', headline }, [bullet])
      d.sections[0] = { id: 's', kind: 'text', title: 'Summary', body: summary }
      return toWebPage(d)
    }
    const headline = (h: string): string | undefined => page(h, 'x').match(/class="headline">(.*?)</)?.[1]
    expect(headline('Nurse | +1 555 010 0199')).toBe('Nurse')
    expect(headline('Phone: 555-010-0199 | Nurse')).toBe('Nurse')
    expect(headline('Nurse · (555) 010-0199 · Lima')).toBe('Nurse · Lima')
    expect(headline('Nurse, 2015 - 2020')).toBe('Nurse, 2015 - 2020')
    const all = page('Nurse', 'Call me on +1 555 010 0199 or write.\nMobile: (555) 010-0199, ana@example.com\n\n[Ring](tel:+15550100199) any day.', 'Ran the 555 010 0199 line and answered 800 555 0123')
    expect(all).toContain('Call me on (number on request) or write.<br>ana@example.com')
    expect(all).toContain('Ring any day.')
    // A company's number in a job is part of the story; your own isn't.
    expect(all).toContain('Ran the (number on request) line and answered 800 555 0123')
    expect(all).not.toMatch(/010[ -]?0199|tel:/)
  })
  it('knows a phone number that is a link, and an email address with the number in it', () => {
    const own = data({ email: 'ana9876543210@mail.example', phone: '98765 43210', links: [{ id: 'w', label: 'WhatsApp', url: 'https://wa.me/919876543210' }, { id: 't', label: '', url: 't.me/+919876543210' }, { id: 'c', label: 'Call', url: 'tel:+919876543210' }, { id: 'g', label: 'Telegram', url: 't.me/ana_ruiz' }, { id: 'p', label: 'Shop', url: 'https://wa.me/message/ABCDEF12' }] }, ['Reach me on [WhatsApp](https://wa.me/919876543210), https://wa.me/919876543210 or ana9876543210@mail.example', 'See [the notes](https://notes.example/9876543210)'])
    const page = toWebPage(own)
    expect(page).toContain('<a href="mailto:ana9876543210@mail.example">ana9876543210@mail.example</a>')
    expect(page).toContain('<li>Reach me on WhatsApp, (number on request) or ana9876543210@mail.example</li>')
    expect(page).toContain('<a href="https://notes.example/9876543210">the notes</a>')
    expect(page).not.toMatch(/wa\.me\/9|t\.me\/\+|tel:/)
    expect(page).toContain('https://t.me/ana_ruiz')
    expect(page).toContain('https://wa.me/message/ABCDEF12')
    expect(leftOut(own)).toBe('your phone number')
    expect(leftOut({ ...own, basics: { ...own.basics, phone: '' } })).toBe('your phone number')
    // Nor does an AI get it.
    expect(aiText(own)).not.toMatch(/919876543210/)
  })
  it('leaves the street and postcode out, and keeps the town', () => {
    const at = (location: string): string => townOnly(location)
    expect(at('18 Alder Lane, Grass Valley, CA 95945')).toBe('Grass Valley, CA')
    expect(at('144 Ferrini Road No. 14, San Luis Obispo, CA 93401')).toBe('San Luis Obispo, CA')
    expect(at('221 Broadway, New York, NY')).toBe('New York, NY')
    expect(at('7 Mill Road, Leeds LS1 4AP, UK')).toBe('Leeds, UK')
    expect(at('Toronto, ON M5V 2T6')).toBe('Toronto, ON')
    expect(at('Flat 2, 18 Mill Road, Leeds')).toBe('Leeds')
    expect(at('Apt 4, 18 Alder Lane, Grass Valley, CA')).toBe('Grass Valley, CA')
    expect(at('Hauptstrasse 5, 10115 Berlin')).toBe('Berlin')
    expect(at('Mill Road, Leeds ls1 4ap')).toBe('Leeds')
    expect(at('PO Box 12, Reno, NV')).toBe('Reno, NV')
    expect(at('Alder St, Reno, NV')).toBe('Reno, NV')
    expect(at('Flat B, Mill Court, Leeds')).toBe('Leeds')
    expect(at('12345 Broadway, New York, NY')).toBe('New York, NY')
    expect(at('Federal Way, WA 98003')).toBe('Federal Way, WA')
    for (const l of ['Flat 2, 18 Mill Road, Leeds', '18 Alder Lane, Reno', 'Hauptstrasse 5, 10115 Berlin']) expect(hasStreet(l)).toBe(true)
    for (const l of ['Grass Valley, CA 95945', 'St. Louis, MO', 'Federal Way, WA', 'Remote', '']) expect(hasStreet(l)).toBe(false)
    for (const same of ['Lima', 'London, UK', 'Remote', 'St. Louis, MO']) expect(at(same)).toBe(same)
    const html = toWebPage(data({ location: '18 Alder Lane, Grass Valley, CA 95945' }))
    expect(html).toContain('Grass Valley, CA')
    expect(html).not.toMatch(/Alder|95945/)
  })
  it('never links to anything but web, mail and phone addresses', () => {
    const html = toWebPage(data({ links: [{ id: 'l', label: 'x', url: 'javascript:alert(1)' }, { id: 'm', label: '" onclick="x', url: 'https://a.example/"><b>' }] }, ['[go](data:text/html,1) <img src=x onerror=y>']))
    expect(html).not.toMatch(/href="(javascript|data)/i)
    expect(html).not.toMatch(/<img|<b>|" onclick="/)
  })
})

describe('what the AI reads', () => {
  it('has the dates but not the email or phone', () => {
    const t = aiText(data())
    expect(t).toContain('2020 – Present')
    expect(t).toContain('Charge Nurse, St. Mary')
    expect(t).not.toMatch(/ana@example|555/)
    expect(scorePrompt(ROLES[0], t).prompt).toMatch(/Today is \d{4}-\d\d-\d\d/)
  })
  it('has the town but not the street', () => {
    const d = data({ location: '18 Alder Lane, Grass Valley, CA 95945' }, ['Runs a clinic at 18 Alder Lane'])
    expect(aiText(d)).toContain('Grass Valley, CA')
    expect(aiText(d)).not.toMatch(/Alder|95945/)
    const { prompt } = letterPrompt({ format: 'resume-builder', version: 1, template: 'classic', font: null, data: d }, emptyJob())
    expect(prompt).toContain('Grass Valley, CA')
    expect(prompt).not.toMatch(/Alder|95945|ana@example/)
  })
})
