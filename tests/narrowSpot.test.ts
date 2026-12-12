import { describe, expect, it } from 'vitest'
import { narrowSpot } from '../src/shared/resume/synctex'

const line = { page: 1, x: 100, y: 50, w: 400, h: 10 }
const contact = { str: 'jane@example.com | +1 555 0100 | Seattle, WA | github.com/jane', x: 100, y: 50, w: 400, h: 10 }

describe('Show in PDF frames the field, not the whole line', () => {
  it('narrows to a field inside a longer run', () => {
    const s = narrowSpot(line, [[contact]], 'Seattle, WA')
    const per = 400 / contact.str.length
    expect(s.x).toBeCloseTo(100 + contact.str.indexOf('Seattle') * per)
    expect(s.w).toBeCloseTo('Seattle, WA'.length * per)
    expect(s.y).toBe(50)
  })
  it('keeps the line when the field is the whole run, spans lines, or is elsewhere', () => {
    expect(narrowSpot(line, [[{ ...contact, str: 'Seattle, WA' }]], 'Seattle, WA')).toEqual(line)
    expect(narrowSpot(line, [[contact]], 'A bullet that wraps onto a second line')).toEqual(line)
    // A run on another line with the same words is not this line.
    expect(narrowSpot(line, [[{ ...contact, y: 300 }]], 'Seattle, WA')).toEqual(line)
    expect(narrowSpot(line, [[contact]], '')).toEqual(line)
  })
})
