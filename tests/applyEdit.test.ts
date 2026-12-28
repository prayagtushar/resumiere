import { describe, expect, it } from 'vitest'
import { applyTextEdit } from '../src/shared/resume/applyEdit'

describe('applying edits to LaTeX', () => {
  it('refuses repeated or missing text', () => {
    expect(applyTextEdit('Shipped it. Shipped it.', 'Shipped it', 'x').result).toBe('ambiguous')
    expect(applyTextEdit('a', 'nothing here', 'x').result).toBe('missing')
    expect(applyTextEdit('a', '   ', 'x').result).toBe('missing')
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
    // The same amount written another way is not new.
    expect(newNumbers('Saved $1,200,000 and hired 4 people.', 'Saved $1.2M; hired 4.')).toEqual([])
    expect(newNumbers('Managed a $120,000 budget.', 'Managed a $120k budget.')).toEqual([])
    expect(newNumbers('Grew revenue 40 percent in 2023.', 'Grew revenue 40% in 2023.')).toEqual([])
    expect(newNumbers('Cut costs by half.', 'Cut costs by 50%.')).toEqual(['50%'])
    expect(newNumbers('Used Python 3.11 on AWS.', 'Shipped Python 3.11 services, 24/7, to 2 regions.')).toEqual(['24', '7', '2'])
    expect(newNumbers('Shipped 4 releases.', 'Shipped four releases.')).toEqual([])
  })
})
