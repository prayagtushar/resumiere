import { describe, expect, it } from 'vitest'
import { peopleIn, refereesOf } from '../src/shared/resume/referees'
import { formPieces } from '../src/shared/resume/pieces'
import { referencesPage, renderReferences } from '../src/shared/resume/references'
import { sampleFor } from '../src/shared/resume/samples'
import { renderers } from '../src/shared/resume/templates'
import type { ResumeDoc, Section } from '../src/shared/resume/types'

const doc = (section: object | null, more: Partial<ResumeDoc> = {}): ResumeDoc => {
  const data = sampleFor('classic')
  return { format: 'resume-builder', version: 1, template: 'classic', font: null, ...more, data: { ...data, sections: [...data.sections, ...(section ? [{ id: 'r', title: 'References', hidden: true, ...section } as Section] : [])] } }
}
const list = (...texts: string[]): object => ({ kind: 'list', items: texts.map((text, i) => ({ id: `r${i}`, text })) })
const body = (section: object): string | undefined => {
  const s = referencesPage(doc(section))?.data.sections[0]
  return s?.kind === 'text' ? s.body : undefined
}
const ANA = '**Ana Ruiz**\nOperations Manager, Harbor House\n(503) 555-0111\n[ana@harbor.example](mailto:ana@harbor.example)'
const BEN = '**Ben Okafor**\nOwner, Copper Kettle\n98765 43210'

describe('a page of references', () => {
  it('has a block for each person, whichever way they are kept', () => {
    const both = `${ANA}\n\n${BEN}`
    expect(body(list('Ana Ruiz, Operations Manager, Harbor House, (503) 555-0111, ana@harbor.example', '• Ben Okafor – Owner – Copper Kettle – 98765 43210'))).toBe(both)
    expect(body({ kind: 'text', body: 'Ana Ruiz, Operations Manager, Harbor House, (503) 555-0111, ana@harbor.example\nBen Okafor, Owner, Copper Kettle, 98765 43210' })).toBe(both)
    // In lines below one another, with an empty one between two people and without.
    const lines = ['Ana Ruiz\nOperations Manager, Harbor House\n(503) 555-0111\nana@harbor.example', 'Ben Okafor\nOwner, Copper Kettle\n98765 43210']
    expect(body({ kind: 'text', body: lines.join('\n\n') })).toBe(both)
    expect(body({ kind: 'text', body: lines.join('\n') })).toBe(both)
    expect(body(list(...lines.join('\n').split('\n')))).toBe(both)
    const entry = (title: string, subtitle: string, ...bullets: string[]): object => ({ id: title, title, subtitle, date: '', location: '', url: '', urlLabel: '', bullets })
    expect(body({ kind: 'entries', items: [entry('Ana Ruiz', 'Operations Manager, Harbor House', '(503) 555-0111', 'ana@harbor.example'), entry('Ben Okafor', 'Owner, Copper Kettle', '98765 43210'), { ...entry('Li Na', 'Chef'), hidden: true }] })).toBe(both)
  })
  it('keeps what else is said, and names alone', () => {
    expect(body(list('Dr. Ana Ruiz, MD, Chief Physician, Cedar Clinic, my manager 2019–2023, Phone: 404-555-0126'))).toBe('**Dr. Ana Ruiz**\nMD, Chief Physician, Cedar Clinic, my manager 2019–2023\n404-555-0126')
    expect(body({ kind: 'text', body: 'Ana Ruiz\nShe led the front desk while I ran the back office.\n\nBen Okafor\nTaught me to bake.' })).toBe('**Ana Ruiz**\nShe led the front desk while I ran the back office.\n\n**Ben Okafor**\nTaught me to bake.')
    expect(body(list('Ana Ruiz', 'Ben Okafor'))).toBe('**Ana Ruiz**\n\n**Ben Okafor**')
  })
  it('is there only when somebody is named', () => {
    expect(referencesPage(doc(null))).toBeNull()
    expect(renderReferences(doc(list('Available on request')))).toBeNull()
    expect(renderReferences(doc(list('')))).toBeNull()
  })
  it('has the heading, the design and the paper of the resume, and nothing else of it', () => {
    const d = doc({ ...list('Ana Ruiz, Harbor House, (503) 555-0111'), title: 'Professional References (on request):' }, { page: { paper: 'a4', fit: 3, onePage: true, numbers: true, size: 'large' }, accent: '112233' })
    const page = referencesPage(d)!
    expect(page).toMatchObject({ template: 'classic', accent: '112233', page: { paper: 'a4', fit: 0, size: 'large' }, data: { basics: d.data.basics, sections: [{ title: 'Professional References' }] } })
    expect(page.page).not.toHaveProperty('numbers')
    for (const template of Object.keys(renderers)) {
      const tex = renderReferences({ ...d, template })!
      expect([template, tex.includes('Ana Ruiz'), tex.includes('(503) 555-0111'), /pdftitle=\{[^}]* – References\}/.test(tex)]).toEqual([template, true, true, true])
      const first = d.data.sections.find((s) => s.kind === 'entries')!
      if (first.kind === 'entries') expect(tex).not.toContain(first.items[0].bullets[0].slice(0, 20))
    }
  })
  it('counts somebody on a few lines once, in the email and the form too', () => {
    const d = doc({ kind: 'text', body: 'Ana Ruiz\nOperations Manager\nHarbor House\n(503) 555-0111\n\nBen Okafor, Owner, 98765 43210' })
    expect(refereesOf(d.data)).toEqual(['Ana Ruiz, Operations Manager, Harbor House, (503) 555-0111', 'Ben Okafor, Owner, 98765 43210'])
    expect(formPieces(d.data).at(-1)!.items.map((i) => i.small.map((p) => p.text))).toEqual([['Ana Ruiz', 'Operations Manager', 'Harbor House', '(503) 555-0111'], ['Ben Okafor', 'Owner', '98765 43210']])
  })
})

