import { describe, expect, it } from 'vitest'
import { aiText } from '../src/shared/resume/exports'
import { scorePrompt, ROLES } from '../src/shared/resume/roles'
import { toWebPage } from '../src/shared/resume/webpage'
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
  it('leaves the phone number out', () => {
    expect(toWebPage(data())).not.toContain('555')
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
})
