import { describe, expect, it } from 'vitest'
import { aiText, fromJsonResume, toJsonResume, toMarkdown, toPlainText, unmark } from '../src/shared/resume/exports'
import { samples, sampleFor } from '../src/shared/resume/samples'
import { renderers, renderResume } from '../src/shared/resume/templates'
import { cases as edgeCases } from './helpers/edgeCases'
import { inline, paragraphs } from '../src/shared/resume/tex'
import { letterBlocks } from '../src/shared/resume/letter'
import type { ResumeData, Section } from '../src/shared/resume/types'
import { toWebPage } from '../src/shared/resume/webpage'

/** Every word a reader would miss if it were gone. */
const facts = (d: ResumeData): string[] => [
  d.basics.name, d.basics.email, d.basics.phone,
  ...d.sections.flatMap((s) => (s.kind === 'text' ? [s.body] : s.kind === 'entries' ? s.items.flatMap((e) => [e.title, e.subtitle, ...e.bullets]) : s.kind === 'skills' ? s.items.flatMap((r) => [r.label, r.value]) : s.items.map((l) => l.text)))
].map(unmark).map((t) => t.trim()).filter(Boolean)

const flat = (t: string): string => t.replace(/\s+/g, ' ')

describe.each(Object.keys(samples))('%s sample', (k) => {
  const d = sampleFor(k)
  it('keeps every fact as plain text, with no marks left', () => {
    const out = toPlainText(d)
    for (const f of facts(d)) expect(flat(out)).toContain(flat(f))
    expect(out).not.toMatch(/\*\*|undefined|\]\(/)
    expect(out).not.toMatch(/\n{3}/)
  })
  it('keeps every fact as Markdown', () => {
    const out = unmark(toMarkdown(d))
    for (const f of facts(d)) expect(flat(out)).toContain(flat(f))
  })
  it('comes back from JSON Resume with every fact', () => {
    const back = fromJsonResume(JSON.stringify(toJsonResume(d)))!
    const got = flat(facts(back).join(' \n ')).toLowerCase()
    for (const f of facts(d).filter((x) => !x.includes(','))) expect(got).toContain(flat(f).toLowerCase())
  })
})

describe('odd input', () => {
  it('never prints undefined or throws', () => {
    for (const c of Object.values(edgeCases) as unknown[]) {
      const d = ((c as { data?: ResumeData }).data ?? c) as ResumeData
      if (!d?.basics) continue
      for (const out of [toPlainText(d), toMarkdown(d), JSON.stringify(toJsonResume(d))]) expect(out).not.toMatch(/undefined|NaN/)
    }
  })
  it('reads dates both ways', () => {
    const json = toJsonResume({ basics: { name: 'A', headline: '', email: '', phone: '', location: '', links: [] }, sections: [{ id: 'a', kind: 'entries', title: 'Work', items: [{ id: 'b', title: 'T', subtitle: 'C', date: 'Jan 2020 – Present', location: '', url: '', urlLabel: '', bullets: [] }] }] })
    expect((json.work as { startDate: string; endDate?: string }[])[0]).toMatchObject({ startDate: '2020-01' })
    expect((json.work as object[])[0]).not.toHaveProperty('endDate')
    const back = fromJsonResume(JSON.stringify(json))!
    expect(back.sections[0].kind === 'entries' && back.sections[0].items[0].date).toBe('Jan 2020 – Present')
  })
  it('refuses what is not a JSON Resume', () => {
    for (const t of ['', '[]', '{"a":1}', 'nope', 'null']) expect(fromJsonResume(t)).toBeNull()
  })
  it('keeps one-line fields on one line, and a long description as bullets', () => {
    const d = fromJsonResume(
      JSON.stringify({
        basics: { name: 'Ana\n Ruiz', location: { city: 'Reno\r\n' } },
        projects: [
          { name: 'Tide\n\nTables', description: 'Shows the tides for every harbour on the west coast, offline.\n\nUsed by two sailing schools.', highlights: ['Fast\nto open'] },
          { name: 'Dice', description: 'A small game' }
        ],
        work: [{ position: 'Nurse', name: 'St. Mary', summary: 'First paragraph.\n\nSecond paragraph.' }]
      })
    )!
    expect([d.basics.name, d.basics.location]).toEqual(['Ana Ruiz', 'Reno'])
    const [work, projects] = d.sections.map((s) => (s.kind === 'entries' ? s.items : []))
    expect(work[0].bullets).toEqual(['First paragraph.', 'Second paragraph.'])
    expect([projects[0].title, projects[0].subtitle]).toEqual(['Tide Tables', ''])
    expect(projects[0].bullets).toEqual(['Shows the tides for every harbour on the west coast, offline.', 'Used by two sailing schools.', 'Fast to open'])
    expect([projects[1].subtitle, projects[1].bullets]).toEqual(['A small game', []])
  })
})