describe('who the lines of a section name', () => {
  /** Each as "who | about | numbers and addresses". */
  const who = (section: object): string[] =>
    peopleIn({ id: 'r', title: 'References', ...section } as Section).map((p) => [p.who, p.about.join(' / '), [...p.phones, ...p.mails].join(' + ')].join(' | '))
  const text = (...lines: string[]): object => ({ kind: 'text', body: lines.join('\n') })

  it.each([
    [
      'one line each, and a number for the last alone',
      list('Ana Ruiz, Operations Manager, Harbor House', 'Ben Okafor, Owner, Copper Kettle, (503) 555-0122', 'ben@kettle.example'),
      ['Ana Ruiz | Operations Manager, Harbor House | ', 'Ben Okafor | Owner, Copper Kettle | (503) 555-0122 + ben@kettle.example']
    ],
    [
      'a line that says how they know each other',
      list('Ana Ruiz, Operations Manager, Harbor House', '(503) 555-0111', 'Relationship: former manager', 'Ben Okafor, Owner, Copper Kettle', '98765 43210'),
      ['Ana Ruiz | Operations Manager, Harbor House / Relationship: former manager | (503) 555-0111', 'Ben Okafor | Owner, Copper Kettle | 98765 43210']
    ],
    [
      'words that say what kind of number it is',
      text('Ana Ruiz', 'Operations Manager, Harbor House', 'Office: 503-555-0111', 'Home: 503-555-0112', '', 'Ben Okafor, Owner, 98765 43210 (cell)', 'Work email: ben@kettle.example'),
      ['Ana Ruiz | Operations Manager, Harbor House | 503-555-0111 + 503-555-0112', 'Ben Okafor | Owner | 98765 43210 + ben@kettle.example']
    ],
    ['T: and E:', list('Ana Ruiz, Operations Manager, Harbor House, T: 503-555-0111, E: ana@harbor.example'), ['Ana Ruiz | Operations Manager, Harbor House | 503-555-0111 + ana@harbor.example']],
    ['years that are no number', list('Ana Ruiz, my manager 2019-2023, 404-555-0126 ext. 22'), ['Ana Ruiz | my manager 2019-2023 | 404-555-0126 ext. 22']],
    [
      'an extension, stars and links',
      list('Ana Ruiz, Harbor House', '[ana@harbor.example](mailto:ana@harbor.example)', '**Ben Okafor**', '*Owner*, Copper Kettle', '98765 43210'),
      ['Ana Ruiz | Harbor House | ana@harbor.example', 'Ben Okafor | Owner, Copper Kettle | 98765 43210']
    ],
    [
      'a sentence before them',
      text('The following people have agreed to speak for me:', '1. Ana Ruiz, Harbor House, 503-555-0111', '2. Ben Okafor, Copper Kettle, 98765 43210'),
      ['Ana Ruiz | Harbor House | 503-555-0111', 'Ben Okafor | Copper Kettle | 98765 43210']
    ],
    [
      'a label for every line',
      list('Name: Ana Ruiz', 'Title: Operations Manager', 'Company: Harbor House', 'Phone: 503-555-0111', 'Name: Ben Okafor', 'Title: Owner', 'Mobile: 98765 43210'),
      ['Ana Ruiz | Operations Manager / Harbor House | 503-555-0111', 'Ben Okafor | Owner | 98765 43210']
    ],
    [
      'a surname that is a trade, and a trade that is a job',
      list('John Baker, Head Baker, Mill Street Bakery', '503-555-0111', 'Sara Cook', 'Chef', '98765 43210'),
      ['John Baker | Head Baker, Mill Street Bakery | 503-555-0111', 'Sara Cook | Chef | 98765 43210']
    ],
    [
      'brackets, and "at"',
      list('Ana Ruiz (Operations Manager, Harbor House) 503-555-0111', 'Ben Okafor at Copper Kettle, 98765 43210'),
      ['Ana Ruiz | Operations Manager, Harbor House | 503-555-0111', 'Ben Okafor | Copper Kettle | 98765 43210']
    ],
    [
      'no number at all, on lines of their own',
      list('Ana Ruiz', 'Operations Manager', 'Harbor House', 'Ben Okafor', 'Owner', 'Copper Kettle'),
      ['Ana Ruiz | Operations Manager / Harbor House | ', 'Ben Okafor | Owner / Copper Kettle | ']
    ],
    [
      'names without capitals',
      list('ana ruiz', 'operations manager', '503-555-0111', 'ben okafor', 'owner', '98765 43210'),
      ['ana ruiz | operations manager | 503-555-0111', 'ben okafor | owner | 98765 43210']
    ],
    [
      'titles, and firms that end in a full stop',
      list('Prof. Lakshmi Iyer', 'Professor of Mechanical Engineering', 'Ph: 044-2345 6789', 'Ben van der Berg, Operations Manager, Harbor Motors Ltd.', 'Mr. Rajesh Kumar', 'Senior Manager – HR', 'Mob: +91 98765 43210'),
      ['Prof. Lakshmi Iyer | Professor of Mechanical Engineering | 044-2345 6789', 'Ben van der Berg | Operations Manager, Harbor Motors Ltd. | ', 'Mr. Rajesh Kumar | Senior Manager – HR | +91 98765 43210']
    ],
    [
      'empty lines between everything',
      text('Ana Ruiz, Operations Manager', '', '503-555-0111', '', 'Ben Okafor, Owner', '', '98765 43210'),
      ['Ana Ruiz | Operations Manager | 503-555-0111', 'Ben Okafor | Owner | 98765 43210']
    ],
    [
      'a firm of one word below the name',
      text('Ana Ruiz', 'Copper Kettle', '503-555-0111', 'Ben Okafor', 'Marlow', '98765 43210'),
      ['Ana Ruiz | Copper Kettle | 503-555-0111', 'Ben Okafor | Marlow | 98765 43210']
    ]
  ])('%s', (_, section, people) => {
    expect(who(section)).toEqual(people)
  })
})
