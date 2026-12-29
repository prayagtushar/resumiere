import { describe, expect, it } from 'vitest'
import { refereesOf } from '../src/shared/resume/personal'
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