const entry = (over: object): object => ({ id: Math.random().toString(36), title: '', subtitle: '', date: '', location: '', url: '', urlLabel: '', bullets: [], ...over })
const made = (sections: object[]): ResumeData => ({ basics: { name: 'Ana', headline: '', email: '', phone: '', location: '', links: [] }, sections: sections.map((s, i) => ({ id: `s${i}`, ...s })) as Section[] })

describe('JSON Resume', () => {
  it('has the dates, however they are written', () => {
    const dates: [string, string?, string?][] = [
      ['06/2019 – Present', '2019-06'],
      ['01/2016 – 05/2019', '2016-01', '2019-05'],
      ['2015-06 - 2015-12', '2015-06', '2015-12'],
      ['June – August 2014', '2014-06', '2014-08'],
      ['Sept. 2013 to Dec. 2013', '2013-09', '2013-12'],
      ['Since 2022', '2022'],
      ['2021 –', '2021'],
      ['Jun ’12 – Aug ’12', '2012-06', '2012-08'],
      ['2010 – 2012', '2010', '2012'],
      ['May 2020', undefined, '2020-05'],
      ['Ongoing'],
      ['']
    ]
    const { work } = toJsonResume(made([{ kind: 'entries', title: 'Experience', items: dates.map(([date]) => entry({ title: 'Clerk', date })) }])) as { work: { startDate?: string; endDate?: string }[] }
    expect(work.map((w, i) => [dates[i][0], w.startDate, w.endDate])).toEqual(dates.map(([d, a, b]) => [d, a, b]))
  })
  it('puts what is no job where it belongs, and takes it back', () => {
    const json = toJsonResume(
      made([
        { kind: 'entries', title: 'Certifications', items: [entry({ title: 'CPR', subtitle: 'Red Cross', date: '03/2023', bullets: ['Renewed twice'] })] },
        { kind: 'entries', title: 'Honors & Awards', items: [entry({ title: 'Employee of the Year', subtitle: 'Alder & Finch', date: '2022' })] },
        { kind: 'entries', title: 'Talks', items: [entry({ title: 'Quiet front desks', subtitle: 'Reno Office Forum', date: '2021' })] },
        { kind: 'list', title: 'Additional information', items: [{ id: 'a', text: 'Own car' }, { id: 'b', text: 'Nights and weekends' }] },
        { kind: 'list', title: 'Awards', items: [{ id: 'c', text: 'Best newcomer' }] }
      ])
    )
    expect(json).not.toHaveProperty('work')
    expect(json).toMatchObject({
      certificates: [{ name: 'CPR', issuer: 'Red Cross', date: '2023-03', summary: 'Renewed twice' }],
      awards: [{ title: 'Employee of the Year', awarder: 'Alder & Finch', date: '2022' }, { title: 'Best newcomer' }],
      projects: [{ name: 'Quiet front desks', description: 'Reno Office Forum' }],
      skills: [{ name: 'Additional information', keywords: ['Own car', 'Nights and weekends'] }]
    })
    const back = toPlainText(fromJsonResume(JSON.stringify(json))!)
    for (const t of ['CPR, Red Cross (2023): Renewed twice', 'Employee of the Year, Alder & Finch (2022)', 'Quiet front desks', 'Additional information: Own car, Nights and weekends']) expect(back).toContain(t)
  })
})

