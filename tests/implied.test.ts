import { describe, expect, it } from 'vitest'
import { IMPLIED_BY, impliedBy } from '../src/shared/resume/implied'
import { matchJob, SKILLS } from '../src/shared/resume/jd'

describe('what a name shows besides itself', () => {
  it('knows only skills a post can ask for, each once and none by itself', () => {
    const known = new Set(SKILLS.map((s) => s.name))
    for (const [name, ways] of IMPLIED_BY) {
      const names = ways.flatMap((w) => w.split(' + '))
      expect([name, ...names].filter((n) => !known.has(n)), name).toEqual([])
      expect(names, name).not.toContain(name)
      expect(new Set(ways).size, name).toBe(ways.length)
    }
  })
  it('takes the best name there is, and both for who does both ends', () => {
    expect(impliedBy('Excel', new Set(['pivot tables', 'Microsoft Office']))).toBe('Microsoft Office')
    expect(impliedBy('CPR', new Set(['BLS']))).toBe('BLS')
    expect(impliedBy('full-stack development', new Set(['React', 'Node.js', 'SQL']))).toBe('React and Node.js')
    expect(impliedBy('full-stack development', new Set(['React', 'SQL']))).toBeUndefined()
    expect(impliedBy('constructor', new Set(['React']))).toBeUndefined()
  })
  it('counts in a match, after what they name and what they did', () => {
    const post = 'Office Manager\n\nRequirements\n- Excel and Outlook\n- Scheduling\n- Typing\n- Payroll'
    const by = (resume: string): Record<string, unknown> => Object.fromEntries(matchJob(post, resume).keywords.map((k) => [k.name, k.found || (k.said ?? k.coveredBy)]))
    expect(by('Office Manager\nScheduled 14 people\nSkills\nMicrosoft Office, Excel, Calendar management, Data entry')).toMatchObject({ Excel: true, Outlook: 'Microsoft Office', scheduling: 'Scheduled 14 people', typing: 'data entry', payroll: undefined })
  })
  it('does not turn it round: who knows the wider thing may not know this one', () => {
    const post = 'Developer\n\nRequirements\n- React\n- PostgreSQL\n- RN license'
    const missing = matchJob(post, 'Developer\nJavaScript, SQL, LPN').keywords.filter((k) => !k.found && !k.said && !k.coveredBy).map((k) => k.name)
    expect(missing).toEqual(expect.arrayContaining(['React', 'PostgreSQL', 'RN']))
  })
})
