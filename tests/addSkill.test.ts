import { describe, expect, it } from 'vitest'
import { addSkill } from '../src/shared/resume/addSkill'
import { sampleFor } from '../src/shared/resume/samples'
import type { Keyword, KeywordKind } from '../src/shared/resume/jd'
import type { ResumeDoc } from '../src/shared/resume/types'

const resume = (rows: Record<string, string> | null): ResumeDoc => {
  const doc: ResumeDoc = { format: 'resume-builder', version: 1, template: 'classic', font: null, data: structuredClone(sampleFor('classic')) }
  doc.data.sections = rows ? [{ id: 's', kind: 'skills', title: 'Skills', items: Object.entries(rows).map(([label, value], i) => ({ id: `r${i}`, label, value })) }] : []
  return doc
}
const after = (rows: Record<string, string> | null, name: string, kind: KeywordKind = 'field'): Record<string, string> => {
  const s = addSkill(resume(rows), { name, kind, required: true, mentions: 1 } as Keyword).data.sections.find((x) => x.kind === 'skills')
  return s?.kind === 'skills' ? Object.fromEntries(s.items.map((r) => [r.label, r.value])) : {}
}

describe('adding a skill a post asks for', () => {
  const manager = { Operations: 'Scheduling, Food cost', Tools: 'Toast POS, Excel', Languages: 'English' }
  it('goes where it belongs', () => {
    expect(after(manager, 'labor cost').Operations).toBe('Scheduling, Food cost, Labor cost')
    expect(after(manager, 'OpenTable', 'tool').Tools).toBe('Toast POS, Excel, OpenTable')
    expect(after(manager, 'Spanish').Languages).toBe('English, Spanish')
    expect(after({ 'Programming languages': 'Go', Languages: 'English' }, 'Python', 'language')).toEqual({ 'Programming languages': 'Go, Python', Languages: 'English' })
    expect(after({ Tools: 'Excel' }, 'labor cost').Tools).toBe('Excel, Labor cost')
  })
  it('is written the way the list is', () => {
    expect(after({ Skills: 'scheduling, food cost' }, 'labor cost').Skills).toBe('scheduling, food cost, labor cost')
    expect(after({ Skills: 'Scheduling · Food cost' }, 'labor cost').Skills).toBe('Scheduling · Food cost · Labor cost')
    expect(after({ Skills: 'Scheduling | Food cost |' }, 'labor cost').Skills).toBe('Scheduling | Food cost | Labor cost')
    expect(after({ Tools: 'Webpack' }, 'npm', 'tool').Tools).toBe('Webpack, npm')
  })
  it('never lands among languages, licenses or interests', () => {
    expect(after({ Office: 'Filing', Languages: 'English, Portuguese' }, 'QuickBooks', 'tool')).toEqual({ Office: 'Filing, QuickBooks', Languages: 'English, Portuguese' })
    expect(after({ Skills: 'Filing', Certifications: 'First aid (2024)', Interests: 'Hiking, Baking' }, 'Excel', 'tool')).toEqual({ Skills: 'Filing, Excel', Certifications: 'First aid (2024)', Interests: 'Hiking, Baking' })
    expect(after({ Languages: 'English (native), Portuguese (fluent)' }, 'Python', 'language')).toEqual({ Languages: 'English (native), Portuguese (fluent)', Skills: 'Python' })
    expect(after({ Languages: 'Go, TypeScript', Frontend: 'React Native' }, 'Python', 'language').Languages).toBe('Go, TypeScript, Python')
    expect(after({ Languages: 'Go, TypeScript', Frontend: 'React Native' }, 'labor cost').Frontend).toBe('React Native, Labor cost')
  })
  it('joins a list that has a language or a license in it, too', () => {
    expect(after({ '': 'Excel, Word, Spanish' }, 'QuickBooks', 'tool')).toEqual({ '': 'Excel, Word, Spanish, QuickBooks' })
    expect(after({ Tools: 'Excel, Word', Other: 'Spanish, Driving' }, 'French').Other).toBe('Spanish, Driving, French')
    expect(after({ Languages: 'Spanish (read, write, speak)' }, 'Excel', 'tool')).toEqual({ Languages: 'Spanish (read, write, speak)', Skills: 'Excel' })
    const titled = (title: string, rows: Record<string, string>): string[] => {
      const doc = resume(rows)
      doc.data.sections[0].title = title
      return addSkill(doc, { name: 'QuickBooks', kind: 'tool', required: true, mentions: 1 } as Keyword).data.sections.map((s) => `${s.title}: ${s.kind === 'skills' && s.items.map((r) => r.value).join('; ')}`)
    }
    expect(titled('Skills and Certifications', { '': 'Excel, Word, CPR certified' })).toEqual(['Skills and Certifications: Excel, Word, CPR certified, QuickBooks'])
    expect(titled('Skills & Interests', { Computer: 'Excel, Word', Interests: 'Running' })).toEqual(['Skills & Interests: Excel, Word, QuickBooks; Running'])
    expect(titled('Licenses', { '': 'CPR certified' })).toEqual(['Licenses: CPR certified', 'Skills: QuickBooks'])
  })
  it('never lands in a section of licenses or grants', () => {
    const into = (template: string): unknown[] => {
      const doc = { ...resume({}), data: structuredClone(sampleFor(template)) }
      const next = addSkill(doc, { name: 'QuickBooks', kind: 'tool', required: true, mentions: 1 } as Keyword)
      return next.data.sections.flatMap((s) => (s.kind === 'skills' ? s.items.filter((r) => r.value.includes('QuickBooks')).map((r) => [s.title, r.label]) : []))
    }
    expect(into('timeline')).toEqual([['Skills', 'Systems']])
    expect(into('academic')).toEqual([['Skills', 'Skills']])
    expect(into('executive')).toEqual([['Skills', 'Operations']])
  })
  it('starts a list of its own beside a section of spoken languages', () => {
    const into = (value: string, name: string): string[] => {
      const doc = resume({ '': value })
      doc.data.sections[0].title = 'Languages'
      return addSkill(doc, { name, kind: 'tool', required: true, mentions: 1 } as Keyword).data.sections.map((s) => `${s.title}: ${s.kind === 'skills' && s.items.map((r) => r.value).join('; ')}`)
    }
    expect(into('English (native), Portuguese (fluent)', 'Excel')).toEqual(['Languages: English (native), Portuguese (fluent)', 'Skills: Excel'])
    expect(into('English (native)', 'Spanish')).toEqual(['Languages: English (native), Spanish'])
    // A programmer means others.
    expect(into('Python, Go', 'Docker')).toEqual(['Languages: Python, Go, Docker'])
  })
  it('isn’t written twice', () => {
    expect(after({ Skills: 'Python, Security' }, 'security', 'practice').Skills).toBe('Python, Security')
  })
  it('starts a list where there is none', () => {
    expect(after(null, 'labor cost')).toEqual({ Skills: 'Labor cost' })
    expect(after({}, 'labor cost')).toEqual({ Skills: 'Labor cost' })
  })
})

it('goes where it prints, not into a section that is hidden', () => {
  const doc = resume({ Tools: 'Excel' })
  doc.data.sections[0].hidden = true
  const k = { name: 'QuickBooks', kind: 'tool', required: true, mentions: 1 } as Keyword
  const next = addSkill(addSkill(doc, k), { ...k, name: 'SAP' })
  expect(next.data.sections.map((s) => [s.hidden, s.kind === 'skills' && s.items.map((r) => r.value)])).toEqual([[true, ['Excel']], [undefined, ['QuickBooks, SAP']]])
})