describe('a text of more lines', () => {
  const body = 'Nights and weekends\nOwn car\nForklift license until 2029\n\nA paragraph from a page that was narrow, and so it wraps in the middle\nof a sentence. Write to me.\nana@mail.example'
  const d = made([{ kind: 'text', title: 'Availability', body }])
  it('keeps the breaks that were meant, in every format', () => {
    const wrapped = 'A paragraph from a page that was narrow, and so it wraps in the middle of a sentence. Write to me.'
    expect(toPlainText(d)).toContain(`Nights and weekends\nOwn car\nForklift license until 2029\n\n${wrapped}\nana@mail.example`)
    expect(toMarkdown(d)).toContain(`Nights and weekends  \nOwn car  \nForklift license until 2029\n\n${wrapped}  \nana@mail.example`)
    expect(toWebPage(d)).toContain(`<p>Nights and weekends<br>Own car<br>Forklift license until 2029</p>\n<p>${wrapped}<br>ana@mail.example</p>`)
    for (const template of Object.keys(renderers)) {
      const tex = renderResume({ format: 'resume-builder', version: 1, template, font: null, data: d })
      expect([template, tex.includes(`Nights and weekends\\\\\nOwn car\\\\\nForklift license until 2029\n\n\\vspace{3pt}\n${wrapped}\\\\\nana@mail.example`)]).toEqual([template, true])
    }
    // The AI has to find the place again.
    expect(aiText(d)).toContain('Nights and weekends\nOwn car\nForklift')
  })
  it('is whole again where a paste had cut its lines', () => {
    // Every line is as long as the page it comes from had room for, also where a sentence happens to end there.
    const pasted = ['Office manager who has run the front desk of a dental practice for ten years.', 'Trained nine receptionists, brought no-shows down by a third and set up the', 'billing that two other practices have taken over since then. Known for calm.', 'Looking for a practice that is growing.']
    expect(paragraphs(pasted.join('\n'))).toEqual([pasted.join(' ')])
    // Sentences somebody put on lines of their own.
    const own = 'Led a team of 14 across two shifts in a regional distribution centre.\nTrained 60 new hires.\nKept the yard log.'
    expect(paragraphs(own)).toEqual([own])
    // So are facts without a full stop, however long. A line that stops at "the" or at a comma is a cut one.
    const facts = 'Registered nurse with 8 years in intensive care units\nCertified in advanced life support and wound care, since 2021\nFluent in English and Hindi'
    expect(paragraphs(facts)).toEqual([facts])
    const nurse = ['Registered nurse with eight years in the intensive care unit of the', 'Leeds General Hospital, and before that at the Royal Infirmary in', 'York and at a hospice']
    expect(paragraphs(nurse.join('\n'))).toEqual([nurse.join(' ')])
    // A side column has short lines, and many begin with a name.
    const narrow = ['Software engineer with 6 years at', 'Harbor Labs and Tidemark. Built', 'payment APIs in Go and Python that', 'serve 2M users. AWS certified. Open', 'to roles in Pune, Mumbai or', 'Hyderabad.']
    expect(paragraphs(narrow.join('\n'))).toEqual([narrow.join(' ')])
    // And here somebody typed the second line below the first.
    expect(paragraphs(`Night shifts are fine\n${narrow.join('\n')}`)[0].split('\n')).toEqual(['Night shifts are fine', narrow.join(' ')])
    expect(paragraphs('Own car\n\n \n  Nights \n and weekends\n')).toEqual(['Own car', 'Nights and weekends'])
    expect(paragraphs(' \n ')).toEqual([])
    // A list under a long line is still one.
    const list = 'What I bring from ten years at the front desk of a dental practice\n- Billing with four insurers\n- a calm voice\n2) Night shifts'
    expect(paragraphs(list)).toEqual([list])
  })
  it('says a label once, with one colon', () => {
    const with_ = (label: string): ResumeData => made([{ kind: 'skills', title: 'Skills', items: [{ id: 'a', label, value: 'Git, Docker' }, { id: 'b', label: ' : ', value: '' }] }])
    const s = with_('Tools: ')
    expect(toPlainText(s)).toContain('SKILLS\nTools: Git, Docker\n')
    expect(toMarkdown(s)).toContain('- **Tools:** Git, Docker\n')
    for (const template of Object.keys(renderers)) {
      const tex = (label: string): string => renderResume({ format: 'resume-builder', version: 1, template, font: null, data: with_(label) })
      expect([template, tex('Tools: ') === tex('Tools')]).toEqual([template, true])
    }
  })
})

