import { describe, expect, it } from 'vitest'
import { changedAt, goOn } from '../src/renderer/src/lib/undoFocus'

/** The boxes before and after, with the caret as a bar in the one being written in, and where it goes on. */
const go = (was: string[], now: string[]): string | null => {
  const here = was.findIndex((t) => t.includes('|'))
  const to = goOn(was.map((t) => t.replace('|', '')), now, here, here < 0 ? 0 : was[here].indexOf('|'))
  return to && now.map((t, i) => (i === to[0] ? `${t.slice(0, to[1])}|${t.slice(to[1])}` : t)).join(' / ')
}

describe('where to go on after undo', () => {
  it('stays in the box that changed, behind the change', () => {
    expect([changedAt('Led a big team', 'Led a team'), changedAt('Led team', 'Led a team'), changedAt('', 'Led')]).toEqual([6, 5, 3])
    expect(go(['Dana', 'Led a big| team'], ['Dana', 'Led a team'])).toBe('Dana / Led a |team')
    // Another one changed: there.
    expect(go(['Dan|', 'Led a team'], ['Dan', 'Led team'])).toBe('Dan / Led |team')
    expect(go(['Dana|', 'Led'], ['Dana', 'Led'])).toBeNull()
  })
  it('goes back to where a row was taken from', () => {
    expect(go(['Led', '|', 'Trained'], ['Led', 'Trained'])).toBe('Led| / Trained')
    expect(go(['Led', 'Trained', '|'], ['Led', 'Trained'])).toBe('Led / Trained|')
    expect(go(['Lead 14', '|pickers', 'Trained'], ['Lead 14 pickers', 'Trained'])).toBe('Lead 14| pickers / Trained')
    expect(go(['One', 'Two', 'Three|', 'Kept'], ['', 'Kept'])).toBe('| / Kept')
    // Rows that went somewhere else are no reason to leave.
    expect(go(['Dana|', 'Led', ''], ['Dana', 'Led'])).toBeNull()
  })
  it('goes to what is back', () => {
    expect(go(['Trained|', 'Kept'], ['Led', 'Trained', 'Kept'])).toBe('Led| / Trained / Kept')
    expect(go(['Lead 14 |pickers', 'Kept'], ['Lead 14', 'pickers', 'Kept'])).toBe('Lead 14 / |pickers / Kept')
    // A whole job: to its first box.
    expect(go(['Dana|', 'Kept'], ['Dana', 'Shift Lead', 'Juniper Row', 'Led', 'Kept'])).toBe('Dana / Shift Lead| / Juniper Row / Led / Kept')
  })
  it('goes along with a row that moves', () => {
    expect(go(['Trained', 'Lead| 14', 'Kept'], ['Lead 14', 'Trained', 'Kept'])).toBe('Lead| 14 / Trained / Kept')
  })
})
