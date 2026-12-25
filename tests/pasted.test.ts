// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { textOf } from '../src/renderer/src/lib/pasted'
import { fromLinkedInPage, importDrift, parseResumeText } from '../src/shared/resume/importer'

const word = `<html xmlns:o="urn:schemas-microsoft-com:office:office"><head><style><!-- p.MsoNormal {margin:0in} --></style></head><body lang=EN-US><!--StartFragment--><p class=MsoNormal align=center><b><span style='font-size:16.0pt'>Dana Whitfield<o:p></o:p></span></b></p><p class=MsoNormal>Denver, CO | <a href="mailto:dana.whitfield@example.com">dana.whitfield@example.com</a> |
(303) 555-0142</p><p class=MsoNormal><b>EXPERIENCE<o:p></o:p></b></p><p class=MsoNormal><b>Warehouse Supervisor</b>, Alpine
Outfitters<span style='mso-tab-count:3'>                          </span>June 2020 – Present</p><p class=MsoListParagraphCxSpFirst style='text-indent:-.25in;mso-list:l0 level1 lfo1'><![if !supportLists]><span style='font-family:Symbol'><span style='mso-list:Ignore'>·<span style='font:7.0pt "Times New Roman"'>&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; </span></span></span><![endif]>Lead a team of 14 across two shifts and
cut late shipments by 31%</p><p class=MsoListParagraphCxSpLast><![if !supportLists]><span style='font-family:Symbol'><span style='mso-list:Ignore'>·<span>&nbsp;&nbsp; </span></span></span><![endif]>Rewrote the receiving checklist</p><p class=MsoNormal><o:p>&nbsp;</o:p></p><p class=MsoNormal><b>EDUCATION</b></p><p class=MsoNormal>Red Rocks Community College</p><p class=MsoNormal>Associate of Applied Science, 2016</p><!--EndFragment--></body></html>`
const twice = (s: string): string => `<span aria-hidden="true"><!---->${s}<!----></span><span class="visually-hidden"><!---->${s}<!----></span>`
const job = (logo: string, title: string, at: string, dates: string, place: string, text: string): string =>
  `<li class="artdeco-list__item"><div><a href="https://www.linkedin.com/company/1/"><img alt="${logo} logo"></a><div><div style="display: flex; flex-direction: column"><div class="t-bold">${twice(title)}</div></div><span class="t-14 t-normal" style="display: block; font-size: 14px">${twice(at)}</span><span class="t-14 t-normal t-black--light" style="display: block"><span class="pvs-entity__caption-wrapper" aria-hidden="true">${dates}</span><span class="visually-hidden">${dates}</span></span><span class="t-14" style="display: block">${twice(place)}</span></div><ul><li><div class="inline-show-more-text">${twice(text)}</div></li></ul></div></li>`
const linkedin = `<div><h1 class="inline t-24">Dana Whitfield</h1><div class="text-body-medium">Warehouse Supervisor at Alpine Outfitters</div><span class="text-body-small">Denver, Colorado, United States</span></div>
<section><h2>${twice('About')}</h2><div>${twice('I run calm, safe warehouses. Eleven years in distribution, the last five leading teams.')}</div></section>
<section><h2>${twice('Experience')}</h2><ul>${job('Alpine Outfitters', 'Warehouse Supervisor', 'Alpine Outfitters · Full-time', 'Jun 2020 - Present · 5 yrs 7 mos', 'Denver, Colorado, United States · On-site', '- Lead a team of 14 across two shifts<br>- Cut late shipments by 31%')}
<li><div><a><div class="t-bold">${twice('Front Range Supply')}</div><span class="t-14" style="display: block">${twice('5 yrs')}</span></a><ul><li><div class="t-bold">${twice('Shipping Lead')}</div><span class="t-14" style="display: block">${twice('Full-time')}</span><span class="t-14 t-black--light" style="display: block">${twice('Mar 2017 - May 2020 · 3 yrs 3 mos')}</span></li><li><div class="t-bold">${twice('Shipping Clerk')}</div><span class="t-14 t-black--light" style="display: block">${twice('Jun 2015 - Mar 2017 · 1 yr 10 mos')}</span></li></ul></div></li></ul></section>
<section><h2>${twice('Education')}</h2><ul><li><div class="t-bold">${twice('Red Rocks Community College')}</div><span class="t-14" style="display: block">${twice('Associate of Applied Science, Logistics')}</span><span class="t-14 t-black--light" style="display: block">${twice('2014 - 2016')}</span></li></ul></section>
<section><h2>${twice('Skills')}</h2><ul><li>${twice('Inventory control')}</li><li>${twice('Forklift operation')}</li><li>${twice('SAP')}</li></ul></section>`