describe('stars', () => {
  const as: [string, string, string, string][] = [
    ['Mathematics A*, Physics A*, Chemistry A', 'Mathematics A*, Physics A*, Chemistry A', 'Mathematics A*, Physics A*, Chemistry A', 'Mathematics A*, Physics A*, Chemistry A'],
    ['Worked in 4* and 5* hotels', 'Worked in 4* and 5* hotels', 'Worked in 4* and 5* hotels', 'Worked in 4* and 5* hotels'],
    ['Rated A**, B**', 'Rated A**, B**', 'Rated A**, B**', 'Rated A**, B**'],
    ['3 * 4 * 5', '3 * 4 * 5', '3 * 4 * 5', '3 * 4 * 5'],
    ['Led a ***team***', 'Led a team', 'Led a \\textbf{\\textit{team}}', 'Led a <strong><em>team</em></strong>'],
    ['*Led a **big** team*', 'Led a big team', '\\textit{Led a \\textbf{big} team}', '<em>Led a <strong>big</strong> team</em>'],
    ['Type**Script** and “*Vogue*”', 'TypeScript and “Vogue”', 'Type\\textbf{Script} and “\\textit{Vogue}”', 'Type<strong>Script</strong> and “<em>Vogue</em>”'],
    ['[**my** site](https://a.example)', 'my site (a.example)', '\\href{https://a.example}{\\textbf{my} site}', '<a href="https://a.example"><strong>my</strong> site</a>']
  ]
  it.each(as)('%s', (typed, plain, tex, web) => {
    expect(unmark(typed)).toBe(plain)
    expect(inline(typed)).toBe(tex)
    const d: ResumeData = { basics: { name: 'Ana', headline: '', email: '', phone: '', location: '', links: [] }, sections: [{ id: 's', kind: 'text', title: 'Summary', body: typed }] }
    expect(toWebPage(d)).toContain(`<p>${web}</p>`)
  })
})

it('takes a link whose address has brackets in it, as those of Wikipedia do', () => {
  const t = 'Set of [Alien](https://en.wikipedia.org/wiki/Alien_(film)) (see [the list](https://films.example/1))'
  expect(inline(t)).toBe('Set of \\href{https://en.wikipedia.org/wiki/Alien_(film)}{Alien} (see \\href{https://films.example/1}{the list})')
  expect(unmark(t)).toBe('Set of Alien (en.wikipedia.org/wiki/Alien_(film)) (see the list (films.example/1))')
})

it('is quick with whatever somebody pastes', () => {
  const started = performance.now()
  for (const t of ['[', '[a](', 'wa.me/', 'Gender\nFather\n12\n', '**a ', 'a\n']) {
    const long = t.repeat(60_000 / t.length)
    letterBlocks(long)
    const d = made([{ kind: 'text', title: 'Summary', body: long }])
    toPlainText(d)
    toWebPage(d)
  }
  // A quarter of a second by itself. Brackets alone once took twelve.
  expect(performance.now() - started).toBeLessThan(4000)
})
