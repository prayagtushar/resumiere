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