const page = `Dana Whitfield
She/Her
Warehouse Supervisor at Alpine Outfitters
Denver, Colorado, United States
Contact info
500+ connections
About
I run calm, safe warehouses. Eleven years in distribution, the last five leading teams.
Experience
Warehouse Supervisor
Alpine Outfitters
Jun 2020 - Present · 5 yrs 7 mos
Denver, Colorado, United States · On-site
I lead a team of 14 across two shifts, and cut late shipments by 31%.
Skills: Leadership · Logistics
Shipping Lead
Front Range Supply
Mar 2017 - May 2020 · 3 yrs 3 mos
Packed and labelled 180 orders a day, with an error rate under one in a thousand
Rocky Mountain Parcel
Full-time · 3 yrs 1 mo
Boulder, Colorado, United States
Senior Clerk
Full-time
Jan 2016 - Mar 2017 · 1 yr 3 mos
Remote
Clerk
Mar 2014 - Jan 2016 · 1 yr 11 mos
Show all 5 experiences
Education
Red Rocks Community College
Associate of Applied Science, Logistics
2012 - 2014
Grade: 3.8
Licenses & certifications
Forklift Operator
OSHA
Issued Mar 2021 · Expires Mar 2024
Credential ID 99-1234
Show credential
Volunteering
Food Bank Driver
Food Bank of the Rockies
Jan 2019 - Present · 7 yrs
Skills
Inventory control
3 endorsements
Endorsed by 2 colleagues at Alpine Outfitters
SAP
Show all 12 skills`

const read = (text: string) => {
  const data = parseResumeText(fromLinkedInPage(text), false)
  expect(importDrift(fromLinkedInPage(text), data).missing).toEqual([])
  const of = (title: string) => data.sections.find((x) => x.title === title)
  const rows = (title: string) => {
    const x = of(title)
    return x?.kind === 'entries' ? x.items.map((i) => [i.title, i.subtitle, i.date, i.location, ...i.bullets].join(' | ')) : x?.kind === 'list' ? x.items.map((i) => i.text) : x?.kind === 'skills' ? x.items.map((i) => i.value) : x?.kind === 'text' ? [x.body] : []
  }
  return { ...data.basics, rows }
}

