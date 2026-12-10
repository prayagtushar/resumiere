import { describe, expect, it } from 'vitest'
import { applyResumeEdit, applyTextEdit } from '../src/shared/resume/applyEdit'
import type { ResumeDoc } from '../src/shared/resume/types'

const doc = (bullets: string[]): ResumeDoc => {
  const d: ResumeDoc = { format: 'resume-builder', version: 1, template: 'classic', font: null, data: { basics: { name: 'Alex', headline: '', email: '', phone: '', location: '', links: [] }, sections: [] } }
  d.data.sections = [{ id: 's1', kind: 'entries', title: 'Experience', items: [{ id: 'e1', title: 'Engineer', subtitle: 'Acme', date: '2024', location: '', url: '', urlLabel: '', bullets }] }]
  return d
}
const bullets = (d: ResumeDoc): string[] => (d.data.sections[0] as { items: { bullets: string[] }[] }).items[0].bullets

describe('applying coach edits', () => {
  it('replaces a unique phrase and leaves the original untouched', () => {
    const d = doc(['Worked on the payments API', 'Cut deploys 40%'])
    const r = applyResumeEdit(d, 'Worked on the payments API', 'Built refunds for the **payments API**')
    expect(r.result).toBe('applied')
    expect(bullets(r.resume)[0]).toBe('Built refunds for the **payments API**')
    expect(bullets(d)[0]).toBe('Worked on the payments API')
  })

  it('matches a bullet written with bold markers', () => {
    const r = applyResumeEdit(doc(['Led **5** engineers']), 'Led 5 engineers', 'Led a team of 5 engineers')
    expect(r.result).toBe('applied')
    expect(bullets(r.resume)[0]).toBe('Led a team of 5 engineers')
  })

  it('refuses repeated or missing text', () => {
    expect(applyResumeEdit(doc(['Shipped it', 'Shipped it']), 'Shipped it', 'x').result).toBe('ambiguous')
    expect(applyResumeEdit(doc(['a']), 'nothing here', 'x').result).toBe('missing')
    expect(applyResumeEdit(doc(['a']), '   ', 'x').result).toBe('missing')
  })

  it('keeps dollar signs literal in LaTeX', () => {
    const r = applyTextEdit('Raised \\$1M seed', 'Raised \\$1M seed', 'Raised \\$1M and $$x$$')
    expect(r.text).toBe('Raised \\$1M and $$x$$')
  })
})

describe('numbers an AI rewrite added', () => {
  it('flags figures that were not in the original, ignoring reformatting', async () => {
    const { newNumbers } = await import('../src/shared/resume/applyEdit')
    expect(newNumbers('Cut build time from 12 to 3 minutes for 40 engineers.', 'Cut build time 75% (12 → 3 minutes) for 40 engineers.')).toEqual(['75%'])
    expect(newNumbers('Saved $1,200,000 a year.', 'Saved $1200000 annually.')).toEqual([])
    expect(newNumbers('Led the migration.', 'Led the migration of 3x more services, saving $2M.')).toEqual(['3x', '$2M'])
    expect(newNumbers('Shipped 4 releases.', 'Shipped four releases.')).toEqual([])
  })
})