describe('text pasted from elsewhere', () => {
  it('reads what Word copies, bullets and all', () => {
    const r = read(textOf(word))
    expect([r.name, r.email, r.phone, r.location]).toEqual(['Dana Whitfield', 'dana.whitfield@example.com', '(303) 555-0142', 'Denver, CO'])
    expect(r.rows('Experience')).toEqual(['Warehouse Supervisor | Alpine Outfitters | June 2020 – Present |  | Lead a team of 14 across two shifts and cut late shipments by 31% | Rewrote the receiving checklist'])
    expect(r.rows('Education')).toEqual(['Associate of Applied Science | Red Rocks Community College | 2016 | '])
  })

  it('reads what Google Docs copies: a paragraph in each item, items in items, and where a link goes', () => {
    const docs = '<b style="font-weight:normal"><h1>Dana Whitfield</h1><p><a href="https://www.linkedin.com/in/dana">LinkedIn</a></p><ul><li dir="ltr"><p role="presentation"><span>One </span><span>thing</span></p></li><ul><li><p>Under it</p></li></ul><li>Two<br></li></ul><table><tr><td><p>Acme</p></td><td><p>2020</p></td></tr><tr><td><p>Clerk</p><ul><li>Packed</li></ul></td><td>Skills</td></tr></table></b>'
    expect(textOf(docs)).toBe('Dana Whitfield\nhttps://www.linkedin.com/in/dana\n• One thing\n• Under it\n• Two\nAcme\t2020\nClerk\n• Packed\nSkills')
  })

  it('keeps apart what a page only draws apart', () => {
    expect(textOf('<div style="display: flex"><span>Acme</span><span>2020 – 2022</span></div><span style="display: block">Clerk</span><span style="display: none">x</span>')).toBe('Acme\t2020 – 2022\nClerk')
  })

  it('keeps the lines of text shown as it was typed', () => {
    expect(textOf('<pre>Dana Whitfield\nClerk\u00a0 at Acme</pre><div style="white-space: pre-wrap;">One\nTwo</div><p>Three\nfour</p>')).toBe('Dana Whitfield\nClerk at Acme\nOne\nTwo\nThree four')
  })

  it('keeps a tab, however it is written', () => {
    expect(textOf('<p><span style="white-space:pre-wrap;">Acme Corp</span><span class="Apple-tab-span" style="white-space:pre;">\t</span><span>Denver, CO</span></p>')).toBe('Acme Corp\tDenver, CO')
    expect(textOf("<p class=MsoNormal>Acme Corp<span style='mso-tab-count:3'>           </span>Denver, CO</p>")).toBe('Acme Corp\tDenver, CO')
    expect(textOf('<p class="p1">Acme Corp<span class="Apple-tab-span">\t</span>Denver, CO</p>')).toBe('Acme Corp\tDenver, CO')
  })

  it('reads a LinkedIn profile, which says every line twice', () => {
    const r = read(textOf(linkedin))
    expect([r.name, r.headline, r.location]).toEqual(['Dana Whitfield', 'Warehouse Supervisor at Alpine Outfitters', 'Denver, Colorado, United States'])
    expect(r.rows('Experience')).toEqual([
      'Warehouse Supervisor | Alpine Outfitters | Jun 2020 - Present | Denver, Colorado, United States | Lead a team of 14 across two shifts | Cut late shipments by 31%',
      'Shipping Lead | Front Range Supply | Mar 2017 - May 2020 | ',
      'Shipping Clerk | Front Range Supply | Jun 2015 - Mar 2017 | '
    ])
    expect(r.rows('Education')).toEqual(['Associate of Applied Science, Logistics | Red Rocks Community College | 2014 - 2016 | '])
    expect(r.rows('Skills')).toEqual(['Inventory control, Forklift operation, SAP'])
  })

  it('tells the text of one job from the name of the next, and leaves out the buttons', () => {
    const r = read(page)
    expect(r.rows('Experience')).toEqual([
      'Warehouse Supervisor | Alpine Outfitters | Jun 2020 - Present | Denver, Colorado, United States | I lead a team of 14 across two shifts, and cut late shipments by 31%. | Skills: Leadership · Logistics',
      'Shipping Lead | Front Range Supply | Mar 2017 - May 2020 |  | Packed and labelled 180 orders a day, with an error rate under one in a thousand',
      'Senior Clerk | Rocky Mountain Parcel | Jan 2016 - Mar 2017 | Remote',
      'Clerk | Rocky Mountain Parcel | Mar 2014 - Jan 2016 | '
    ])
    expect(r.rows('Education')).toEqual(['Associate of Applied Science, Logistics | Red Rocks Community College | 2012 - 2014 |  | Grade: 3.8'])
    expect(r.rows('Licenses & certifications')).toEqual(['Forklift Operator, OSHA (Mar 2021), Credential ID 99-1234'])
    expect(r.rows('Volunteering')).toEqual(['Food Bank Driver | Food Bank of the Rockies | Jan 2019 - Present | '])
    expect(r.rows('Skills')).toEqual(['Inventory control, SAP'])
  })

  it('leaves any other text as it was', () => {
    const text = 'Dana Whitfield\n\nExperience\nClerk · Acme · 2 yrs\r\n  Did things'
    expect(fromLinkedInPage(text)).toBe(text)
  })
})
